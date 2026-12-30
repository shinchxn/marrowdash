/**
 * Pure domain core for Little Oven Pizza (Origin 1).
 * Zero DOM, window, or fetch dependencies so all rules run deterministically in Node.
 */

export const MENU = Object.freeze([
  {
    id: "margherita",
    name: "Margherita",
    price_minor: 1200,
    ingredients: "Tomato sauce, mozzarella, fresh basil, olive oil",
    dietary: "Vegetarian",
    allergens: "Wheat, milk"
  },
  {
    id: "pepperoni",
    name: "Pepperoni",
    price_minor: 1400,
    ingredients: "Tomato sauce, mozzarella, pepperoni",
    dietary: "Contains meat",
    allergens: "Wheat, milk"
  },
  {
    id: "garden",
    name: "Garden Veggie",
    price_minor: 1350,
    ingredients: "Gluten-free crust, tomato sauce, mozzarella, mushrooms, bell peppers, red onion",
    dietary: "Vegetarian · Gluten-free",
    allergens: "Milk"
  },
  {
    id: "vegan",
    name: "Roasted Veg",
    price_minor: 1300,
    ingredients: "Tomato sauce, zucchini, bell peppers, mushrooms, olives, olive oil (no cheese)",
    dietary: "Vegan · Made without dairy",
    allergens: "Wheat"
  }
]);

export const PARTNER_PAGES = Object.freeze({
  kestrel: {
    name: "Kestrel Express",
    page_url: "https://marrowdash-kestrel-express.pages.dev/index.html",
    network_url: "https://marrowdash-kestrel-express.pages.dev/kestrel"
  },
  pelicar: {
    name: "Pelicar Deliveries",
    page_url: "https://marrowdash-pelicar-deliveries.pages.dev/index.html",
    network_url: "https://marrowdash-pelicar-deliveries.pages.dev/pelicar"
  }
});

const PII_PATTERNS = [
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
  /\b(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]\d{4}\b/,
  /\b\d{1,5}\s+[A-Za-z0-9.\s]{2,30}\s+(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Ln|Lane|Dr|Drive|Way|Ct|Court)\b/i
];

const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const CURRENCY_RE = /^[A-Z]{3}$/;

export function containsPii(text) {
  if (typeof text !== "string") return false;
  return PII_PATTERNS.some((re) => re.test(text));
}

export function isSafeCourierUri(uri, expectedOrigin = null) {
  if (typeof uri !== "string") return false;
  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    return false;
  }
  const isLoopback =
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1" || parsed.hostname === "[::1]" || parsed.hostname === "::1");
  if (parsed.protocol !== "https:" && !isLoopback) return false;
  if (expectedOrigin && parsed.origin !== expectedOrigin) return false;
  return true;
}

export function formatMoney(minor, currency = "USD") {
  const amount = (Number.isInteger(minor) ? minor : 0) / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency
  }).format(amount);
}

export function generateClientOrderId() {
  return crypto.randomUUID();
}

export function validateQuoteOffer(offer, { expectedOrigin = null, nowMs = Date.now() } = {}) {
  if (!offer || typeof offer !== "object" || Array.isArray(offer)) {
    return { ok: false, error: "INVALID_SCHEMA", message: "Quote offer must be an object.", retryable: false };
  }
  if (typeof offer.quote_ref !== "string" || offer.quote_ref.length < 1 || offer.quote_ref.length > 64) {
    return { ok: false, error: "INVALID_SCHEMA", message: "Invalid quote_ref.", retryable: false };
  }
  if (!isSafeCourierUri(offer.courier, expectedOrigin)) {
    return { ok: false, error: "INVALID_SCHEMA", message: "Courier URI is missing, unsafe, or origin-mismatched.", retryable: false };
  }
  if (typeof offer.currency !== "string" || !CURRENCY_RE.test(offer.currency)) {
    return { ok: false, error: "INVALID_SCHEMA", message: "Invalid ISO-4217 currency code.", retryable: false };
  }
  if (!Number.isInteger(offer.price_minor) || offer.price_minor < 0 || offer.price_minor > 1000000) {
    return { ok: false, error: "INVALID_SCHEMA", message: "price_minor must be an integer between 0 and 1000000.", retryable: false };
  }
  if (!Number.isInteger(offer.eta_minutes) || offer.eta_minutes < 1 || offer.eta_minutes > 240) {
    return { ok: false, error: "INVALID_SCHEMA", message: "eta_minutes must be an integer between 1 and 240.", retryable: false };
  }
  if (typeof offer.window !== "string" || !ISO_DATETIME_RE.test(offer.window) || Number.isNaN(Date.parse(offer.window))) {
    return { ok: false, error: "INVALID_SCHEMA", message: "Invalid delivery window timestamp.", retryable: false };
  }
  if (typeof offer.valid_until !== "string" || !ISO_DATETIME_RE.test(offer.valid_until) || Number.isNaN(Date.parse(offer.valid_until))) {
    return { ok: false, error: "INVALID_SCHEMA", message: "Invalid valid_until timestamp.", retryable: false };
  }
  if (Date.parse(offer.valid_until) <= nowMs) {
    return { ok: false, error: "QUOTE_EXPIRED", message: "Quote offer has already expired.", retryable: false };
  }
  if (!Array.isArray(offer.constraints) || offer.constraints.length > 10 || offer.constraints.some((c) => typeof c !== "string" || c.length > 60)) {
    return { ok: false, error: "INVALID_SCHEMA", message: "Invalid constraints array.", retryable: false };
  }
  return { ok: true, quote_offer: offer };
}

function fail(error, message, details = null) {
  const res = { ok: false, error, message, retryable: false };
  if (details) res.details = details;
  return res;
}

export function createRestaurantStore({ partnerPages = PARTNER_PAGES, storage = null, deliveryStorageKey = "lo_active_delivery_v1" } = {}) {
  const cart = new Map();
  let cartVersion = 0;
  let orderSeq = 1000;
  let lastOrder = null;
  let activeDelivery = null;
  const peerFailures = new Map();

  function loadPersistedDelivery() {
    if (!storage) return;
    try {
      const raw = storage.getItem(deliveryStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && parsed.client_order_id) {
          activeDelivery = parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  function savePersistedDelivery() {
    if (!storage) return;
    try {
      if (activeDelivery) {
        storage.setItem(deliveryStorageKey, JSON.stringify(activeDelivery));
      } else {
        storage.removeItem(deliveryStorageKey);
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  loadPersistedDelivery();

  function subtotalMinor() {
    let total = 0;
    for (const [id, qty] of cart) {
      const item = MENU.find((m) => m.id === id);
      if (item) total += item.price_minor * qty;
    }
    return total;
  }

  function cartArray() {
    return Array.from(cart, ([item_id, qty]) => {
      const item = MENU.find((m) => m.id === item_id);
      return {
        item_id,
        name: item.name,
        qty,
        unit_price_minor: item.price_minor,
        line_total_minor: item.price_minor * qty
      };
    });
  }

  function getPeerCircuitState() {
    const out = {};
    for (const [origin, entry] of peerFailures) {
      out[origin] = { ...entry };
    }
    return out;
  }

  function recordPeerOutcome(peerOrigin, ok) {
    const prev = peerFailures.get(peerOrigin) || { consecutive_failures: 0, degraded: false };
    if (ok) {
      peerFailures.set(peerOrigin, { consecutive_failures: 0, degraded: false });
    } else {
      const count = prev.consecutive_failures + 1;
      peerFailures.set(peerOrigin, { consecutive_failures: count, degraded: count >= 2 });
    }
    return getPeerCircuitState()[peerOrigin];
  }

  function getState() {
    return {
      restaurant_name: "Little Oven Pizza",
      pickup_label: "Little Oven - Downtown",
      currency: "USD",
      pizza_size: "12 inches",
      shared_kitchen: true,
      simulated: true,
      menu: MENU.map((item) => ({ ...item })),
      cart: cartArray(),
      subtotal_minor: subtotalMinor(),
      cart_version: cartVersion,
      last_order: lastOrder ? structuredClone(lastOrder) : null,
      active_delivery: activeDelivery ? structuredClone(activeDelivery) : null,
      partner_pages: structuredClone(partnerPages),
      peer_circuit_state: getPeerCircuitState()
    };
  }

  function addToCart(itemId, qty) {
    const item = MENU.find((m) => m.id === itemId);
    if (!item) {
      return fail("UNKNOWN_ITEM_ID", `Unknown menu item "${String(itemId)}". Check website_get_restaurant_state for valid item_id values.`);
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      return fail("INVALID_QTY", "Quantity must be an integer between 1 and 20.", { field: "qty" });
    }
    const nextQty = (cart.get(itemId) || 0) + qty;
    if (nextQty > 20) {
      return fail("INVALID_QTY", `Cart limit is 20 per pizza (${item.name} would become ${nextQty}).`, { field: "qty" });
    }
    cart.set(itemId, nextQty);
    cartVersion += 1;
    return {
      ok: true,
      cart: cartArray(),
      subtotal_minor: subtotalMinor(),
      currency: "USD",
      cart_version: cartVersion
    };
  }

  function setCart(items) {
    if (!Array.isArray(items) || items.length > MENU.length) {
      return fail("INVALID_SCHEMA", "items must be an array of at most 4 unique menu items.");
    }
    const seen = new Set();
    for (const entry of items) {
      if (!entry || typeof entry !== "object") {
        return fail("INVALID_SCHEMA", "Each cart entry must be an object with item_id and qty.");
      }
      if (!MENU.some((m) => m.id === entry.item_id)) {
        return fail("UNKNOWN_ITEM_ID", `Unknown menu item "${String(entry.item_id)}".`);
      }
      if (seen.has(entry.item_id)) {
        return fail("INVALID_SCHEMA", `Duplicate item_id "${entry.item_id}" in cart list.`);
      }
      if (!Number.isInteger(entry.qty) || entry.qty < 1 || entry.qty > 20) {
        return fail("INVALID_QTY", "Quantity must be an integer between 1 and 20.", { field: "qty" });
      }
      seen.add(entry.item_id);
    }
    cart.clear();
    for (const entry of items) {
      cart.set(entry.item_id, entry.qty);
    }
    cartVersion += 1;
    return {
      ok: true,
      cart: cartArray(),
      subtotal_minor: subtotalMinor(),
      currency: "USD",
      cart_version: cartVersion
    };
  }

  function changeItemQuantity(itemId, delta) {
    const item = MENU.find((m) => m.id === itemId);
    if (!item) {
      return fail("UNKNOWN_ITEM_ID", `Unknown menu item "${String(itemId)}".`);
    }
    if (!Number.isInteger(delta)) {
      return fail("INVALID_QTY", "Quantity delta must be an integer.");
    }
    const nextQty = Math.max(0, Math.min(20, (cart.get(itemId) || 0) + delta));
    if (nextQty === 0) {
      cart.delete(itemId);
    } else {
      cart.set(itemId, nextQty);
    }
    cartVersion += 1;
    return {
      ok: true,
      cart: cartArray(),
      subtotal_minor: subtotalMinor(),
      currency: "USD",
      cart_version: cartVersion
    };
  }

  function validateCheckout(args = {}) {
    if (!args || typeof args !== "object" || Array.isArray(args)) {
      return fail("INVALID_SCHEMA", "Checkout arguments must be an object.");
    }
    if (cart.size === 0) {
      return fail("EMPTY_CART", "Your cart is empty. Add at least one pizza before checkout.");
    }
    if (!Number.isInteger(args.cart_version)) {
      return fail("INVALID_SCHEMA", "cart_version must be an integer.", { field: "cart_version" });
    }
    if (args.cart_version !== cartVersion) {
      return fail(
        "STALE_CART_VERSION",
        `Cart changed (expected version ${cartVersion}, received ${args.cart_version}). Refresh website_get_restaurant_state and review the cart.`,
        { field: "cart_version", expected: cartVersion, actual: args.cart_version }
      );
    }
    if (!["pickup", "delivery"].includes(args.fulfillment_type)) {
      return fail("INVALID_SCHEMA", "fulfillment_type must be \"pickup\" or \"delivery\".", { field: "fulfillment_type" });
    }
    if (args.order_time !== undefined && args.order_time !== "") {
      if (typeof args.order_time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(args.order_time)) {
        return fail("INVALID_SCHEMA", "order_time must use HH:MM (24-hour) or be omitted.", { field: "order_time" });
      }
    }
    if (args.dropoff_zone !== undefined && args.dropoff_zone !== "") {
      if (typeof args.dropoff_zone !== "string" || args.dropoff_zone.length > 60) {
        return fail("INVALID_SCHEMA", "dropoff_zone must be a zone label up to 60 characters.", { field: "dropoff_zone" });
      }
      if (containsPii(args.dropoff_zone)) {
        return fail("PII_NOT_ALLOWED", "Do not enter street addresses, phone numbers, or emails here. Use a delivery zone label only; enter contact details in the courier window.", { field: "dropoff_zone" });
      }
    }
    if (args.customer_label !== undefined) {
      if (typeof args.customer_label !== "string" || args.customer_label.length > 80) {
        return fail("INVALID_SCHEMA", "customer_label must be a string up to 80 characters.", { field: "customer_label" });
      }
    }
    return {
      ok: true,
      cart: cartArray(),
      subtotal_minor: subtotalMinor(),
      currency: "USD",
      cart_version: cartVersion,
      fulfillment_type: args.fulfillment_type,
      dropoff_zone: args.dropoff_zone || "",
      order_time: args.order_time || ""
    };
  }

  function checkoutDemoOrder(args = {}) {
    const check = validateCheckout(args);
    if (!check.ok) return check;

    orderSeq += 1;
    const localOrderId = `LO-${orderSeq}`;
    const confirmedOrder = {
      local_order_id: localOrderId,
      status: "confirmed",
      simulated: true,
      fulfillment_type: check.fulfillment_type,
      dropoff_zone: check.dropoff_zone,
      order_time: check.order_time,
      customer_label: (args.customer_label && args.customer_label.trim()) || "Demo Guest",
      items: check.cart,
      subtotal_minor: check.subtotal_minor,
      currency: "USD"
    };
    lastOrder = confirmedOrder;
    cart.clear();
    cartVersion += 1;

    return {
      ok: true,
      local_order_id: confirmedOrder.local_order_id,
      subtotal_minor: confirmedOrder.subtotal_minor,
      currency: confirmedOrder.currency,
      status: confirmedOrder.status,
      fulfillment_type: confirmedOrder.fulfillment_type,
      dropoff_zone: confirmedOrder.dropoff_zone,
      order_time: confirmedOrder.order_time,
      items: structuredClone(confirmedOrder.items)
    };
  }

  function beginDeliveryTracking({
    courierOrigin,
    courierName,
    clientOrderId = generateClientOrderId(),
    quoteRef = null,
    expectedPriceMinor = null,
    quoteOffer = null
  }) {
    activeDelivery = {
      client_order_id: clientOrderId,
      courier_origin: courierOrigin,
      courier_name: courierName,
      status: "Confirming",
      quote_ref: quoteRef || quoteOffer?.quote_ref || null,
      expected_price_minor: Number.isInteger(expectedPriceMinor) ? expectedPriceMinor : (quoteOffer?.price_minor ?? null),
      quote_offer: quoteOffer ? structuredClone(quoteOffer) : null,
      order_receipt: null,
      reconcile_url: `${courierOrigin}/index.html?client_order_id=${encodeURIComponent(clientOrderId)}`
    };
    savePersistedDelivery();
    return structuredClone(activeDelivery);
  }

  function markDeliveryConfirmed(receipt) {
    if (!activeDelivery) {
      activeDelivery = { client_order_id: receipt.client_order_id };
    }
    activeDelivery.status = "Confirmed";
    activeDelivery.order_receipt = structuredClone(receipt);
    activeDelivery.reconcile_url = receipt.courier_contact;
    savePersistedDelivery();
    return structuredClone(activeDelivery);
  }

  function markDeliveryUnknownOutcome(courierOrigin, clientOrderId) {
    if (!activeDelivery) {
      activeDelivery = { client_order_id: clientOrderId, courier_origin: courierOrigin };
    }
    activeDelivery.status = "UnknownOutcome";
    activeDelivery.reconcile_url = `${courierOrigin}/index.html?client_order_id=${encodeURIComponent(clientOrderId)}`;
    savePersistedDelivery();
    return structuredClone(activeDelivery);
  }

  function markDeliveryCancelled(clientOrderId = null) {
    if (!activeDelivery) return null;
    if (clientOrderId && activeDelivery.client_order_id !== clientOrderId) {
      return structuredClone(activeDelivery);
    }
    activeDelivery = null;
    savePersistedDelivery();
    return null;
  }

  return {
    getState,
    addToCart,
    setCart,
    changeItemQuantity,
    validateCheckout,
    checkoutDemoOrder,
    beginDeliveryTracking,
    markDeliveryConfirmed,
    markDeliveryUnknownOutcome,
    markDeliveryCancelled,
    recordPeerOutcome,
    getPeerCircuitState
  };
}

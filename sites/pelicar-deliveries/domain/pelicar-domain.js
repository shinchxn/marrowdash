/**
 * Pure domain core for Pelicar Deliveries (Origin 3 — Courier B, zone/distance pricing).
 * Zero DOM, window, or fetch dependencies so all rules run deterministically in Node.
 */

export const ZONE_TARIFFS = Object.freeze({
  "Zone-A": { base_minor: 450, per_item_minor: 75, eta_minutes: 22 },
  "Zone-B": { base_minor: 500, per_item_minor: 75, eta_minutes: 35 },
  "Zone-C": { base_minor: 690, per_item_minor: 100, eta_minutes: 42 }
});

export const SERVICEABLE_ZONES = Object.freeze(Object.keys(ZONE_TARIFFS));
export const DEFAULT_COURIER_ORIGIN = "https://marrowdash-pelicar-deliveries.pages.dev";
export const DEFAULT_NETWORK_PATH = "/pelicar";

const PII_PATTERNS = [
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
  /\b(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]\d{4}\b/,
  /\b\d{1,5}\s+[A-Za-z0-9.\s]{2,30}\s+(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Ln|Lane|Dr|Drive|Way|Ct|Court)\b/i
];

const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CURRENCY_RE = /^[A-Z]{3}$/;

export function containsPii(text) {
  if (typeof text !== "string") return false;
  return PII_PATTERNS.some((re) => re.test(text));
}

export function formatMoney(minor, currency = "USD") {
  const amount = (Number.isInteger(minor) ? minor : 0) / 100;
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
}

function fail(error, message, details = null) {
  const res = { ok: false, error, message, retryable: false };
  if (details) res.details = details;
  return res;
}

export function createPelicarStore({
  courierOrigin = DEFAULT_COURIER_ORIGIN,
  networkPath = DEFAULT_NETWORK_PATH,
  storage = null,
  storageKey = "pelicar_orders_v1"
} = {}) {
  const quotes = new Map();
  const ordersByClientId = new Map();
  const ordersByRef = new Map();
  let seq = 4100;

  function loadPersisted() {
    if (!storage) return;
    try {
      const raw = storage.getItem(storageKey);
      if (!raw) return;
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) return;
      for (const rec of list) {
        if (rec?.client_order_id && rec?.order_ref) {
          ordersByClientId.set(rec.client_order_id, rec);
          ordersByRef.set(rec.order_ref, rec);
          // Restore seq so order_ref values never collide across reloads.
          const m = /^PEL-(\d+)$/.exec(rec.order_ref);
          if (m) seq = Math.max(seq, Number(m[1]));
        }
      }
    } catch {
      // Ignore malformed storage
    }
  }

  function savePersisted() {
    if (!storage) return;
    try {
      storage.setItem(storageKey, JSON.stringify(Array.from(ordersByClientId.values())));
    } catch {
      // Ignore storage quota errors
    }
  }

  loadPersisted();

  function computeTariff(zone, items) {
    const rule = ZONE_TARIFFS[zone];
    const totalQty = items.reduce((sum, i) => sum + i.qty, 0);
    return {
      price_minor: rule.base_minor + rule.per_item_minor * totalQty,
      eta_minutes: rule.eta_minutes,
      currency: "USD",
      constraints: ["Eco cargo bike", "Thermal carrier"]
    };
  }

  function validateQuoteRequest(req) {
    if (!req || typeof req !== "object" || Array.isArray(req)) {
      return fail("INVALID_SCHEMA", "Quote request must be an object.");
    }
    if (typeof req.pickup !== "string" || req.pickup.length < 1 || req.pickup.length > 80) {
      return fail("INVALID_SCHEMA", "pickup must be 1..80 characters.", { field: "pickup" });
    }
    if (typeof req.dropoff !== "string" || req.dropoff.length < 1 || req.dropoff.length > 60) {
      return fail("INVALID_SCHEMA", "dropoff must be 1..60 characters.", { field: "dropoff" });
    }
    if (containsPii(req.dropoff) || containsPii(req.notes)) {
      return fail("PII_NOT_ALLOWED", "Zone only; personal details must not be sent in quote requests.");
    }
    if (req.notes !== undefined && (typeof req.notes !== "string" || req.notes.length > 120)) {
      return fail("INVALID_SCHEMA", "notes must be a string up to 120 characters.", { field: "notes" });
    }
    if (typeof req.ready_at !== "string" || !ISO_DATETIME_RE.test(req.ready_at) || Number.isNaN(Date.parse(req.ready_at))) {
      return fail("INVALID_WINDOW", "ready_at must be a valid ISO-8601 UTC date-time.", { field: "ready_at" });
    }
    if (typeof req.window !== "string" || !ISO_DATETIME_RE.test(req.window) || Number.isNaN(Date.parse(req.window))) {
      return fail("INVALID_WINDOW", "window must be a valid ISO-8601 UTC date-time.", { field: "window" });
    }
    if (Date.parse(req.window) < Date.parse(req.ready_at)) {
      return fail("INVALID_WINDOW", "Delivery window cannot be earlier than ready_at.");
    }
    if (!Array.isArray(req.items) || req.items.length < 1 || req.items.length > 50) {
      return fail("INVALID_SCHEMA", "items must contain 1..50 entries.", { field: "items" });
    }
    for (const item of req.items) {
      if (!item || typeof item !== "object" || typeof item.name !== "string" || item.name.length < 1 || item.name.length > 60) {
        return fail("INVALID_SCHEMA", "Each item requires a name (1..60 chars).");
      }
      if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > 50) {
        return fail("INVALID_SCHEMA", "Each item qty must be an integer 1..50.");
      }
    }
    if (!SERVICEABLE_ZONES.includes(req.dropoff)) {
      return fail("OUT_OF_ZONE", `Pelicar Deliveries does not cover "${req.dropoff}". Covered zones: ${SERVICEABLE_ZONES.join(", ")}.`);
    }
    const totalQty = req.items.reduce((sum, i) => sum + i.qty, 0);
    if (totalQty > 30) {
      return fail("CAPACITY_FULL", "Pelicar cargo bikes carry at most 30 items per dispatch.");
    }
    return { ok: true };
  }

  function getDeliveryQuote(req, nowMs = Date.now()) {
    const check = validateQuoteRequest(req);
    if (!check.ok) return check;

    const tariff = computeTariff(req.dropoff, req.items);
    const expiryMs = nowMs + 15 * 60 * 1000;
    const expirySec = Math.floor(expiryMs / 1000);
    seq += 1;
    const quoteRef = `PEL-${expirySec}-${seq}`;
    const offer = {
      schema_version: "1.0",
      quote_ref: quoteRef,
      courier: `${courierOrigin}${networkPath}`,
      currency: tariff.currency,
      price_minor: tariff.price_minor,
      eta_minutes: tariff.eta_minutes,
      window: req.window,
      valid_until: new Date(expiryMs).toISOString(),
      constraints: tariff.constraints
    };
    quotes.set(quoteRef, offer);
    return { ok: true, serviceable: true, quote_offer: offer };
  }

  function validateOrderRequest(req, nowMs = Date.now()) {
    if (!req || typeof req !== "object" || Array.isArray(req)) {
      return fail("INVALID_SCHEMA", "Order request must be an object.");
    }
    if (typeof req.client_order_id !== "string" || !UUID_RE.test(req.client_order_id)) {
      return fail("INVALID_SCHEMA", "client_order_id must be a valid UUID.", { field: "client_order_id" });
    }
    if (typeof req.quote_ref !== "string" || req.quote_ref.length < 1 || req.quote_ref.length > 64) {
      return fail("INVALID_SCHEMA", "quote_ref is required.", { field: "quote_ref" });
    }
    if (!Number.isInteger(req.expected_price_minor) || req.expected_price_minor < 0 || req.expected_price_minor > 1000000) {
      return fail("INVALID_SCHEMA", "expected_price_minor must be a non-negative integer.", { field: "expected_price_minor" });
    }
    if (typeof req.currency !== "string" || !CURRENCY_RE.test(req.currency)) {
      return fail("INVALID_SCHEMA", "currency must be a 3-letter ISO-4217 code.", { field: "currency" });
    }
    if (typeof req.pickup !== "string" || req.pickup.length < 1 || req.pickup.length > 80) {
      return fail("INVALID_SCHEMA", "pickup is required.", { field: "pickup" });
    }
    if (typeof req.dropoff_zone !== "string" || req.dropoff_zone.length < 1 || req.dropoff_zone.length > 60) {
      return fail("INVALID_SCHEMA", "dropoff_zone is required.", { field: "dropoff_zone" });
    }
    if (containsPii(req.dropoff_zone)) {
      return fail("PII_NOT_ALLOWED", "dropoff_zone must be a zone only; type street address inside the courier window.");
    }
    if (!SERVICEABLE_ZONES.includes(req.dropoff_zone)) {
      return fail("OUT_OF_ZONE", `Pelicar Deliveries does not cover "${req.dropoff_zone}".`);
    }
    if (req.contact_mode !== "visitor-types-in-window") {
      return fail("INVALID_SCHEMA", "contact_mode must be \"visitor-types-in-window\".", { field: "contact_mode" });
    }
    if (!Array.isArray(req.items) || req.items.length < 1 || req.items.length > 50) {
      return fail("INVALID_SCHEMA", "items must contain 1..50 entries.", { field: "items" });
    }
    for (const item of req.items) {
      if (!item || typeof item !== "object" || typeof item.name !== "string" || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 50) {
        return fail("INVALID_SCHEMA", "Invalid item entry in order request.");
      }
    }

    const storedQuote = quotes.get(req.quote_ref);
    if (storedQuote) {
      if (Date.parse(storedQuote.valid_until) <= nowMs) {
        return fail("QUOTE_EXPIRED", "This Pelicar Deliveries quote has expired. Please request a fresh quote.");
      }
      if (req.expected_price_minor !== storedQuote.price_minor || req.currency !== storedQuote.currency) {
        return fail(
          "PRICE_MISMATCH",
          `Quoted price (${formatMoney(req.expected_price_minor, req.currency)}) does not match Pelicar tariff (${formatMoney(storedQuote.price_minor, storedQuote.currency)}).`,
          { field: "expected_price_minor", expected: req.expected_price_minor, actual: storedQuote.price_minor }
        );
      }
      return { ok: true, accepted_window: storedQuote.window, price_minor: storedQuote.price_minor };
    }

    const match = /^PEL-(\d{10,})-\d+$/.exec(req.quote_ref);
    if (match) {
      const expiryMs = Number(match[1]) * 1000;
      if (expiryMs <= nowMs) {
        return fail("QUOTE_EXPIRED", "This Pelicar Deliveries quote has expired. Please request a fresh quote.");
      }
    }
    const tariff = computeTariff(req.dropoff_zone, req.items);
    if (req.expected_price_minor !== tariff.price_minor || req.currency !== tariff.currency) {
      return fail(
        "PRICE_MISMATCH",
        `Quoted price (${formatMoney(req.expected_price_minor, req.currency)}) does not match Pelicar tariff (${formatMoney(tariff.price_minor, tariff.currency)}).`,
        { field: "expected_price_minor", expected: req.expected_price_minor, actual: tariff.price_minor }
      );
    }
    return {
      ok: true,
      accepted_window: new Date(nowMs + tariff.eta_minutes * 60 * 1000).toISOString(),
      price_minor: tariff.price_minor
    };
  }

  function validateVisitorDetails(details = {}) {
    const errors = {};
    const name = typeof details.recipient_name === "string" ? details.recipient_name.trim() : "";
    const address = typeof details.street_address === "string" ? details.street_address.trim() : "";
    const phone = typeof details.phone === "string" ? details.phone.trim() : "";
    if (!name || name.length > 80) errors.recipient_name = "Enter recipient name (1..80 characters).";
    if (!address || address.length > 200) errors.street_address = "Enter street address (1..200 characters).";
    if (!phone || !/^[+\d()\s.-]{7,25}$/.test(phone)) errors.phone = "Enter a valid contact phone number.";
    return errors;
  }

  function confirmDelivery(req, visitorDetails, nowMs = Date.now()) {
    loadPersisted();
    if (ordersByClientId.has(req.client_order_id)) {
      return { ok: true, deduplicated: true, order_receipt: toReceipt(ordersByClientId.get(req.client_order_id)) };
    }
    const check = validateOrderRequest(req, nowMs);
    if (!check.ok) return check;

    const detailErrors = validateVisitorDetails(visitorDetails);
    if (Object.keys(detailErrors).length > 0) {
      return fail("INVALID_SCHEMA", "Please complete recipient contact details.", detailErrors);
    }

    seq += 1;
    const orderRef = `PEL-${seq}`;
    const record = {
      order_ref: orderRef,
      client_order_id: req.client_order_id,
      quote_ref: req.quote_ref,
      status: "confirmed",
      state: "confirmed",
      accepted_window: check.accepted_window,
      price_minor: check.price_minor,
      currency: req.currency,
      pickup: req.pickup,
      dropoff_zone: req.dropoff_zone,
      items: structuredClone(req.items),
      recipient_name: visitorDetails.recipient_name.trim(),
      street_address: visitorDetails.street_address.trim(),
      phone: visitorDetails.phone.trim(),
      created_at: new Date(nowMs).toISOString()
    };
    ordersByClientId.set(record.client_order_id, record);
    ordersByRef.set(record.order_ref, record);
    savePersisted();

    return { ok: true, deduplicated: false, order_receipt: toReceipt(record) };
  }

  function toReceipt(record) {
    return {
      schema_version: "1.0",
      order_ref: record.order_ref,
      client_order_id: record.client_order_id,
      status: record.status,
      accepted_window: record.accepted_window,
      courier_contact: `${courierOrigin}/index.html?client_order_id=${encodeURIComponent(record.client_order_id)}`
    };
  }

  function getDeliveryStatus({ order_ref, client_order_id } = {}, nowMs = Date.now()) {
    loadPersisted();
    if (!order_ref && !client_order_id) {
      return fail("INVALID_SCHEMA", "Provide either order_ref or client_order_id.");
    }
    const record = (client_order_id && ordersByClientId.get(client_order_id)) || (order_ref && ordersByRef.get(order_ref));
    if (!record) {
      const out = {
        schema_version: "1.0",
        order_ref: order_ref || "unknown",
        state: "not_found",
        as_of: new Date(nowMs).toISOString()
      };
      if (client_order_id && UUID_RE.test(client_order_id)) {
        out.client_order_id = client_order_id;
      }
      return out;
    }
    return {
      schema_version: "1.0",
      order_ref: record.order_ref,
      client_order_id: record.client_order_id,
      state: record.state,
      as_of: new Date(nowMs).toISOString()
    };
  }

  function cancelDelivery({ order_ref, client_order_id } = {}, nowMs = Date.now()) {
    loadPersisted();
    const record = (client_order_id && ordersByClientId.get(client_order_id)) || (order_ref && ordersByRef.get(order_ref));
    if (!record) {
      return fail("NOT_FOUND", "Delivery order reference was not found.");
    }
    if (record.state === "in_transit" || record.state === "delivered") {
      return fail("ALREADY_DISPATCHED", `Order ${record.order_ref} is already ${record.state} and cannot be cancelled automatically.`);
    }
    record.status = "cancelled";
    record.state = "cancelled";
    savePersisted();
    return { ok: true, order_receipt: toReceipt(record) };
  }

  function lookupLedgerRecord({ order_ref, client_order_id } = {}) {
    loadPersisted();
    const record = (client_order_id && ordersByClientId.get(client_order_id)) || (order_ref && ordersByRef.get(order_ref));
    return record ? structuredClone(record) : null;
  }

  function clearLedger() {
    ordersByClientId.clear();
    ordersByRef.clear();
    if (storage) {
      try {
        storage.removeItem(storageKey);
      } catch {
        // Ignore
      }
    }
  }

  function listOrders() {
    loadPersisted();
    return Array.from(ordersByClientId.values())
      .map((rec) => structuredClone(rec))
      .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")))
      .slice(0, 10);
  }

  return {
    getPublicInfo: () => ({
      courier_name: "Pelicar Deliveries",
      courier_origin: courierOrigin,
      network_url: `${courierOrigin}${networkPath}`,
      serviceable_zones: [...SERVICEABLE_ZONES],
      zone_tariffs: structuredClone(ZONE_TARIFFS),
      pricing_model: "Zone-tiered base ($4.50–$6.90) + $0.75–$1.00 per item"
    }),
    getDeliveryQuote,
    validateOrderRequest,
    validateVisitorDetails,
    confirmDelivery,
    getDeliveryStatus,
    cancelDelivery,
    lookupLedgerRecord,
    listOrders,
    clearLedger
  };
}

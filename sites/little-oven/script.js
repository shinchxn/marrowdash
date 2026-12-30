import {
  MENU,
  PARTNER_PAGES,
  createRestaurantStore,
  formatMoney
} from "./domain/restaurant-domain.js";

const deliveryStorage = typeof window !== "undefined" ? (() => {
  try { return window.sessionStorage; } catch { return null; }
})() : null;

const store = createRestaurantStore({ partnerPages: PARTNER_PAGES, storage: deliveryStorage });

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function btn(text, label, onClick) {
  const node = el("button", text);
  node.type = "button";
  node.setAttribute("aria-label", label);
  node.addEventListener("click", onClick);
  return node;
}

function qs(selector) {
  return document.querySelector(selector);
}

function renderMenu() {
  const container = qs("#menu-items");
  if (!container) return;
  container.replaceChildren();
  for (const item of MENU) {
    const article = el("article", undefined, "menu-item");
    const heading = el("div", undefined, "item-heading");
    heading.append(el("h3", item.name), el("strong", formatMoney(item.price_minor)));
    const actions = el("div", undefined, "item-actions");
    actions.append(
      el("span", item.dietary, "dietary"),
      btn("Add to cart", `Add ${item.name} to cart`, () => {
        const res = App.page.addToCart(item.id, 1);
        if (!res.ok) {
          qs("#checkout-error").textContent = res.message;
        }
      })
    );
    article.append(
      heading,
      el("p", item.ingredients),
      el("p", `Allergens: ${item.allergens}.`, "demo-note"),
      actions
    );
    container.append(article);
  }
}

function renderPartners() {
  const list = qs("#partner-links");
  if (!list) return;
  list.replaceChildren();
  for (const partner of Object.values(PARTNER_PAGES)) {
    const li = el("li");
    const link = el("a", partner.name);
    link.href = partner.page_url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    li.append(link);
    list.append(li);
  }
}

function renderCart() {
  const state = store.getState();
  const list = qs("#cart-items");
  if (!list) return;

  const focusedLabel = list.contains(document.activeElement)
    ? document.activeElement.getAttribute("aria-label")
    : null;

  list.replaceChildren();
  for (const lineItem of state.cart) {
    const row = el("li");
    const line = el("div", undefined, "cart-line");
    line.append(el("strong", lineItem.name), el("span", formatMoney(lineItem.line_total_minor)));
    const controls = el("div", undefined, "quantity-controls");
    const remove = btn("Remove", `Remove ${lineItem.name}`, () => App.page.changeItemQuantity(lineItem.item_id, -lineItem.qty));
    remove.className = "remove";
    controls.append(
      btn("−", `Decrease ${lineItem.name} quantity`, () => App.page.changeItemQuantity(lineItem.item_id, -1)),
      el("span", String(lineItem.qty)),
      btn("+", `Increase ${lineItem.name} quantity`, () => App.page.changeItemQuantity(lineItem.item_id, 1)),
      remove
    );
    row.append(line, controls);
    list.append(row);
  }

  qs("#empty-cart").hidden = state.cart.length > 0;
  qs("#cart-total").textContent = formatMoney(state.subtotal_minor);
  qs("#place-order").disabled = state.cart.length === 0;

  if (focusedLabel) {
    const nextFocus = Array.from(list.querySelectorAll("button")).find(
      (node) => node.getAttribute("aria-label") === focusedLabel
    );
    (nextFocus || qs("#customer-label")).focus();
  }
}

function buildReconciliationExport(delivery) {
  return {
    client_order_id: delivery.client_order_id || null,
    quote_ref: delivery.quote_ref || null,
    expected_price_minor: delivery.expected_price_minor ?? null,
    courier_contact: delivery.reconcile_url || delivery.order_receipt?.courier_contact || null
  };
}

function renderDeliveryBanner(delivery) {
  const banner = qs("#delivery-status-banner");
  if (!banner) return;
  if (!delivery) {
    banner.hidden = true;
    banner.classList.remove("is-confirmed");
    const copyBtn = qs("#delivery-banner-copy");
    const dlBtn = qs("#delivery-banner-download");
    if (copyBtn) copyBtn.hidden = true;
    if (dlBtn) dlBtn.hidden = true;
    return;
  }
  const title = qs("#delivery-banner-title");
  const msg = qs("#delivery-banner-message");
  const idEl = qs("#delivery-banner-id");
  const link = qs("#delivery-banner-link");
  const copyBtn = qs("#delivery-banner-copy");
  const dlBtn = qs("#delivery-banner-download");
  const copyStatus = qs("#delivery-banner-copy-status");

  banner.hidden = false;
  banner.classList.toggle("is-confirmed", delivery.status === "Confirmed");
  if (delivery.status === "UnknownOutcome") {
    title.textContent = "Delivery outcome unknown — will not retry automatically";
    msg.textContent =
      "The courier confirmation window closed or timed out before returning a receipt. Verify whether the order was recorded using your client_order_id below.";
  } else if (delivery.status === "Confirmed") {
    title.textContent = `Delivery confirmed (${delivery.order_receipt?.order_ref || "reference issued"})`;
    msg.textContent = `Accepted window: ${delivery.order_receipt?.accepted_window || "see courier status page"}.`;
  } else {
    title.textContent = `Delivery status: ${delivery.status}`;
    msg.textContent = "Awaiting confirmation in courier window.";
  }
  idEl.textContent = `client_order_id: ${delivery.client_order_id}`;
  if (delivery.reconcile_url) {
    link.href = delivery.reconcile_url;
    link.hidden = false;
  } else {
    link.hidden = true;
  }
  if (copyBtn) {
    copyBtn.hidden = false;
    copyBtn.onclick = async () => {
      const payload = JSON.stringify(buildReconciliationExport(delivery), null, 2);
      try {
        await navigator.clipboard?.writeText(payload);
        if (copyStatus) copyStatus.textContent = "Reconciliation JSON copied.";
      } catch {
        if (copyStatus) copyStatus.textContent = "Copy unavailable; use Download receipt JSON.";
      }
    };
  }
  if (dlBtn) {
    dlBtn.hidden = false;
    dlBtn.onclick = () => {
      const payload = JSON.stringify(buildReconciliationExport(delivery), null, 2);
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `reconciliation-${delivery.client_order_id}.json`;
      a.click();
      URL.revokeObjectURL(url);
      if (copyStatus) copyStatus.textContent = "Downloaded reconciliation receipt JSON.";
    };
  }
}

function updateFulfillment() {
  const fulfillment = qs("#fulfillment");
  const fields = qs("#delivery-fields");
  const zone = qs("#dropoff-zone");
  if (!fulfillment || !fields || !zone) return;
  const isDelivery = fulfillment.value === "delivery";
  fields.hidden = !isDelivery;
  zone.disabled = !isDelivery;
}

function renderConfirmation(order) {
  const when = order.order_time || "as soon as possible";
  const dest =
    order.fulfillment_type === "delivery"
      ? `Delivery to ${order.dropoff_zone || "selected zone"} (arrange courier via Assistant)`
      : "Pickup at Little Oven Pizza";
  qs("#order-summary").textContent = `${order.customer_label}, your order ${order.local_order_id} is confirmed. ${dest}, ${when}.`;
  const itemNodes = order.items.map((item) =>
    el("li", `${item.qty} × ${item.name} — ${formatMoney(item.line_total_minor)}`)
  );
  qs("#order-items").replaceChildren(...itemNodes);
  qs("#order-total").textContent = `Total: ${formatMoney(order.subtotal_minor)}`;
  qs("#checkout-error").textContent = "";
  const confirmation = qs("#confirmation");
  confirmation.hidden = false;
  confirmation.focus();
}

export const App = {
  page: {
    getState() {
      return store.getState();
    },
    catalogIds() {
      return MENU.map((item) => item.id);
    },
    addToCart(itemId, qty) {
      const res = store.addToCart(itemId, qty);
      if (res.ok) {
        renderCart();
        qs("#cart-status").textContent = `Cart updated. Total ${formatMoney(res.subtotal_minor)}.`;
      }
      return res;
    },
    setCart(items) {
      const res = store.setCart(items);
      if (res.ok) {
        renderCart();
        qs("#cart-status").textContent = `Cart updated. Total ${formatMoney(res.subtotal_minor)}.`;
      }
      return res;
    },
    changeItemQuantity(itemId, delta) {
      const res = store.changeItemQuantity(itemId, delta);
      if (res.ok) {
        renderCart();
        qs("#cart-status").textContent = `Cart updated. Total ${formatMoney(res.subtotal_minor)}.`;
      }
      return res;
    },
    checkCheckout(args) {
      return store.validateCheckout(args);
    },
    checkoutDemoOrder(args) {
      const res = store.checkoutDemoOrder(args);
      if (!res.ok) {
        qs("#checkout-error").textContent = res.message;
        return res;
      }
      const latest = store.getState().last_order;
      renderCart();
      const form = qs("#checkout-form");
      if (form) form.reset();
      updateFulfillment();
      renderConfirmation(latest);
      return res;
    },
    beginDeliveryTracking(opts) {
      const d = store.beginDeliveryTracking(opts);
      renderDeliveryBanner(d);
      return d;
    },
    markDeliveryConfirmed(receipt) {
      const d = store.markDeliveryConfirmed(receipt);
      renderDeliveryBanner(d);
      return d;
    },
    markDeliveryUnknownOutcome(courierOrigin, clientOrderId) {
      const d = store.markDeliveryUnknownOutcome(courierOrigin, clientOrderId);
      renderDeliveryBanner(d);
      return d;
    },
    markDeliveryCancelled(clientOrderId = null) {
      const d = store.markDeliveryCancelled(clientOrderId);
      renderDeliveryBanner(d);
      return d;
    },
    recordPeerOutcome(peerOrigin, ok) {
      return store.recordPeerOutcome(peerOrigin, ok);
    }
  }
};

export const getRestaurantState = () => App.page.getState();
export const addToCart = (itemId, qty) => App.page.addToCart(itemId, qty);
export const setCart = (items) => App.page.setCart(items);
export const checkoutDemoOrder = (args) => App.page.checkoutDemoOrder(args);

function handleFormSubmit(event) {
  event.preventDefault();
  const form = qs("#checkout-form");
  if (!form.reportValidity()) return;
  const state = App.page.getState();
  const res = App.page.checkoutDemoOrder({
    cart_version: state.cart_version,
    fulfillment_type: qs("#fulfillment").value,
    dropoff_zone: qs("#fulfillment").value === "delivery" ? qs("#dropoff-zone").value : "",
    order_time: form.elements.orderTime.value,
    customer_label: form.elements.customerLabel.value
  });
  if (!res.ok) {
    qs("#checkout-error").textContent = res.message;
  }
}

function initPage() {
  const form = qs("#checkout-form");
  const fulfillment = qs("#fulfillment");
  if (form) {
    form.addEventListener("input", (event) => {
      if (event.target && typeof event.target.setCustomValidity === "function") {
        event.target.setCustomValidity("");
      }
    });
    form.addEventListener("submit", handleFormSubmit);
  }
  if (fulfillment) {
    fulfillment.addEventListener("change", updateFulfillment);
  }
  renderMenu();
  renderPartners();
  renderCart();
  updateFulfillment();
  const initialState = store.getState();
  if (initialState.active_delivery) {
    renderDeliveryBanner(initialState.active_delivery);
  }
}

initPage();


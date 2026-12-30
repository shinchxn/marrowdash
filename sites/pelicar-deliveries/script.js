import { createPelicarStore, formatMoney } from "./domain/pelicar-domain.js";

const store = createPelicarStore({
  courierOrigin: typeof window !== "undefined" ? window.location.origin : "https://marrowdash-pelicar-deliveries.pages.dev",
  networkPath: "/pelicar",
  storage: typeof window !== "undefined" ? window.localStorage : null
});

export const App = {
  page: {
    getPublicInfo: () => store.getPublicInfo(),
    getDeliveryQuote: (req) => store.getDeliveryQuote(req),
    getDeliveryStatus: (args) => store.getDeliveryStatus(args),
    lookupLedgerRecord: (args) => store.lookupLedgerRecord(args),
    listOrders: () => store.listOrders(),
    clearLedger: () => store.clearLedger()
  }
};

function renderRecentOrders() {
  const container = document.querySelector("#recent-orders");
  if (!container) return;
  const orders = store.listOrders();
  container.replaceChildren();
  if (!orders.length) return;

  const heading = document.createElement("h3");
  heading.textContent = "Confirmed deliveries in this browser";
  heading.style.cssText = "margin:16px 0 8px;font-size:0.95rem;";
  container.append(heading);

  const list = document.createElement("div");
  list.style.cssText = "display:grid;gap:8px;";
  for (const rec of orders) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "secondary";
    btn.style.cssText = "text-align:left;padding:10px 12px;border-radius:10px;display:flex;justify-content:space-between;align-items:center;gap:10px;";
    const left = document.createElement("span");
    left.textContent = `${rec.order_ref} · ${rec.recipient_name || "Recipient"} · ${rec.dropoff_zone} · ${formatMoney(rec.price_minor, rec.currency)}`;
    const badge = document.createElement("strong");
    badge.textContent = String(rec.status || "confirmed").toUpperCase();
    btn.append(left, badge);
    btn.addEventListener("click", () => {
      const input = document.querySelector("#lookup-id");
      if (input) input.value = rec.client_order_id;
      renderStatusLookup(rec.client_order_id);
    });
    list.append(btn);
  }
  container.append(list);
}

function renderStatusLookup(rawId) {
  const box = document.querySelector("#status-result");
  const title = document.querySelector("#status-result-title");
  const meta = document.querySelector("#status-result-meta");
  if (!box || !title || !meta) return;

  const trimmed = (rawId || "").trim();
  if (!trimmed) {
    box.hidden = true;
    return;
  }
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed);
  const query = isUuid ? { client_order_id: trimmed } : { order_ref: trimmed };
  const record = store.lookupLedgerRecord(query);
  const status = store.getDeliveryStatus(query);

  box.hidden = false;
  if (!record || status.state === "not_found") {
    title.textContent = `No confirmed Pelicar delivery found for "${trimmed}".`;
    meta.textContent = `state: not_found · as_of: ${status.as_of}`;
    return;
  }
  title.textContent = `Order ${record.order_ref} — ${record.status.toUpperCase()} (${formatMoney(record.price_minor, record.currency)})`;
  meta.textContent = `recipient: ${record.recipient_name || "n/a"} · zone: ${record.dropoff_zone} · window: ${record.accepted_window} · client_order_id: ${record.client_order_id}`;
}

function initLookupPage() {
  const form = document.querySelector("#status-lookup-form");
  const input = document.querySelector("#lookup-id");
  const clearBtn = document.querySelector("#clear-demo-orders");

  if (form && input) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      renderStatusLookup(input.value);
    });
  }
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      store.clearLedger();
      renderRecentOrders();
      const box = document.querySelector("#status-result");
      const title = document.querySelector("#status-result-title");
      const meta = document.querySelector("#status-result-meta");
      if (box && title && meta) {
        box.hidden = false;
        title.textContent = "Cleared all Pelicar demo orders from browser localStorage.";
        meta.textContent = "";
      }
    });
  }

  renderRecentOrders();
  if (typeof window !== "undefined" && input) {
    const params = new URLSearchParams(window.location.search);
    const cid = params.get("client_order_id") || params.get("order_ref");
    if (cid) {
      input.value = cid;
      renderStatusLookup(cid);
    }
  }
}

if (typeof document !== "undefined") {
  initLookupPage();
}


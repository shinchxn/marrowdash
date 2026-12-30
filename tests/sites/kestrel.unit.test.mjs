import assert from "node:assert/strict";
import test from "node:test";
import { createKestrelStore, formatMoney, containsPii } from "../../sites/kestrel-express/domain/kestrel-domain.js";

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k)
  };
}

const VALID_REQ = {
  pickup: "Little Oven - Downtown",
  dropoff: "Zone-B",
  ready_at: "2026-11-25T18:00:00Z",
  window: "2026-11-25T18:30:00Z",
  items: [{ name: "Margherita", qty: 2 }],
  notes: "keep-flat"
};

test("kestrel pricing, zone checks, capacity, and PII guardrail", () => {
  const store = createKestrelStore({ storage: makeMemoryStorage() });
  assert.equal(store.getPublicInfo().courier_name, "Kestrel Express");
  assert.equal(formatMoney(799), "$7.99");
  assert.equal(formatMoney("bad"), "$0.00");
  assert.equal(containsPii("Zone-B"), false);
  assert.equal(containsPii(42), false);

  const nowMs = Date.parse("2026-11-25T17:00:00Z");
  const quote = store.getDeliveryQuote(VALID_REQ, nowMs);
  assert.equal(quote.ok, true);
  assert.equal(quote.quote_offer.price_minor, 799);
  assert.equal(quote.quote_offer.eta_minutes, 25);

  assert.equal(store.getDeliveryQuote(null).error, "INVALID_SCHEMA");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, pickup: "" }).error, "INVALID_SCHEMA");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, dropoff: "" }).error, "INVALID_SCHEMA");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, notes: "Call 555-0199" }).error, "PII_NOT_ALLOWED");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, notes: "x".repeat(121) }).error, "INVALID_SCHEMA");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, ready_at: "bad" }).error, "INVALID_WINDOW");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, window: "bad" }).error, "INVALID_WINDOW");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, window: "2026-11-25T17:00:00Z" }).error, "INVALID_WINDOW");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, items: [] }).error, "INVALID_SCHEMA");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, items: [{ name: "", qty: 1 }] }).error, "INVALID_SCHEMA");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, items: [{ name: "Pizza", qty: 0 }] }).error, "INVALID_SCHEMA");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, dropoff: "Zone-Z" }).error, "OUT_OF_ZONE");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, items: [{ name: "Pizza", qty: 41 }] }).error, "CAPACITY_FULL");
});

test("kestrel confirmDelivery enforces PRICE_MISMATCH, QUOTE_EXPIRED, dedup, PII containment, and status/cancel", () => {
  const storage = makeMemoryStorage();
  const store = createKestrelStore({ storage });
  const nowMs = Date.parse("2026-11-25T17:00:00Z");
  const q = store.getDeliveryQuote(VALID_REQ, nowMs);

  const cid = "550e8400-e29b-41d4-a716-446655440000";
  const baseOrder = {
    client_order_id: cid,
    quote_ref: q.quote_offer.quote_ref,
    expected_price_minor: 799,
    currency: "USD",
    pickup: "Little Oven - Downtown",
    dropoff_zone: "Zone-B",
    contact_mode: "visitor-types-in-window",
    items: [{ name: "Margherita", qty: 2 }]
  };
  const details = { recipient_name: "Alex", street_address: "42 Oak Road", phone: "555-0102" };

  assert.equal(store.validateOrderRequest(null).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, client_order_id: "bad" }).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, quote_ref: "" }).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, expected_price_minor: -1 }).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, currency: "us" }).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, pickup: "" }).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, dropoff_zone: "" }).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, dropoff_zone: "123 Main Street" }).error, "PII_NOT_ALLOWED");
  assert.equal(store.validateOrderRequest({ ...baseOrder, dropoff_zone: "Zone-Z" }).error, "OUT_OF_ZONE");
  assert.equal(store.validateOrderRequest({ ...baseOrder, contact_mode: "email" }).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, items: [] }).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, items: [{ name: "P", qty: 0 }] }).error, "INVALID_SCHEMA");

  assert.equal(store.validateOrderRequest({ ...baseOrder, expected_price_minor: 599 }, nowMs).error, "PRICE_MISMATCH");
  assert.equal(store.validateOrderRequest(baseOrder, nowMs + 20 * 60 * 1000).error, "QUOTE_EXPIRED");

  // Stateless fresh store check (cross-window) using encoded expiry in quote_ref
  const freshStore = createKestrelStore({ storage });
  assert.equal(freshStore.validateOrderRequest({ ...baseOrder, expected_price_minor: 599 }, nowMs).error, "PRICE_MISMATCH");
  assert.equal(freshStore.validateOrderRequest(baseOrder, nowMs + 20 * 60 * 1000).error, "QUOTE_EXPIRED");
  assert.equal(freshStore.validateOrderRequest({ ...baseOrder, quote_ref: "CUSTOM-REF" }, nowMs).ok, true);

  assert.equal(store.confirmDelivery(baseOrder, { recipient_name: "", street_address: "", phone: "x" }, nowMs).error, "INVALID_SCHEMA");

  const res1 = store.confirmDelivery(baseOrder, details, nowMs);
  assert.equal(res1.ok, true);
  assert.equal(res1.deduplicated, false);
  assert.equal("recipient_name" in res1.order_receipt, false);
  assert.equal("street_address" in res1.order_receipt, false);
  assert.equal("phone" in res1.order_receipt, false);

  // Duplicate client_order_id deduplicates cleanly
  const res2 = store.confirmDelivery(baseOrder, details, nowMs);
  assert.equal(res2.ok, true);
  assert.equal(res2.deduplicated, true);
  assert.equal(res2.order_receipt.order_ref, res1.order_receipt.order_ref);

  // Persistence across store instances (top-level ?client_order_id= reconciliation)
  const reloadStore = createKestrelStore({ storage });
  const st = reloadStore.getDeliveryStatus({ client_order_id: cid }, nowMs);
  assert.equal(st.state, "confirmed");
  assert.equal(st.order_ref, res1.order_receipt.order_ref);
  assert.equal(reloadStore.getDeliveryStatus({}).error, "INVALID_SCHEMA");
  assert.equal(reloadStore.getDeliveryStatus({ client_order_id: "550e8400-e29b-41d4-a716-446655440099" }).state, "not_found");
  assert.equal(reloadStore.getDeliveryStatus({ order_ref: "MISSING" }).state, "not_found");

  assert.equal(reloadStore.cancelDelivery({ order_ref: "MISSING" }).error, "NOT_FOUND");
  const cancelled = reloadStore.cancelDelivery({ client_order_id: cid }, nowMs);
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.order_receipt.status, "cancelled");

  // Storage resilience + ALREADY_DISPATCHED branch
  const badStorage = {
    getItem: () => "{not-json",
    setItem: () => { throw new Error("quota"); },
    removeItem: () => { throw new Error("ro"); }
  };
  const resilient = createKestrelStore({ storage: badStorage });
  const rQuote = resilient.getDeliveryQuote(VALID_REQ, nowMs);
  assert.equal(resilient.confirmDelivery({ ...baseOrder, quote_ref: rQuote.quote_offer.quote_ref }, details, nowMs).ok, true);
  resilient.clearLedger();

  const dispatchedMap = makeMemoryStorage();
  dispatchedMap.setItem("kestrel_orders_v1", JSON.stringify([{
    order_ref: "KES-9999",
    client_order_id: cid,
    state: "in_transit",
    status: "confirmed",
    accepted_window: "2026-11-25T18:30:00Z"
  }]));
  const dispatchedStore = createKestrelStore({ storage: dispatchedMap });
  assert.equal(dispatchedStore.cancelDelivery({ order_ref: "KES-9999" }).error, "ALREADY_DISPATCHED");

  reloadStore.clearLedger();
  assert.equal(reloadStore.lookupLedgerRecord({ client_order_id: cid }), null);
});

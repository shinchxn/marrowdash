import assert from "node:assert/strict";
import test from "node:test";
import { createPelicarStore, formatMoney, containsPii } from "../../sites/pelicar-deliveries/domain/pelicar-domain.js";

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

test("pelicar zone-tiered pricing, coverage, capacity, and PII guardrail", () => {
  const store = createPelicarStore({ storage: makeMemoryStorage() });
  assert.equal(store.getPublicInfo().courier_name, "Pelicar Deliveries");
  assert.equal(formatMoney(650), "$6.50");
  assert.equal(formatMoney("bad"), "$0.00");
  assert.equal(containsPii("Zone-A"), false);
  assert.equal(containsPii(null), false);

  const nowMs = Date.parse("2026-11-25T17:00:00Z");
  const quoteB = store.getDeliveryQuote(VALID_REQ, nowMs);
  assert.equal(quoteB.ok, true);
  assert.equal(quoteB.quote_offer.price_minor, 650);
  assert.equal(quoteB.quote_offer.eta_minutes, 35);

  const quoteC = store.getDeliveryQuote({ ...VALID_REQ, dropoff: "Zone-C" }, nowMs);
  assert.equal(quoteC.ok, true);
  assert.equal(quoteC.quote_offer.price_minor, 890);
  assert.equal(quoteC.quote_offer.eta_minutes, 42);

  assert.equal(store.getDeliveryQuote(null).error, "INVALID_SCHEMA");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, pickup: "" }).error, "INVALID_SCHEMA");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, dropoff: "" }).error, "INVALID_SCHEMA");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, notes: "test@example.com" }).error, "PII_NOT_ALLOWED");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, notes: "x".repeat(121) }).error, "INVALID_SCHEMA");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, ready_at: "bad" }).error, "INVALID_WINDOW");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, window: "bad" }).error, "INVALID_WINDOW");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, window: "2026-11-25T17:00:00Z" }).error, "INVALID_WINDOW");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, items: [] }).error, "INVALID_SCHEMA");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, items: [{ name: "", qty: 1 }] }).error, "INVALID_SCHEMA");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, items: [{ name: "Pizza", qty: 0 }] }).error, "INVALID_SCHEMA");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, dropoff: "Zone-Z" }).error, "OUT_OF_ZONE");
  assert.equal(store.getDeliveryQuote({ ...VALID_REQ, items: [{ name: "Pizza", qty: 31 }] }).error, "CAPACITY_FULL");
});

test("pelicar confirmDelivery enforces PRICE_MISMATCH, QUOTE_EXPIRED, dedup, PII containment, and status/cancel", () => {
  const storage = makeMemoryStorage();
  const store = createPelicarStore({ storage });
  const nowMs = Date.parse("2026-11-25T17:00:00Z");
  const q = store.getDeliveryQuote(VALID_REQ, nowMs);

  const cid = "550e8400-e29b-41d4-a716-446655440001";
  const baseOrder = {
    client_order_id: cid,
    quote_ref: q.quote_offer.quote_ref,
    expected_price_minor: 650,
    currency: "USD",
    pickup: "Little Oven - Downtown",
    dropoff_zone: "Zone-B",
    contact_mode: "visitor-types-in-window",
    items: [{ name: "Margherita", qty: 2 }]
  };
  const details = { recipient_name: "Sam", street_address: "99 Elm Ave", phone: "555-0192" };

  assert.equal(store.validateOrderRequest(null).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, client_order_id: "bad" }).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, quote_ref: "" }).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, expected_price_minor: -1 }).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, currency: "us" }).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, pickup: "" }).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, dropoff_zone: "" }).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, dropoff_zone: "99 Elm Ave" }).error, "PII_NOT_ALLOWED");
  assert.equal(store.validateOrderRequest({ ...baseOrder, dropoff_zone: "Zone-Z" }).error, "OUT_OF_ZONE");
  assert.equal(store.validateOrderRequest({ ...baseOrder, contact_mode: "email" }).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, items: [] }).error, "INVALID_SCHEMA");
  assert.equal(store.validateOrderRequest({ ...baseOrder, items: [{ name: "P", qty: 0 }] }).error, "INVALID_SCHEMA");

  assert.equal(store.validateOrderRequest({ ...baseOrder, expected_price_minor: 999 }, nowMs).error, "PRICE_MISMATCH");
  assert.equal(store.validateOrderRequest(baseOrder, nowMs + 20 * 60 * 1000).error, "QUOTE_EXPIRED");

  const freshStore = createPelicarStore({ storage });
  assert.equal(freshStore.validateOrderRequest({ ...baseOrder, expected_price_minor: 999 }, nowMs).error, "PRICE_MISMATCH");
  assert.equal(freshStore.validateOrderRequest(baseOrder, nowMs + 20 * 60 * 1000).error, "QUOTE_EXPIRED");
  assert.equal(freshStore.validateOrderRequest({ ...baseOrder, quote_ref: "CUSTOM-REF" }, nowMs).ok, true);

  assert.equal(store.confirmDelivery(baseOrder, { recipient_name: "", street_address: "", phone: "x" }, nowMs).error, "INVALID_SCHEMA");

  const res1 = store.confirmDelivery(baseOrder, details, nowMs);
  assert.equal(res1.ok, true);
  assert.equal(res1.deduplicated, false);
  assert.equal("recipient_name" in res1.order_receipt, false);

  const res2 = store.confirmDelivery(baseOrder, details, nowMs);
  assert.equal(res2.ok, true);
  assert.equal(res2.deduplicated, true);
  assert.equal(res2.order_receipt.order_ref, res1.order_receipt.order_ref);

  const reloadStore = createPelicarStore({ storage });
  assert.equal(reloadStore.getDeliveryStatus({ client_order_id: cid }, nowMs).state, "confirmed");
  assert.equal(reloadStore.getDeliveryStatus({}).error, "INVALID_SCHEMA");
  assert.equal(reloadStore.getDeliveryStatus({ client_order_id: "550e8400-e29b-41d4-a716-446655440099" }).state, "not_found");
  assert.equal(reloadStore.getDeliveryStatus({ order_ref: "MISSING" }).state, "not_found");

  assert.equal(reloadStore.cancelDelivery({ order_ref: "MISSING" }).error, "NOT_FOUND");
  const cancelled = reloadStore.cancelDelivery({ order_ref: res1.order_receipt.order_ref }, nowMs);
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.order_receipt.status, "cancelled");

  reloadStore.clearLedger();
  assert.equal(reloadStore.lookupLedgerRecord({ client_order_id: cid }), null);
});


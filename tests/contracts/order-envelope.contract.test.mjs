import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { isSafeCourierUri, validateAgainstSchema } from "../../schemas/v1/validator.mjs";
import { createKestrelStore } from "../../sites/kestrel-express/domain/kestrel-domain.js";
import { createPelicarStore } from "../../sites/pelicar-deliveries/domain/pelicar-domain.js";
import { createRestaurantStore } from "../../sites/little-oven/domain/restaurant-domain.js";
import { ActionRegistry } from "../../sites/little-oven/runtime/actions.js";
import { registerActions as registerKestrelBridge } from "../../sites/kestrel-express/bridge/bridge-actions.js";
import { registerActions as registerPelicarBridge } from "../../sites/pelicar-deliveries/bridge/bridge-actions.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const SCHEMAS_DIR = path.join(ROOT, "schemas/v1");

const fixtures = JSON.parse(await readFile(path.join(ROOT, "tests/fixtures/order-envelope-fixtures.json"), "utf8"));
const quoteOfferSchema = JSON.parse(await readFile(path.join(SCHEMAS_DIR, "quote.offer.schema.json"), "utf8"));
const orderReceiptSchema = JSON.parse(await readFile(path.join(SCHEMAS_DIR, "order.receipt.schema.json"), "utf8"));
const orderStatusSchema = JSON.parse(await readFile(path.join(SCHEMAS_DIR, "order.status.schema.json"), "utf8"));
const loManifest = JSON.parse(await readFile(path.join(ROOT, "sites/little-oven/agent-manifest.json"), "utf8"));
const keBridgeText = await readFile(path.join(ROOT, "sites/kestrel-express/bridge/bridge-actions.js"), "utf8");
const activeCallerOrigin = keBridgeText.match(/CALLERS\s*=\s*\[\s*"([^"]+)"/)?.[1] || "http://127.0.0.1:8080";
const activeKestrelOrigin = loManifest.allowed_peers?.[0] || "http://localhost:8081";
const activePelicarOrigin = loManifest.allowed_peers?.[1] || "http://[::1]:8082";

const COURIERS = [
  {
    name: "kestrel-express",
    createStore: () => createKestrelStore({ courierOrigin: activeKestrelOrigin, networkPath: "/kestrel" }),
    registerBridge: registerKestrelBridge,
    base: activeKestrelOrigin,
    network: "kestrel",
    expectedZoneBMinor: 799
  },
  {
    name: "pelicar-deliveries",
    createStore: () => createPelicarStore({ courierOrigin: activePelicarOrigin, networkPath: "/pelicar" }),
    registerBridge: registerPelicarBridge,
    base: activePelicarOrigin,
    network: "pelicar",
    expectedZoneBMinor: 650
  }
];

test("Bridge action registries for both couriers expose identical 4 canonical actions gated to little-oven", () => {
  for (const courier of COURIERS) {
    const registry = new ActionRegistry();
    courier.registerBridge({ register: (def) => registry.register({ base: courier.base, network: courier.network }, def) });
    const entries = [...registry.entries.values()];
    const names = entries.map((a) => a.name).sort();
    assert.deepEqual(names, ["cancel_delivery", "get_delivery_quote", "get_delivery_status", "request_delivery"], courier.name);
    for (const entry of entries) {
      assert.equal(entry.availability, "bridge");
      assert.deepEqual(entry.callerOrigins, [activeCallerOrigin]);
    }
  }
});

test("CT-01: Happy Path Parity across real kestrel-express and pelicar-deliveries stores", () => {
  const kestrel = COURIERS[0].createStore();
  const pelicar = COURIERS[1].createStore();
  const nowMs = Date.parse("2026-11-25T17:00:00Z");

  const resA = kestrel.getDeliveryQuote(fixtures.quote_request_valid, nowMs);
  const resB = pelicar.getDeliveryQuote(fixtures.quote_request_valid, nowMs);

  assert.equal(resA.ok, true);
  assert.equal(resB.ok, true);
  assert.equal(validateAgainstSchema(quoteOfferSchema, resA.quote_offer).valid, true);
  assert.equal(validateAgainstSchema(quoteOfferSchema, resB.quote_offer).valid, true);
  assert.equal(resA.quote_offer.price_minor, 799);
  assert.equal(resB.quote_offer.price_minor, 650);
  assert.notEqual(resA.quote_offer.price_minor, resB.quote_offer.price_minor);
});

test("CT-02: v1.x Additive Compatibility (Tolerant Reader)", () => {
  const res = validateAgainstSchema(quoteOfferSchema, fixtures.quote_offer_pelicar_v1_1_additive);
  assert.equal(res.valid, true, `Tolerant reader failed: ${res.errors.join("; ")}`);
  const statusWithExtra = { ...fixtures.order_status_valid, schema_version: "1.1", courier_vehicle: "e-bike" };
  assert.equal(validateAgainstSchema(orderStatusSchema, statusWithExtra).valid, true);
});

test("CT-03: Strict Receipt PII Guardrail rejects extra PII keys and strips visitor details from courier receipts", () => {
  const res = validateAgainstSchema(orderReceiptSchema, fixtures.order_receipt_with_pii_leak);
  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes("additional property not allowed")));

  const nowMs = Date.parse("2026-11-25T17:00:00Z");
  for (const courier of COURIERS) {
    const store = courier.createStore();
    const piiReq = store.getDeliveryQuote(fixtures.quote_request_with_pii, nowMs);
    assert.equal(piiReq.ok, false, `${courier.name} must reject PII in quote_request`);
    assert.equal(piiReq.error, "PII_NOT_ALLOWED");

    const quote = store.getDeliveryQuote(fixtures.quote_request_valid, nowMs);
    const booked = store.confirmDelivery(
      {
        ...fixtures.order_request_valid,
        quote_ref: quote.quote_offer.quote_ref,
        expected_price_minor: quote.quote_offer.price_minor
      },
      { recipient_name: "John Doe", street_address: "123 Main Street", phone: "555-0199" },
      nowMs + 1000
    );
    assert.equal(booked.ok, true);
    assert.equal(validateAgainstSchema(orderReceiptSchema, booked.order_receipt).valid, true);
  }
});

test("CT-04: Out-of-Zone Error Contract returns OUT_OF_ZONE on both couriers", () => {
  const nowMs = Date.parse("2026-11-25T17:00:00Z");
  for (const courier of COURIERS) {
    const res = courier.createStore().getDeliveryQuote(fixtures.quote_request_out_of_zone, nowMs);
    assert.deepEqual(
      { ok: res.ok, error: res.error, retryable: res.retryable },
      { ok: false, error: "OUT_OF_ZONE", retryable: false },
      courier.name
    );
  }
});

test("CT-05: Expired Quote Rejection returns QUOTE_EXPIRED on both couriers", () => {
  const quoteNow = Date.parse("2026-11-25T17:00:00Z");
  const expiredNow = Date.parse("2026-11-25T17:30:00Z");
  for (const courier of COURIERS) {
    const store = courier.createStore();
    const q = store.getDeliveryQuote(fixtures.quote_request_valid, quoteNow);
    const orderRes = store.validateOrderRequest(
      {
        ...fixtures.order_request_valid,
        quote_ref: q.quote_offer.quote_ref,
        expected_price_minor: q.quote_offer.price_minor
      },
      expiredNow
    );
    assert.equal(orderRes.ok, false, courier.name);
    assert.equal(orderRes.error, "QUOTE_EXPIRED", courier.name);
    assert.equal(orderRes.retryable, false, courier.name);
  }
});

test("CT-06: Lying-Quote / Price Mismatch returns PRICE_MISMATCH on both couriers", () => {
  const nowMs = Date.parse("2026-11-25T17:00:00Z");
  for (const courier of COURIERS) {
    const store = courier.createStore();
    const q = store.getDeliveryQuote(fixtures.quote_request_valid, nowMs);
    const orderRes = store.validateOrderRequest(
      {
        ...fixtures.order_request_valid,
        quote_ref: q.quote_offer.quote_ref,
        expected_price_minor: 1
      },
      nowMs + 1000
    );
    assert.equal(orderRes.ok, false, courier.name);
    assert.equal(orderRes.error, "PRICE_MISMATCH", courier.name);
    assert.equal(orderRes.retryable, false, courier.name);
  }
});

test("CT-07: Duplicate Write Idempotency deduplicates by client_order_id on both couriers", () => {
  const nowMs = Date.parse("2026-11-25T17:00:00Z");
  for (const courier of COURIERS) {
    const store = courier.createStore();
    const q = store.getDeliveryQuote(fixtures.quote_request_valid, nowMs);
    const req = {
      ...fixtures.order_request_valid,
      quote_ref: q.quote_offer.quote_ref,
      expected_price_minor: q.quote_offer.price_minor
    };
    const details = { recipient_name: "Alex", street_address: "42 Oak Road", phone: "555-0100" };
    const first = store.confirmDelivery(req, details, nowMs + 1000);
    const second = store.confirmDelivery(req, details, nowMs + 2000);
    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    assert.equal(second.deduplicated, true);
    assert.equal(first.order_receipt.order_ref, second.order_receipt.order_ref);
    assert.equal(validateAgainstSchema(orderReceiptSchema, first.order_receipt).valid, true);
  }
});

test("CT-08: Spec §3.1 UnknownOutcome records reconciliation URL with 0 retries in restaurant store", () => {
  const restaurant = createRestaurantStore();
  const cid = fixtures.order_request_valid.client_order_id;
  restaurant.beginDeliveryTracking({
    courierOrigin: "http://localhost:8081",
    courierName: "Kestrel Express",
    clientOrderId: cid
  });
  const unknown = restaurant.markDeliveryUnknownOutcome("http://localhost:8081", cid);
  assert.equal(unknown.status, "UnknownOutcome");
  assert.equal(unknown.reconcile_url, `http://localhost:8081/index.html?client_order_id=${cid}`);
});

test("CT-09: Malicious Payload Rejection blocks negative prices and javascript: URIs", () => {
  assert.equal(validateAgainstSchema(quoteOfferSchema, fixtures.quote_offer_invalid_negative_price).valid, false);
  assert.equal(validateAgainstSchema(orderReceiptSchema, fixtures.order_receipt_javascript_uri).valid, false);
  assert.equal(isSafeCourierUri("javascript:alert(1)"), false);
  assert.equal(isSafeCourierUri("https://evil.example/kestrel", "https://kestrel-express.pages.dev"), false);
  assert.equal(validateAgainstSchema(quoteOfferSchema, fixtures.quote_offer_prompt_injection).valid, true);
});

test("CT-10: Stale Cart Optimistic Concurrency rejects mismatched cart_version on real restaurant store", () => {
  const restaurant = createRestaurantStore();
  const added = restaurant.addToCart("margherita", 2);
  const stale = restaurant.checkoutDemoOrder({
    cart_version: added.cart_version - 1,
    fulfillment_type: "delivery"
  });
  assert.equal(stale.ok, false);
  assert.equal(stale.error, "STALE_CART_VERSION");
  assert.equal(stale.retryable, false);
});

import assert from "node:assert/strict";
import test from "node:test";
import {
  MENU,
  containsPii,
  createRestaurantStore,
  formatMoney,
  generateClientOrderId,
  isSafeCourierUri,
  validateQuoteOffer
} from "../../sites/little-oven/domain/restaurant-domain.js";

test("menu catalog and initial state are valid and free of DOM dependencies", () => {
  const store = createRestaurantStore();
  const state = store.getState();
  assert.equal(state.menu.length, 4);
  assert.equal(state.currency, "USD");
  assert.equal(state.cart_version, 0);
  assert.equal(state.subtotal_minor, 0);
  assert.deepEqual(state.cart, []);
  assert.equal(formatMoney(1200), "$12.00");
  assert.equal(formatMoney("bad"), "$0.00");
});

test("addToCart and setCart validate item IDs, bounds, uniqueness, and increment cart_version", () => {
  const store = createRestaurantStore();

  const badItem = store.addToCart("hawaiian", 1);
  assert.equal(badItem.ok, false);
  assert.equal(badItem.error, "UNKNOWN_ITEM_ID");

  const badQtyLow = store.addToCart("margherita", 0);
  assert.equal(badQtyLow.ok, false);
  assert.equal(badQtyLow.error, "INVALID_QTY");

  const badQtyFloat = store.addToCart("margherita", 1.5);
  assert.equal(badQtyFloat.ok, false);
  assert.equal(badQtyFloat.error, "INVALID_QTY");

  const added1 = store.addToCart("margherita", 2);
  assert.equal(added1.ok, true);
  assert.equal(added1.cart_version, 1);
  assert.equal(added1.subtotal_minor, 2400);

  const added2 = store.addToCart("margherita", 1);
  assert.equal(added2.ok, true);
  assert.equal(added2.cart_version, 2);
  assert.equal(added2.subtotal_minor, 3600);

  const overCap = store.addToCart("margherita", 18);
  assert.equal(overCap.ok, false);
  assert.equal(overCap.error, "INVALID_QTY");
  assert.equal(store.getState().cart_version, 2);

  const dupSet = store.setCart([
    { item_id: "vegan", qty: 1 },
    { item_id: "vegan", qty: 2 }
  ]);
  assert.equal(dupSet.ok, false);
  assert.equal(dupSet.error, "INVALID_SCHEMA");

  const badSetArray = store.setCart("not-an-array");
  assert.equal(badSetArray.ok, false);
  assert.equal(badSetArray.error, "INVALID_SCHEMA");

  const badSetEntry = store.setCart([null]);
  assert.equal(badSetEntry.ok, false);
  assert.equal(badSetEntry.error, "INVALID_SCHEMA");

  const badSetItem = store.setCart([{ item_id: "nope", qty: 1 }]);
  assert.equal(badSetItem.ok, false);
  assert.equal(badSetItem.error, "UNKNOWN_ITEM_ID");

  const badSetQty = store.setCart([{ item_id: "vegan", qty: 25 }]);
  assert.equal(badSetQty.ok, false);
  assert.equal(badSetQty.error, "INVALID_QTY");

  const okSet = store.setCart([{ item_id: "garden", qty: 2 }]);
  assert.equal(okSet.ok, true);
  assert.equal(okSet.cart_version, 3);
  assert.equal(okSet.subtotal_minor, 2700);

  const deltaBad = store.changeItemQuantity("unknown", 1);
  assert.equal(deltaBad.error, "UNKNOWN_ITEM_ID");
  const deltaFloat = store.changeItemQuantity("garden", 0.5);
  assert.equal(deltaFloat.error, "INVALID_QTY");
  const deltaRemove = store.changeItemQuantity("garden", -2);
  assert.equal(deltaRemove.ok, true);
  assert.equal(deltaRemove.subtotal_minor, 0);
});

test("validateCheckout and checkoutDemoOrder enforce cart_version, PII, and order bounds", () => {
  const store = createRestaurantStore();
  assert.equal(store.checkoutDemoOrder({ cart_version: 0, fulfillment_type: "pickup" }).error, "EMPTY_CART");
  assert.equal(store.validateCheckout(null).error, "INVALID_SCHEMA");

  store.addToCart("pepperoni", 1);
  assert.equal(store.validateCheckout({ cart_version: "1", fulfillment_type: "pickup" }).error, "INVALID_SCHEMA");
  assert.equal(store.validateCheckout({ cart_version: 0, fulfillment_type: "pickup" }).error, "STALE_CART_VERSION");
  assert.equal(store.validateCheckout({ cart_version: 1, fulfillment_type: "drone" }).error, "INVALID_SCHEMA");
  assert.equal(store.validateCheckout({ cart_version: 1, fulfillment_type: "delivery", order_time: "25:99" }).error, "INVALID_SCHEMA");
  assert.equal(store.validateCheckout({ cart_version: 1, fulfillment_type: "delivery", dropoff_zone: "123 Main Street" }).error, "PII_NOT_ALLOWED");
  assert.equal(store.validateCheckout({ cart_version: 1, fulfillment_type: "delivery", dropoff_zone: "x".repeat(61) }).error, "INVALID_SCHEMA");
  assert.equal(store.validateCheckout({ cart_version: 1, fulfillment_type: "delivery", customer_label: "x".repeat(81) }).error, "INVALID_SCHEMA");

  const res = store.checkoutDemoOrder({
    cart_version: 1,
    fulfillment_type: "delivery",
    dropoff_zone: "Zone-B",
    order_time: "18:00"
  });
  assert.equal(res.ok, true);
  assert.equal(res.status, "confirmed");
  assert.equal(res.subtotal_minor, 1400);
  assert.match(res.local_order_id, /^LO-\d+$/);
  assert.equal(store.getState().cart.length, 0);
  assert.equal(store.getState().cart_version, 2);

  // Replay with old cart_version fails
  const replay = store.checkoutDemoOrder({ cart_version: 1, fulfillment_type: "delivery" });
  assert.equal(replay.ok, false);
  assert.equal(replay.error, "EMPTY_CART");
});

test("validateQuoteOffer rejects negative price, expired quotes, and unsafe URIs", () => {
  const validOffer = {
    quote_ref: "KES-Q-1",
    courier: "https://kestrel-express.pages.dev/kestrel",
    currency: "USD",
    price_minor: 799,
    eta_minutes: 25,
    window: "2026-11-25T18:30:00Z",
    valid_until: "2099-12-31T23:59:59Z",
    constraints: ["Insulated bag"]
  };
  assert.equal(validateQuoteOffer(validOffer, { expectedOrigin: "https://kestrel-express.pages.dev" }).ok, true);
  assert.equal(validateQuoteOffer(null).error, "INVALID_SCHEMA");
  assert.equal(validateQuoteOffer({ ...validOffer, quote_ref: "" }).error, "INVALID_SCHEMA");
  assert.equal(validateQuoteOffer({ ...validOffer, courier: "javascript:alert(1)" }).error, "INVALID_SCHEMA");
  assert.equal(validateQuoteOffer({ ...validOffer, courier: "https://evil.example/kestrel" }, { expectedOrigin: "https://kestrel-express.pages.dev" }).error, "INVALID_SCHEMA");
  assert.equal(validateQuoteOffer({ ...validOffer, currency: "us" }).error, "INVALID_SCHEMA");
  assert.equal(validateQuoteOffer({ ...validOffer, price_minor: -1 }).error, "INVALID_SCHEMA");
  assert.equal(validateQuoteOffer({ ...validOffer, eta_minutes: 0 }).error, "INVALID_SCHEMA");
  assert.equal(validateQuoteOffer({ ...validOffer, window: "bad" }).error, "INVALID_SCHEMA");
  assert.equal(validateQuoteOffer({ ...validOffer, valid_until: "bad" }).error, "INVALID_SCHEMA");
  assert.equal(validateQuoteOffer({ ...validOffer, valid_until: "2020-01-01T00:00:00Z" }).error, "QUOTE_EXPIRED");
  assert.equal(validateQuoteOffer({ ...validOffer, constraints: "not-array" }).error, "INVALID_SCHEMA");

  assert.equal(isSafeCourierUri("http://localhost:8081/kestrel"), true);
  assert.equal(isSafeCourierUri("http://evil.example/kestrel"), false);
  assert.equal(isSafeCourierUri("not a url"), false);
  assert.equal(containsPii("user@example.com"), true);
  assert.equal(containsPii("555-123-4567"), true);
  assert.equal(containsPii("Zone-B"), false);
  assert.equal(containsPii(123), false);
});

test("delivery tracking, UnknownOutcome, and peer circuit breaker behave deterministically", () => {
  const store = createRestaurantStore();
  const id = generateClientOrderId();
  assert.match(id, /^[0-9a-f-]{36}$/i);

  const tracked = store.beginDeliveryTracking({
    courierOrigin: "http://localhost:8081",
    courierName: "Kestrel Express",
    clientOrderId: id
  });
  assert.equal(tracked.status, "Confirming");
  assert.ok(tracked.reconcile_url.includes(id));

  const unknown = store.markDeliveryUnknownOutcome("http://localhost:8081", id);
  assert.equal(unknown.status, "UnknownOutcome");

  const confirmed = store.markDeliveryConfirmed({
    order_ref: "KES-8821",
    client_order_id: id,
    status: "confirmed",
    accepted_window: "2026-11-25T18:30:00Z",
    courier_contact: `http://localhost:8081/index.html?client_order_id=${id}`
  });
  assert.equal(confirmed.status, "Confirmed");

  assert.equal(store.recordPeerOutcome("http://localhost:8081", false).degraded, false);
  assert.equal(store.recordPeerOutcome("http://localhost:8081", false).degraded, true);
  assert.equal(store.recordPeerOutcome("http://localhost:8081", true).degraded, false);
  assert.equal(MENU.length, 4);
});


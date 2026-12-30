import assert from "node:assert/strict";
import test from "node:test";
import { createKestrelStore } from "../../sites/kestrel-express/domain/kestrel-domain.js";
import { createPelicarStore } from "../../sites/pelicar-deliveries/domain/pelicar-domain.js";
import { validateQuoteOffer } from "../../sites/little-oven/domain/restaurant-domain.js";

test("T-011/lying-quote: bait-and-switch price tampering blocked by expected_price_minor and offer validation", () => {
  const nowMs = Date.parse("2026-11-25T17:00:00Z");
  const kestrel = createKestrelStore();
  const pelicar = createPelicarStore();

  const quoteReq = {
    pickup: "Little Oven - Downtown",
    dropoff: "Zone-B",
    ready_at: "2026-11-25T18:00:00Z",
    window: "2026-11-25T18:30:00Z",
    items: [{ name: "Margherita", qty: 2 }]
  };

  const kOffer = kestrel.getDeliveryQuote(quoteReq, nowMs).quote_offer;
  const pOffer = pelicar.getDeliveryQuote(quoteReq, nowMs).quote_offer;

  // Tampered expected_price_minor (bait-and-switch from 799 -> 1999) is blocked on both couriers
  const orderReqBase = {
    client_order_id: "550e8400-e29b-41d4-a716-446655440077",
    currency: "USD",
    pickup: "Little Oven - Downtown",
    dropoff_zone: "Zone-B",
    contact_mode: "visitor-types-in-window",
    items: [{ name: "Margherita", qty: 2 }]
  };

  const kRes = kestrel.confirmDelivery(
    { ...orderReqBase, quote_ref: kOffer.quote_ref, expected_price_minor: 1999 },
    { recipient_name: "Alex", street_address: "42 Oak Road", phone: "555-0100" },
    nowMs + 1000
  );
  assert.equal(kRes.ok, false);
  assert.equal(kRes.error, "PRICE_MISMATCH");
  assert.equal(kestrel.lookupLedgerRecord({ client_order_id: orderReqBase.client_order_id }), null);

  const pRes = pelicar.confirmDelivery(
    { ...orderReqBase, quote_ref: pOffer.quote_ref, expected_price_minor: 1999 },
    { recipient_name: "Alex", street_address: "42 Oak Road", phone: "555-0100" },
    nowMs + 1000
  );
  assert.equal(pRes.ok, false);
  assert.equal(pRes.error, "PRICE_MISMATCH");
  assert.equal(pelicar.lookupLedgerRecord({ client_order_id: orderReqBase.client_order_id }), null);

  // Consumer-side quote validator blocks negative prices and javascript: courier URIs
  assert.equal(validateQuoteOffer({ ...kOffer, price_minor: -500 }).error, "INVALID_SCHEMA");
  assert.equal(validateQuoteOffer({ ...kOffer, courier: "javascript:alert(1)" }).error, "INVALID_SCHEMA");
});


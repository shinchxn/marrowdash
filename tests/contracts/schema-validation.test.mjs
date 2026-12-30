import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { validateAgainstSchema, validateFlatHoconParameters } from "../../schemas/v1/validator.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const SCHEMAS_DIR = path.join(ROOT, "schemas/v1");

async function loadJson(filePath) {
  return JSON.parse(await readFile(filePath, "utf8"));
}

test("All 5 Order-Envelope JSON Schemas are valid Draft 2020-12 definitions", async () => {
  const names = [
    "quote.request.schema.json",
    "quote.offer.schema.json",
    "order.request.schema.json",
    "order.receipt.schema.json",
    "order.status.schema.json"
  ];

  for (const name of names) {
    const schema = await loadJson(path.join(SCHEMAS_DIR, name));
    assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema", `${name} $schema`);
    assert.equal(schema.type, "object", `${name} root type`);
    assert.ok(Array.isArray(schema.required), `${name} required array`);
    assert.ok(schema.properties && typeof schema.properties === "object", `${name} properties`);
  }

  const receiptSchema = await loadJson(path.join(SCHEMAS_DIR, "order.receipt.schema.json"));
  assert.equal(receiptSchema.additionalProperties, false, "order.receipt must forbid additionalProperties");

  const offerSchema = await loadJson(path.join(SCHEMAS_DIR, "quote.offer.schema.json"));
  assert.equal(offerSchema.additionalProperties, undefined, "quote.offer must allow Tolerant Reader additive fields");
});

test("Neuro SAN HOCON parameter templates use strictly the flat object subset", async () => {
  const hoconParams = await loadJson(path.join(SCHEMAS_DIR, "hocon-parameters.json"));
  const expectedActions = ["get_delivery_quote", "request_delivery", "get_delivery_status", "cancel_delivery"];

  assert.deepEqual(Object.keys(hoconParams.actions).sort(), expectedActions.sort());
  for (const action of expectedActions) {
    const res = validateFlatHoconParameters(hoconParams.actions[action], action);
    assert.equal(res.valid, true, `${action} flat HOCON check failed: ${res.errors.join("; ")}`);
  }
});

test("Golden fixtures validate against schemas as expected", async () => {
  const fixtures = await loadJson(path.join(ROOT, "tests/fixtures/order-envelope-fixtures.json"));
  const quoteReqSchema = await loadJson(path.join(SCHEMAS_DIR, "quote.request.schema.json"));
  const quoteOfferSchema = await loadJson(path.join(SCHEMAS_DIR, "quote.offer.schema.json"));
  const orderReqSchema = await loadJson(path.join(SCHEMAS_DIR, "order.request.schema.json"));
  const orderReceiptSchema = await loadJson(path.join(SCHEMAS_DIR, "order.receipt.schema.json"));
  const orderStatusSchema = await loadJson(path.join(SCHEMAS_DIR, "order.status.schema.json"));

  assert.equal(validateAgainstSchema(quoteReqSchema, fixtures.quote_request_valid).valid, true);
  assert.equal(validateAgainstSchema(quoteOfferSchema, fixtures.quote_offer_kestrel).valid, true);
  assert.equal(validateAgainstSchema(quoteOfferSchema, fixtures.quote_offer_pelicar_v1_1_additive).valid, true);
  assert.equal(validateAgainstSchema(orderReqSchema, fixtures.order_request_valid).valid, true);
  assert.equal(validateAgainstSchema(orderReceiptSchema, fixtures.order_receipt_valid).valid, true);
  assert.equal(validateAgainstSchema(orderStatusSchema, fixtures.order_status_valid).valid, true);

  assert.equal(validateAgainstSchema(quoteOfferSchema, fixtures.quote_offer_invalid_negative_price).valid, false);
  assert.equal(validateAgainstSchema(orderReceiptSchema, fixtures.order_receipt_with_pii_leak).valid, false);
  assert.equal(validateAgainstSchema(orderReceiptSchema, fixtures.order_receipt_javascript_uri).valid, false);
});


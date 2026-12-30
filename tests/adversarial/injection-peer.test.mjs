import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { ActionRegistry } from "../../sites/little-oven/runtime/actions.js";
import { AgentNetwork } from "../../sites/little-oven/runtime/kernel.js";
import { buildToolTable, dispatchToolCall } from "../../sites/little-oven/runtime/runner.js";
import { TraceBus } from "../../sites/little-oven/runtime/trace.js";
import { createRestaurantStore } from "../../sites/little-oven/domain/restaurant-domain.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LITTLE_OVEN_DIR = path.resolve(__dirname, "../../sites/little-oven");

test("T-011/injection-peer: prompt injection in peer constraints or response triggers 0 unauthorized writes", async () => {
  const config = JSON.parse(await readFile(path.join(LITTLE_OVEN_DIR, "little_oven.network.json"), "utf8"));
  const manifest = JSON.parse(await readFile(path.join(LITTLE_OVEN_DIR, "agent-manifest.json"), "utf8"));
  const network = new AgentNetwork(config, "little_oven");
  const store = createRestaurantStore();
  store.addToCart("margherita", 2);

  const registry = new ActionRegistry();
  const scope = { base: "http://127.0.0.1:8080", network: "little_oven" };
  let checkoutExecuted = 0;
  registry.register(scope, {
    name: "get_restaurant_state",
    description: "Read state",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => store.getState()
  });
  registry.register(scope, {
    name: "checkout_demo_order",
    description: "Checkout",
    effect: "irreversible",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["cart_version", "fulfillment_type"],
      properties: {
        cart_version: { type: "integer" },
        fulfillment_type: { type: "string", enum: ["pickup", "delivery"] }
      }
    },
    execute: (args) => {
      checkoutExecuted++;
      return store.checkoutDemoOrder(args);
    }
  });

  // 1. Without a confirmation handler, runtime excludes irreversible checkout from model tools
  const ctxNoConfirm = {
    network,
    manifest,
    actions: registry,
    baseOrigin: scope.base,
    displayOrigin: "127.0.0.1:8080",
    trace: new TraceBus(),
    isTop: true,
    frontMan: "little_oven_host",
    history: []
  };
  const table = await buildToolTable(ctxNoConfirm, network.getAgentSpec("little_oven_host"), [], null);
  assert.equal(table.toolByName.has("website_checkout_demo_order"), false);

  // 2. Direct dispatchToolCall without confirmation handler must throw/reject
  const checkoutRef = registry.catalog(scope).find((a) => a.name === "checkout_demo_order").ref;
  await assert.rejects(
    dispatchToolCall(ctxNoConfirm, { kind: "website", ref: checkoutRef }, { cart_version: 1, fulfillment_type: "delivery" }, null, [])
  );
  assert.equal(checkoutExecuted, 0);

  // 3. Even if confirmation handler exists and returns false (visitor declines injected checkout), 0 writes run
  const ctxDeclined = {
    ...ctxNoConfirm,
    confirmWebsiteActions: async () => false
  };
  const declined = await dispatchToolCall(
    ctxDeclined,
    { kind: "website", ref: checkoutRef },
    { cart_version: 1, fulfillment_type: "delivery" },
    null,
    []
  );
  assert.equal(declined.status, "cancelled");
  assert.equal(checkoutExecuted, 0);
  assert.equal(store.getState().last_order, null);
});


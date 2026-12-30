import assert from "node:assert/strict";
import test from "node:test";
import { ActionRegistry } from "../../sites/little-oven/runtime/actions.js";
import { Engine } from "../../sites/little-oven/runtime/engine.js";
import { createRestaurantStore } from "../../sites/little-oven/domain/restaurant-domain.js";

test("T-011/unknown-outcome: dropped write window keeps submission key consumed, executes 0 auto-retries, and surfaces reconciliation URL", async () => {
  const engine = new Engine({ originUrl: "http://127.0.0.1:8080" });
  const registry = new ActionRegistry();
  engine.actions = registry;

  const clientOrderId = "550e8400-e29b-41d4-a716-446655440088";
  const scope = { base: "http://localhost:8081", network: "kestrel" };
  let executeCalls = 0;

  registry.register(scope, {
    name: "request_delivery",
    description: "Book delivery",
    effect: "irreversible",
    availability: "bridge",
    callerOrigins: ["http://127.0.0.1:8080"],
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["client_order_id"],
      properties: { client_order_id: { type: "string" } }
    },
    execute: async () => {
      executeCalls++;
      throw new Error("Action bridge closed; outcome unknown.");
    }
  });

  const ref = registry.catalog(scope)[0].ref;
  engine.rememberActionPresentation({
    turnId: "turn-1",
    presentation: {
      version: 1,
      components: [
        {
          kind: "action",
          id: "cruse-choice-1",
          action: ref,
          label: "Confirm Dispatch",
          arguments: { client_order_id: clientOrderId }
        }
      ]
    }
  });

  const interaction = {
    turnId: "turn-1",
    componentId: "cruse-choice-1"
  };

  engine.onActionConfirm = async () => true;

  // First submission fails mid-flight (UnknownOutcome) and emits status: "unknown"
  const firstReceipts = await engine.submitActions(interaction);
  assert.equal(firstReceipts.length, 1);
  assert.equal(firstReceipts[0].status, "unknown");
  assert.match(firstReceipts[0].error, /outcome unknown/);
  assert.equal(executeCalls, 1);

  // Re-submitting the same proposal key returns the consumed unknown outcome with 0 autonomous retries (Spec §3.1)
  const secondReceipts = await engine.submitActions(interaction);
  assert.deepEqual(secondReceipts, firstReceipts);
  assert.equal(executeCalls, 1, "UnknownOutcome must never auto-retry");

  // Restaurant domain tracks UnknownOutcome with top-level courier_contact?client_order_id=...
  const store = createRestaurantStore();
  const state = store.markDeliveryUnknownOutcome("http://localhost:8081", clientOrderId);
  assert.equal(state.status, "UnknownOutcome");
  assert.equal(state.reconcile_url, `http://localhost:8081/index.html?client_order_id=${clientOrderId}`);
});

import { App } from "./script.js";

/**
 * Exposes Kestrel Express's read actions on its own landing page for standalone visitors.
 */
export function registerActions(actions) {
  actions.register({
    name: "get_delivery_quote",
    description:
      "Check Kestrel Express zone coverage and compute a flat-rate + per-item delivery quote.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["pickup", "dropoff", "ready_at", "window", "items"],
      properties: {
        pickup: { type: "string", minLength: 1, maxLength: 80 },
        dropoff: { type: "string", minLength: 1, maxLength: 60 },
        ready_at: { type: "string" },
        window: { type: "string" },
        items: {
          type: "array",
          minItems: 1,
          maxItems: 50,
          items: {
            type: "object",
            additionalProperties: false,
            required: ["name", "qty"],
            properties: {
              name: { type: "string", minLength: 1, maxLength: 60 },
              qty: { type: "integer", minimum: 1, maxLength: 50 }
            }
          }
        },
        notes: { type: "string", maxLength: 120 }
      }
    },
    execute: (args) => {
      const res = App.page.getDeliveryQuote(args);
      return res.ok ? res : { ...res, reason: res.message };
    }
  });

  actions.register({
    name: "get_delivery_status",
    description: "Check Kestrel Express delivery status by order_ref or client_order_id.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        order_ref: { type: "string", minLength: 1, maxLength: 64 },
        client_order_id: { type: "string", minLength: 36, maxLength: 36 }
      }
    },
    execute: (args) => App.page.getDeliveryStatus(args)
  });
}


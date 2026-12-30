import { createPelicarStore } from "../domain/pelicar-domain.js";
import { WriteWindow } from "./write-window.js";

/**
 * Registers Pelicar Deliveries' 4 canonical bridge actions (2 reads + 2 writes).
 */
class PelicarBridgeActions {
  static CALLERS = [
    "https://marrowdash-little-oven.pages.dev"
  ];

  static createReadStore() {
    const origin = (typeof window !== "undefined" && window.location?.origin) || "https://marrowdash-pelicar-deliveries.pages.dev";
    const storage = typeof window !== "undefined" ? window.localStorage || null : null;
    return createPelicarStore({ courierOrigin: origin, networkPath: "/pelicar", storage });
  }

  static registerActions(actions) {
    actions.register({
      name: "get_delivery_quote",
      description:
        "Check zone serviceability and compute a zone-tiered Pelicar Deliveries cargo bike quote (coverage folded into this single read). Never pass street addresses, emails, or phone numbers.",
      effect: "read",
      availability: "bridge",
      callerOrigins: PelicarBridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["pickup", "dropoff", "ready_at", "window", "items"],
        properties: {
          schema_version: { type: "string", minLength: 3, maxLength: 10 },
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
        const isoRe = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
        const nowMs = Date.now();
        const readyRaw = String(args?.ready_at || "").trim();
        const readyIso = isoRe.test(readyRaw) ? readyRaw : new Date(nowMs).toISOString();
        const winRaw = String(args?.window || "").trim();
        const winIso = isoRe.test(winRaw) ? winRaw : new Date(Date.parse(readyIso) + 35 * 60000).toISOString();
        const zoneMatch = /^\s*zone[\s_-]*([abc])\s*$/i.exec(String(args?.dropoff || ""));
        const dropoff = zoneMatch ? `Zone-${zoneMatch[1].toUpperCase()}` : args?.dropoff;
        const res = PelicarBridgeActions.createReadStore().getDeliveryQuote({
          ...args,
          dropoff,
          ready_at: readyIso,
          window: winIso
        });
        return res.ok ? res : { ...res, reason: res.message };
      }
    });

    actions.register({
      name: "get_delivery_status",
      description:
        "Query Pelicar Deliveries order status (order.status) by order_ref or client_order_id.",
      effect: "read",
      availability: "bridge",
      callerOrigins: PelicarBridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          order_ref: { type: "string", minLength: 1, maxLength: 64 },
          client_order_id: { type: "string", minLength: 36, maxLength: 36 }
        }
      },
      execute: (args) => {
        const res = PelicarBridgeActions.createReadStore().getDeliveryStatus(args);
        if (res.ok === false) return { ...res, reason: res.message };
        if (res.state === "not_found" && typeof window !== "undefined" && window.top !== window) {
          const origin = window.location?.origin || "https://marrowdash-pelicar-deliveries.pages.dev";
          const cid = args?.client_order_id ? `?client_order_id=${encodeURIComponent(args.client_order_id)}` : (args?.order_ref ? `?order_ref=${encodeURIComponent(args.order_ref)}` : "");
          return {
            ...res,
            storage_partitioned_hint: true,
            reconcile_url: `${origin}/index.html${cid}`,
            message: `Order not visible inside cross-origin bridge iframe due to third-party storage partitioning. Verify at Pelicar Deliveries top-level status page: ${origin}/index.html${cid}`
          };
        }
        return res;
      }
    });

    actions.register(WriteWindow.requestDeliveryDefinition());
    actions.register(WriteWindow.cancelDeliveryDefinition());
  }
}

export const registerActions = PelicarBridgeActions.registerActions;

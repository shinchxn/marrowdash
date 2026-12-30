import { App } from "./script.js";

/**
 * Registers Little Oven Pizza's local website_* tools with the browser runtime.
 * All business rules live in domain/restaurant-domain.js via App.page.
 */
class RestaurantActions {
  static registerActions(actions) {
    actions.register({
      name: "get_restaurant_state",
      description:
        "Read the live menu catalog, current cart, subtotal_minor, cart_version, last_order, active_delivery, and courier partner page links. Call this before answering menu/cart questions or calling website_checkout_demo_order.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false
      },
      execute: () => App.page.getState()
    });

    actions.register({
      name: "add_to_cart",
      description:
        "Add a quantity (1..20) of a menu pizza to the visible cart immediately. Returns updated cart, subtotal_minor, and new cart_version. Does not place an order.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["item_id", "qty"],
        properties: {
          item_id: {
            type: "string",
            enum: App.page.catalogIds(),
            description: "Menu item ID from website_get_restaurant_state."
          },
          qty: {
            type: "integer",
            minimum: 1,
            maximum: 20,
            description: "Integer quantity between 1 and 20."
          }
        }
      },
      execute: ({ item_id, qty }) => {
        const res = App.page.addToCart(item_id, qty);
        return res.ok ? res : { ...res, reason: res.message };
      }
    });

    actions.register({
      name: "set_cart",
      description:
        "Replace the shared restaurant cart with the full item list. Pass an empty array to clear the cart. Returns updated cart and cart_version.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["items"],
        properties: {
          items: {
            type: "array",
            maxItems: App.page.catalogIds().length,
            items: {
              type: "object",
              additionalProperties: false,
              required: ["item_id", "qty"],
              properties: {
                item_id: {
                  type: "string",
                  enum: App.page.catalogIds()
                },
                qty: {
                  type: "integer",
                  minimum: 1,
                  maximum: 20
                }
              }
            }
          }
        }
      },
      execute: ({ items }) => {
        const res = App.page.setCart(items);
        return res.ok ? res : { ...res, reason: res.message };
      }
    });

    actions.register({
      name: "checkout_demo_order",
      description:
        "Place a simulated local restaurant demo order for the current cart. Always pass the latest cart_version from website_get_restaurant_state or the last cart update; stale versions are rejected with STALE_CART_VERSION. Never pass street addresses or phone numbers.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["cart_version", "fulfillment_type"],
        properties: {
          cart_version: {
            type: "integer",
            minimum: 0,
            description: "Current cart_version from website_get_restaurant_state."
          },
          fulfillment_type: {
            type: "string",
            enum: ["pickup", "delivery"]
          },
          dropoff_zone: {
            type: "string",
            maxLength: 60,
            description: "Optional zone label only (e.g., Zone-B); never a street address."
          },
          order_time: {
            type: "string",
            maxLength: 5,
            description: "Optional HH:MM 24-hour time today."
          },
          customer_label: {
            type: "string",
            maxLength: 80,
            description: "Optional non-PII table or guest label."
          }
        }
      },
      execute: (args) => {
        const res = App.page.checkoutDemoOrder(args);
        return res.ok ? res : { ...res, reason: res.message };
      }
    });
  }
}

export const registerActions = RestaurantActions.registerActions;


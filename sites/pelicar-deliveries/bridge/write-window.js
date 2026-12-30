import { createPelicarStore, formatMoney } from "../domain/pelicar-domain.js";

/**
 * Top-level write window for Pelicar Deliveries shared writes (request_delivery, cancel_delivery).
 * Collects visitor contact details strictly on Pelicar's origin and returns only a reference-only receipt.
 */
export class WriteWindow {
  static CALLERS = [
    "https://marrowdash-little-oven.pages.dev"
  ];

  static FIELDS = [
    { name: "recipient_name", label: "Recipient name", type: "text", autocomplete: "name", maxLength: 80 },
    { name: "street_address", label: "Street address", type: "text", autocomplete: "street-address", maxLength: 200 },
    { name: "phone", label: "Phone number", type: "tel", autocomplete: "tel", maxLength: 25 }
  ];

  static SITE_NAME = "Pelicar Deliveries";

  static createStore() {
    const origin = (typeof window !== "undefined" && window.location?.origin) || "https://marrowdash-pelicar-deliveries.pages.dev";
    const storage = typeof window !== "undefined" ? window.localStorage || null : null;
    return createPelicarStore({ courierOrigin: origin, networkPath: "/pelicar", storage });
  }

  static requestDeliveryDefinition() {
    return {
      name: "request_delivery",
      description:
        "Book delivery with Pelicar Deliveries in one call. Opens Pelicar's own window where the visitor verifies the price and enters their street address and phone. Never pass street addresses or phone numbers here. Returns a reference-only order_receipt.",
      effect: "irreversible",
      availability: "bridge",
      callerOrigins: WriteWindow.CALLERS,
      confirmsInWindow: true,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: [
          "client_order_id",
          "quote_ref",
          "expected_price_minor",
          "currency",
          "pickup",
          "dropoff_zone",
          "contact_mode",
          "items"
        ],
        properties: {
          schema_version: { type: "string", minLength: 3, maxLength: 10 },
          client_order_id: { type: "string", minLength: 36, maxLength: 36 },
          quote_ref: { type: "string", minLength: 1, maxLength: 64 },
          expected_price_minor: { type: "integer", minimum: 0, maximum: 1000000 },
          currency: { type: "string", minLength: 3, maxLength: 3 },
          pickup: { type: "string", minLength: 1, maxLength: 80 },
          dropoff_zone: { type: "string", minLength: 1, maxLength: 60 },
          contact_mode: { type: "string", enum: ["visitor-types-in-window"] },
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
          }
        }
      },
      execute: WriteWindow.startRequestDelivery
    };
  }

  static cancelDeliveryDefinition() {
    return {
      name: "cancel_delivery",
      description:
        "Cancel an un-dispatched Pelicar Deliveries order by order_ref after visitor confirmation in Pelicar's window.",
      effect: "irreversible",
      availability: "bridge",
      callerOrigins: WriteWindow.CALLERS,
      confirmsInWindow: true,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["order_ref"],
        properties: {
          order_ref: { type: "string", minLength: 1, maxLength: 64 },
          client_order_id: { type: "string", minLength: 36, maxLength: 36 }
        }
      },
      execute: WriteWindow.startCancelDelivery
    };
  }

  static startRequestDelivery(args, context) {
    const zoneMatch = /^\s*zone[\s_-]*([abc])\s*$/i.exec(String(args?.dropoff_zone || ""));
    const normalizedArgs = zoneMatch ? { ...args, dropoff_zone: `Zone-${zoneMatch[1].toUpperCase()}` } : args;
    const store = WriteWindow.createStore();
    const existing = store.lookupLedgerRecord({ client_order_id: normalizedArgs.client_order_id });
    if (existing) {
      return store.confirmDelivery(normalizedArgs, {
        recipient_name: existing.recipient_name,
        street_address: existing.street_address,
        phone: existing.phone
      });
    }
    const check = store.validateOrderRequest(normalizedArgs);
    if (!check.ok) {
      return { ...check, reason: check.message };
    }
    const state = {
      mode: "request",
      store,
      request: normalizedArgs,
      priceMinor: check.price_minor,
      caller: WriteWindow.hostOf(context?.callerOrigin),
      done: false
    };
    return new Promise((resolve) => WriteWindow.showForm(state, resolve));
  }

  static startCancelDelivery(args, context) {
    const store = WriteWindow.createStore();
    const existing = store.lookupLedgerRecord(args);
    if (!existing) {
      return { ok: false, error: "NOT_FOUND", message: "Delivery order reference was not found.", reason: "Delivery order reference was not found.", retryable: false };
    }
    if (existing.state === "in_transit" || existing.state === "delivered") {
      const msg = `Order ${existing.order_ref} is already ${existing.state} and cannot be cancelled automatically.`;
      return { ok: false, error: "ALREADY_DISPATCHED", message: msg, reason: msg, retryable: false };
    }
    const state = {
      mode: "cancel",
      store,
      request: args,
      existing,
      caller: WriteWindow.hostOf(context?.callerOrigin),
      done: false
    };
    return new Promise((resolve) => WriteWindow.showCancelForm(state, resolve));
  }

  static showForm(state, resolve) {
    state.resolve = resolve;
    document.title = `${WriteWindow.SITE_NAME} — Confirm Delivery`;
    WriteWindow.addStyles();
    const box = WriteWindow.el("main", "");
    const intro = WriteWindow.el("section", "", "intro");
    intro.append(
      WriteWindow.el("h1", "Confirm Pelicar cargo bike delivery"),
      WriteWindow.el(
        "p",
        `Requested by ${state.caller}. Verify the price below and enter your delivery details here — they never leave Pelicar Deliveries.`
      )
    );

    const summary = WriteWindow.el("section", "", "panel");
    const itemsText = state.request.items.map((i) => `${i.qty}x ${i.name}`).join(", ");
    summary.append(
      WriteWindow.el("h2", `Delivery Fee: ${formatMoney(state.priceMinor, state.request.currency)}`),
      WriteWindow.el("p", `Pickup: ${state.request.pickup}`),
      WriteWindow.el("p", `Dropoff zone: ${state.request.dropoff_zone}`),
      WriteWindow.el("p", `Items: ${itemsText}`),
      WriteWindow.el("p", `client_order_id: ${state.request.client_order_id}`, "mono")
    );

    const form = WriteWindow.el("form", "", "panel");
    form.noValidate = true;
    state.form = form;
    state.messages = { request: WriteWindow.msgEl("request") };
    form.append(state.messages.request);

    for (const field of WriteWindow.FIELDS) {
      const wrap = WriteWindow.el("div", "", "field");
      const label = WriteWindow.el("label", field.label);
      label.htmlFor = `write-${field.name}`;
      const input = document.createElement("input");
      input.id = label.htmlFor;
      input.name = field.name;
      input.type = field.type;
      input.autocomplete = field.autocomplete;
      input.maxLength = field.maxLength;
      input.required = true;
      state.messages[field.name] = WriteWindow.msgEl(field.name);
      wrap.append(label, input, state.messages[field.name]);
      form.append(wrap);
    }

    const actions = WriteWindow.el("div", "", "actions");
    const confirmBtn = WriteWindow.el("button", `Confirm delivery (${formatMoney(state.priceMinor, state.request.currency)})`);
    confirmBtn.type = "submit";
    const cancelBtn = WriteWindow.el("button", "Cancel", "secondary");
    cancelBtn.type = "button";
    actions.append(confirmBtn, cancelBtn);
    form.append(actions);

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (state.done) return;
      const details = Object.fromEntries(WriteWindow.FIELDS.map((f) => [f.name, form.elements[f.name].value]));
      const detailErrors = state.store.validateVisitorDetails(details);
      WriteWindow.showErrors(state, detailErrors);
      if (Object.keys(detailErrors).length > 0) return;

      const result = state.store.confirmDelivery(state.request, details);
      if (!result.ok) {
        WriteWindow.showErrors(state, { request: result.message });
        return;
      }
      state.done = true;
      const receipt = result.order_receipt;
      const conf = WriteWindow.el("section", "", "confirmation");
      conf.append(
        WriteWindow.el("h2", "Delivery confirmed"),
        WriteWindow.el("p", `Order reference: ${receipt.order_ref}`),
        WriteWindow.el("p", `This window will return only your order_ref to ${state.caller}.`)
      );
      box.replaceChildren(conf);
      state.resolve(receipt);
    });

    cancelBtn.addEventListener("click", () => {
      if (state.done) return;
      state.done = true;
      box.replaceChildren(WriteWindow.el("section", "Cancelled. Nothing was booked.", "panel"));
      state.resolve({
        ok: false,
        error: "VISITOR_CANCELLED",
        message: "The visitor cancelled in the Pelicar Deliveries window.",
        reason: "The visitor cancelled in the Pelicar Deliveries window.",
        retryable: false
      });
    });

    box.append(intro, summary, form);
    const header = document.createElement("header");
    header.append(WriteWindow.el("span", WriteWindow.SITE_NAME, "brand"));
    document.body.replaceChildren(header, box);
    form.elements[WriteWindow.FIELDS[0].name].focus();
  }

  static showCancelForm(state, resolve) {
    state.resolve = resolve;
    document.title = `${WriteWindow.SITE_NAME} — Cancel Delivery`;
    WriteWindow.addStyles();
    const box = WriteWindow.el("main", "");
    const card = WriteWindow.el("section", "", "panel");
    card.append(
      WriteWindow.el("h1", `Cancel order ${state.existing.order_ref}?`),
      WriteWindow.el("p", `Requested by ${state.caller}.`),
      WriteWindow.el("p", `Zone: ${state.existing.dropoff_zone}`)
    );
    const actions = WriteWindow.el("div", "", "actions");
    const confirmBtn = WriteWindow.el("button", "Confirm cancellation");
    confirmBtn.type = "button";
    const keepBtn = WriteWindow.el("button", "Keep delivery", "secondary");
    keepBtn.type = "button";
    actions.append(confirmBtn, keepBtn);
    card.append(actions);

    confirmBtn.addEventListener("click", () => {
      if (state.done) return;
      state.done = true;
      const res = state.store.cancelDelivery(state.request);
      if (!res.ok) {
        state.resolve({ ...res, reason: res.message });
        return;
      }
      box.replaceChildren(WriteWindow.el("section", `Order ${res.order_receipt.order_ref} cancelled.`, "confirmation"));
      state.resolve(res.order_receipt);
    });
    keepBtn.addEventListener("click", () => {
      if (state.done) return;
      state.done = true;
      box.replaceChildren(WriteWindow.el("section", "Delivery kept.", "panel"));
      state.resolve({
        ok: false,
        error: "VISITOR_CANCELLED",
        message: "The visitor kept the delivery.",
        reason: "The visitor kept the delivery.",
        retryable: false
      });
    });

    box.append(card);
    const header = document.createElement("header");
    header.append(WriteWindow.el("span", WriteWindow.SITE_NAME, "brand"));
    document.body.replaceChildren(header, box);
  }

  static showErrors(state, errors) {
    for (const [key, node] of Object.entries(state.messages)) {
      const msg = errors[key] || "";
      node.textContent = msg;
      node.hidden = !msg;
    }
  }

  static addStyles() {
    if (typeof document === "undefined") return;
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = new URL("../styles.css", import.meta.url).href;
    document.head.append(sheet);
  }

  static hostOf(origin) {
    try {
      return new URL(origin).host;
    } catch {
      return "caller site";
    }
  }

  static el(tag, text, className = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  static msgEl(name) {
    const p = WriteWindow.el("p", "", "field-error");
    p.id = `write-${name}-error`;
    p.hidden = true;
    return p;
  }
}

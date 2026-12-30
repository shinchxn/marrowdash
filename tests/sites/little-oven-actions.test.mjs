import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { ActionRegistry } from "../../sites/little-oven/runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../../sites/little-oven/runtime/kernel.js";
import { buildToolTable, runAgent } from "../../sites/little-oven/runtime/runner.js";
import { TraceBus } from "../../sites/little-oven/runtime/trace.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_DIR = path.resolve(__dirname, "../../sites/little-oven");

class StubElement {
  constructor(tag, id = null) {
    this.tag = tag;
    this.id = id;
    this.children = [];
    this.attrs = {};
    this.handlers = {};
    this.classList = {
      _set: new Set(),
      toggle: (name, force) => {
        if (force === undefined) {
          if (this.classList._set.has(name)) this.classList._set.delete(name);
          else this.classList._set.add(name);
        } else if (force) {
          this.classList._set.add(name);
        } else {
          this.classList._set.delete(name);
        }
      }
    };
    this.value = "";
    this.textContent = "";
    this.hidden = false;
    this.disabled = false;
    this.required = false;
    this.validityMessage = "";
    this.tabIndex = 0;
    this.autofocus = false;
    this.open = false;
    this.returnValue = "";
  }
  append(...nodes) {
    this.children.push(...nodes);
  }
  replaceChildren(...nodes) {
    this.children = nodes;
  }
  setAttribute(k, v) {
    this.attrs[k] = v;
  }
  getAttribute(k) {
    return this.attrs[k];
  }
  addEventListener(name, fn) {
    this.handlers[name] = fn;
  }
  setCustomValidity(msg) {
    this.validityMessage = msg;
  }
  contains(node) {
    return this === node || this.children.some((c) => c.contains(node));
  }
  querySelectorAll(tag) {
    const out = [];
    for (const c of this.children) {
      if (c.tag === tag) out.push(c);
      out.push(...c.querySelectorAll(tag));
    }
    return out;
  }
  querySelector() {
    return null;
  }
  closest() {
    return null;
  }
  focus() {
    globalThis.document.activeElement = this;
  }
  showModal() {
    this.open = true;
  }
  close(val) {
    this.returnValue = val;
    this.open = false;
    if (this.handlers.close) this.handlers.close();
  }
  remove() { }
}

const html = await readFile(path.join(SITE_DIR, "index.html"), "utf8");
const nodes = Object.fromEntries(
  [...html.matchAll(/id="([^"]+)"/g)].map((m) => [m[1], new StubElement(m[1], m[1])])
);
const bodyChildren = [];
globalThis.document = {
  URL: "http://127.0.0.1:8080/index.html",
  activeElement: null,
  body: {
    append: (...els) => bodyChildren.push(...els)
  },
  querySelector: (selector) => {
    if (selector.startsWith("#")) return nodes[selector.slice(1)] || null;
    return null;
  },
  querySelectorAll: () => [],
  createElement: (tag) => new StubElement(tag)
};

const form = nodes["checkout-form"];
form.elements = {
  customerLabel: nodes["customer-label"],
  orderTime: nodes["order-time"]
};
form.reportValidity = () => true;
form.reset = () => {
  nodes["customer-label"].value = "";
  nodes["order-time"].value = "";
  nodes.fulfillment.value = "pickup";
};
form.reset();

const { App, setCart } = await import("../../sites/little-oven/script.js");
const { registerActions } = await import("../../sites/little-oven/restaurant-actions.js");
const { AssistantMount } = await import("../../sites/little-oven/site.js");

const scope = { base: "http://127.0.0.1:8080", network: "little_oven" };
const registry = new ActionRegistry();
registerActions({ register: (def) => registry.register(scope, def) });
const catalog = registry.catalog(scope);

const component = (name, args) => ({
  kind: "action",
  action: catalog.find((entry) => entry.name === name).ref,
  arguments: args
});
const execute = (name, args, approve = true) =>
  registry.execute(registry.prepare(component(name, args)), async () => approve, "test");

test("little-oven renders menu keyless and exposes 4 local-only website_* actions", () => {
  assert.equal(nodes["menu-items"].children.length, 4);
  assert.equal(catalog.length, 4);
  assert.ok(catalog.every((a) => a.availability === "local-only"));
  assert.equal(nodes["place-order"].disabled, true);
});

test("restaurant actions enforce cart_version, PII, XSS inert rendering, and checkout confirmation", async () => {
  const [added] = await execute("add_to_cart", { item_id: "margherita", qty: 2 });
  assert.equal(added.status, "succeeded");
  assert.equal(added.result.subtotal_minor, 2400);
  assert.equal(nodes["cart-total"].textContent, "$24.00");

  // Stale cart_version refused cleanly without throwing
  const [stale] = await execute("checkout_demo_order", {
    cart_version: added.result.cart_version - 1,
    fulfillment_type: "pickup"
  });
  assert.equal(stale.status, "succeeded");
  assert.equal(stale.result.ok, false);
  assert.equal(stale.result.error, "STALE_CART_VERSION");

  // PII rejected in dropoff_zone
  const [pii] = await execute("checkout_demo_order", {
    cart_version: added.result.cart_version,
    fulfillment_type: "delivery",
    dropoff_zone: "123 Main Street"
  });
  assert.equal(pii.result.ok, false);
  assert.equal(pii.result.error, "PII_NOT_ALLOWED");

  // Declined confirmation leaves cart untouched
  const declined = await execute(
    "checkout_demo_order",
    { cart_version: added.result.cart_version, fulfillment_type: "pickup" },
    false
  );
  assert.equal(declined, null);
  assert.equal(App.page.getState().cart.length, 1);

  // Confirmed checkout with XSS payload in customer_label renders safely via textContent
  const [ok] = await execute("checkout_demo_order", {
    cart_version: added.result.cart_version,
    fulfillment_type: "delivery",
    dropoff_zone: "Zone-B",
    order_time: "18:00",
    customer_label: "<img src=x onerror=alert(1)>"
  });
  assert.equal(ok.status, "succeeded");
  assert.equal(ok.result.ok, true);
  assert.equal(nodes["order-summary"].children.length, 0);
  assert.ok(nodes["order-summary"].textContent.includes("<img src=x onerror=alert(1)>"));
  assert.equal(App.page.getState().cart.length, 0);
});

test("AssistantMount dialog focuses heading (not Confirm), refuses stale carts, and blocks bundled writes", async () => {
  setCart([{ item_id: "vegan", qty: 1 }]);
  const state = App.page.getState();

  // Refusal returned before opening dialog when cart_version is stale
  const staleDetails = AssistantMount.reviewDetails("checkout_demo_order", {
    cart_version: state.cart_version - 1,
    fulfillment_type: "pickup"
  });
  assert.ok(staleDetails.refusal);

  // Bundled multi-action containing local irreversible checkout is rejected
  await assert.rejects(
    AssistantMount.review([
      { action: "checkout_demo_order", origin: "http://127.0.0.1:8080", effect: "irreversible", arguments: {} },
      { action: "add_to_cart", origin: "http://127.0.0.1:8080", effect: "write", arguments: {} }
    ]),
    /needs its own confirmation/
  );

  // Partner action with same name delegates to defaultReview, never site dialog
  let partnerDelegated = false;
  AssistantMount.defaultReview = async () => {
    partnerDelegated = true;
    return true;
  };
  const partnerConfirmed = await AssistantMount.review([
    { action: "checkout_demo_order", origin: "http://localhost:8081", effect: "irreversible", arguments: {} }
  ]);
  assert.equal(partnerDelegated, true);
  assert.equal(partnerConfirmed, true);

  // Site dialog sets tabIndex=-1 on heading so stray Enter cannot confirm
  bodyChildren.length = 0;
  const dialogPromise = AssistantMount.review([
    {
      action: "checkout_demo_order",
      origin: "http://127.0.0.1:8080",
      effect: "irreversible",
      arguments: { cart_version: state.cart_version, fulfillment_type: "delivery", dropoff_zone: "Zone-B" }
    }
  ]);
  const dialog = bodyChildren[0];
  assert.ok(dialog);
  const heading = dialog.children[0];
  assert.equal(heading.id, "assistant-review-title");
  assert.equal(heading.tabIndex, -1);
  assert.equal(heading.autofocus, true);
  dialog.close("confirm");
  assert.equal(await dialogPromise, true);
});

test("little_oven.network.json validates, hides irreversible checkout without confirm handler, and enforces <120-char Turn 1 peer requests", async () => {
  const config = JSON.parse(await readFile(path.join(SITE_DIR, "little_oven.network.json"), "utf8"));
  const manifest = JSON.parse(await readFile(path.join(SITE_DIR, "agent-manifest.json"), "utf8"));
  const network = new AgentNetwork(config, "little_oven");
  assert.deepEqual(validateNetwork(network).errors, []);
  assert.equal(network.findFrontMan(), "little_oven_host");
  assert.equal(manifest.peer_policy.mode, "closed");
  assert.equal(Array.isArray(manifest.allowed_peers), true);
  assert.equal(manifest.allowed_peers.length, 2);
  const kestrelTool = network.getAgentSpec("little_oven_host").tools[0];
  assert.equal(kestrelTool.startsWith(manifest.allowed_peers[0]), true);

  // Without a confirmation handler, buildToolTable must omit irreversible checkout
  const ctx = {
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
  const tableNoConfirm = await buildToolTable(ctx, network.getAgentSpec("little_oven_host"), [], null);
  assert.equal(tableNoConfirm.toolByName.has("website_checkout_demo_order"), false);
  assert.equal(tableNoConfirm.toolByName.has("website_get_restaurant_state"), true);

  // Scripted model test verifying Turn 1 compact <120-char peer request discipline
  let peerCalls = 0;
  let consentSeen = false;
  ctx.requestConsent = async (info) => {
    consentSeen = true;
    assert.ok(info.requestText.length < 120, `Peer request too long for 140-char consent card: ${info.requestText.length}`);
    return "decline";
  };
  ctx.llm = {
    async chat({ tools, messages }) {
      peerCalls++;
      if (peerCalls === 1) {
        assert.ok(tools.some((t) => t.function.name === "kestrel"));
        return {
          content: "",
          toolCalls: [
            {
              id: "q1",
              type: "function",
              function: {
                name: "kestrel",
                arguments: JSON.stringify({
                  request: "Quote: 2x Margherita, Zone-B, ready 18:00, pickup Little Oven - Downtown, no PII"
                })
              }
            }
          ]
        };
      }
      const toolMsg = messages.find((m) => m.role === "tool");
      assert.ok(toolMsg.content.startsWith("The user declined"));
      return { content: "You declined contacting Kestrel Express.", toolCalls: [] };
    }
  };
  const res = await runAgent(ctx, "little_oven_host", "Get delivery quote from Kestrel", null, []);
  assert.equal(consentSeen, true);
  assert.match(res.text, /declined/i);

  // Delivery UnknownOutcome tracking updates banner with client_order_id and courier_contact link
  const cid = "550e8400-e29b-41d4-a716-446655440000";
  App.page.markDeliveryUnknownOutcome("http://localhost:8081", cid);
  assert.equal(nodes["delivery-status-banner"].hidden, false);
  assert.ok(nodes["delivery-banner-id"].textContent.includes(cid));
  assert.equal(nodes["delivery-banner-link"].href, `http://localhost:8081/index.html?client_order_id=${cid}`);
});

test("AssistantMount normalizes unpublished Google AI Studio models to models/gemini-2.5-flash without mutating runtime/", async () => {
  const { AssistantMount } = await import("../../sites/little-oven/site.js");
  const fields = {
    "#ns-key": new StubElement("input", "ns-key"),
    "#ns-router": new StubElement("input", "ns-router"),
    "#ns-model": new StubElement("input", "ns-model"),
    "#ns-profile": new StubElement("select", "ns-profile"),
    "#ns-profile-hint": new StubElement("div", "ns-profile-hint"),
    '[data-ns-provider="Google AI Studio"]': new StubElement("a")
  };
  fields["#ns-key"].value = "AIzaTestFakeKey000000";
  fields["#ns-router"].value = "https://generativelanguage.googleapis.com/v1beta/openai";
  fields["#ns-model"].value = "gemini-4-hydrogen";
  fields['[data-ns-provider="Google AI Studio"]'].setAttribute("data-model", "models/gemini-3.8-flash");
  const engine = { routerOverride: fields["#ns-router"].value, modelOverride: "models/gemini-3.8-flash" };
  const root = { querySelector: (sel) => fields[sel] || null };

  AssistantMount.normalizeGoogleModelSettings(root, engine);
  assert.equal(fields["#ns-model"].value, "models/gemini-2.5-flash");
  assert.equal(engine.modelOverride, "models/gemini-2.5-flash");
  assert.equal(fields['[data-ns-provider="Google AI Studio"]'].getAttribute("data-model"), "models/gemini-2.5-flash");

  // Triggering input handler after ui.js sets models/gemini-3.8-flash also normalizes it
  fields["#ns-model"].value = "models/gemini-3.8-flash";
  fields["#ns-key"].handlers.input();
  assert.equal(fields["#ns-model"].value, "models/gemini-2.5-flash");

  // Non-Google routers remain completely untouched
  fields["#ns-key"].value = "sk-or-test-key";
  fields["#ns-router"].value = "https://openrouter.ai/api/v1";
  fields["#ns-model"].value = "openai/gpt-4.1-mini";
  fields["#ns-router"].handlers.input();
  assert.equal(fields["#ns-model"].value, "openai/gpt-4.1-mini");

  // On loopback, AQ. and nvapi- keys clear api.otari.ai (no hardcoded relay URL) and keep explicit user relay URLs
  globalThis.location = { hostname: "127.0.0.1" };
  try {
    fields["#ns-key"].value = "AQ.FakeTestKeyForRouting001";
    fields["#ns-router"].value = "https://api.otari.ai/api/v1";
    fields["#ns-model"].value = "alibaba/qwen3.8-flash";
    fields["#ns-key"].handlers.input();
    assert.equal(fields["#ns-router"].value, "");
    assert.equal(fields["#ns-model"].value, "gemini-flash-latest");

    fields["#ns-router"].value = "http://127.0.0.1:8787/v1";
    fields["#ns-key"].handlers.input();
    assert.equal(fields["#ns-router"].value, "http://127.0.0.1:8787/v1");
    assert.equal(fields["#ns-model"].value, "gemini-flash-latest");

    fields["#ns-key"].value = "nvapi-FakeTestKey001";
    fields["#ns-router"].value = "https://api.otari.ai/api/v1";
    fields["#ns-model"].value = "alibaba/qwen3.8-flash";
    fields["#ns-key"].handlers.input();
    assert.equal(fields["#ns-router"].value, "");
    assert.equal(fields["#ns-model"].value, "meta/llama-3.3-70b-instruct");
  } finally {
    delete globalThis.location;
  }
});

test("dev_llm_proxy translates OpenAI tool-call conversations <-> Gemini :generateContent and serves CORS preflight", async () => {
  const { openaiToGeminiRequest, geminiToOpenaiSse, sanitizeGeminiSchema, startProxyServer } = await import(
    "../../scripts/dev_llm_proxy.mjs"
  );

  const cleaned = sanitizeGeminiSchema({
    type: "object",
    additionalProperties: false,
    $schema: "https://json-schema.org/draft/2020-12/schema",
    properties: {
      pickup: { type: "string", minLength: 1, maxLength: 80 },
      version: { type: "integer", enum: [1] },
      kind: { type: "string", enum: ["action", "choice"] }
    }
  });
  assert.equal(cleaned.additionalProperties, undefined);
  assert.equal(cleaned.$schema, undefined);
  assert.equal(cleaned.properties.pickup.type, "string");
  assert.equal(cleaned.properties.pickup.minLength, undefined);
  assert.equal(cleaned.properties.version.enum, undefined);
  assert.match(cleaned.properties.version.description, /Allowed value\(s\): 1/);
  assert.deepEqual(cleaned.properties.kind.enum, ["action", "choice"]);

  const geminiReq = openaiToGeminiRequest({
    model: "gemini-flash-latest",
    messages: [
      { role: "system", content: "You are Little Oven." },
      { role: "user", content: "Get menu" },
      {
        role: "assistant",
        content: "",
        tool_calls: [{ id: "tc1", type: "function", function: { name: "website_get_restaurant_state", arguments: "{}" } }]
      },
      { role: "tool", tool_call_id: "tc1", name: "website_get_restaurant_state", content: '{"ok":true}' }
    ],
    tools: [{ type: "function", function: { name: "website_get_restaurant_state", description: "Read menu", parameters: { type: "object", additionalProperties: false, properties: {} } } }]
  });
  assert.equal(geminiReq.systemInstruction.parts[0].text, "You are Little Oven.");
  assert.equal(geminiReq.contents[1].parts[0].functionCall.name, "website_get_restaurant_state");
  assert.deepEqual(geminiReq.contents[2].parts[0].functionResponse.response, { ok: true });
  assert.equal(geminiReq.tools[0].functionDeclarations[0].parameters.additionalProperties, undefined);

  const sseOut = geminiToOpenaiSse({
    candidates: [{ content: { parts: [{ functionCall: { name: "kestrel", args: { request: "Quote Zone-B" } } }] } }],
    usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, totalTokenCount: 15 }
  }, "gemini-flash-latest");
  assert.match(sseOut, /"finish_reason":"tool_calls"/);
  assert.match(sseOut, /"name":"kestrel"/);
  assert.match(sseOut, /\[DONE\]/);

  const srv = await startProxyServer(0);
  try {
    const { port } = srv.address();
    const opt = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, { method: "OPTIONS" });
    assert.equal(opt.status, 204);
    assert.equal(opt.headers.get("access-control-allow-origin"), "*");
  } finally {
    await new Promise((resolve) => srv.close(resolve));
  }
});

test("AssistantMount.resolveProviderPair keeps router and model synchronized across OpenRouter, Otari, Google, and Groq", async () => {
  const { AssistantMount } = await import("../../sites/little-oven/site.js");

  // Switching from Otari (alibaba/qwen3.8-flash) to OpenRouter updates both router and model to verified fast tool model
  const orPair = AssistantMount.resolveProviderPair({
    key: "sk-or-fake-key",
    router: "https://api.otari.ai/api/v1",
    model: "alibaba/qwen3.8-flash"
  });
  assert.equal(orPair.nextRouter, "https://openrouter.ai/api/v1");
  assert.equal(orPair.nextModel, "nvidia/nemotron-3.5-lightning:free");

  // Switching from OpenRouter (custom :free model) back to Otari resets model to alibaba/qwen3.8-flash
  const otariPair = AssistantMount.resolveProviderPair({
    key: "otk_fake_us_key",
    router: "https://openrouter.ai/api/v1",
    model: "qwen/qwen3-coder:free"
  });
  assert.equal(otariPair.nextRouter, "https://api.otari.ai/api/v1");
  assert.equal(otariPair.nextModel, "alibaba/qwen3.8-flash");

  // Custom OpenRouter tool-calling :free model stays preserved when router is already OpenRouter
  const customOr = AssistantMount.resolveProviderPair({
    key: "sk-or-fake-key",
    router: "https://openrouter.ai/api/v1",
    model: "qwen/qwen3-coder:free"
  });
  assert.equal(customOr.nextRouter, "https://openrouter.ai/api/v1");
  assert.equal(customOr.nextModel, "qwen/qwen3-coder:free");

  // Non-loopback AQ. key never falls back to api.otari.ai
  const remoteAq = AssistantMount.resolveProviderPair({
    key: "AQ.FakeRemoteKey",
    router: "https://api.otari.ai/api/v1",
    model: "alibaba/qwen3.8-flash",
    isLoopback: false
  });
  assert.equal(remoteAq.nextRouter, "");

  // Bare otari.ai host rewrites automatically to api.otari.ai (or eu.api.otari.ai for otk_v1_eu_)
  const bareUs = AssistantMount.resolveProviderPair({
    key: "otk_fake_us_key",
    router: "https://otari.ai/api/v1",
    model: "alibaba/qwen3.8-flash"
  });
  assert.equal(bareUs.nextRouter, "https://api.otari.ai/api/v1");

  const bareEu = AssistantMount.resolveProviderPair({
    key: "otk_v1_eu_fake_key",
    router: "https://otari.ai/v1",
    model: "alibaba/qwen3.8-flash"
  });
  assert.equal(bareEu.nextRouter, "https://eu.api.otari.ai/api/v1");
});

test("AssistantMount.classifyProviderError classifies 401/402/429/model/CORS and emits TraceBus guidance without secrets", async () => {
  const { AssistantMount } = await import("../../sites/little-oven/site.js");
  const { TraceBus } = await import("../../sites/little-oven/runtime/trace.js");

  const cases = [
    ['LLM HTTP 401: {"detail":"Invalid API key"}', "api_key", /API key issue/i],
    ["LLM HTTP 402: insufficient credits remaining", "credits", /credit limit/i],
    ["LLM HTTP 429: upstream temporarily rate-limited", "rate_limit", /Rate limit/i],
    ['LLM HTTP 404: model does not support tool_choice', "model_id", /Model ID or tool-support/i],
    ['{"error":{"code":"wrong_host","message":"otari.ai does not serve the API."}}', "provider_url", /Wrong Otari API host/i],
    ["Couldn’t connect to the AI router at example.invalid (CORS)", "provider_url", /Provider URL or CORS/i]
  ];

  for (const [msg, expectedCat, pattern] of cases) {
    const info = AssistantMount.classifyProviderError(msg, { router: "https://openrouter.ai/api/v1", model: "openrouter/free" });
    assert.equal(info.category, expectedCat);
    assert.match(info.guidance, pattern);
  }

  // Real TraceBus dispatches "event" CustomEvent rather than .on()
  const trace = new TraceBus();
  const fakeEngine = { trace, modelOverride: "bad-model", top: { llm: { baseUrl: "https://openrouter.ai/api/v1" } } };
  trace.addEventListener("event", (e) => AssistantMount.handleTraceEvent(e.detail, fakeEngine));

  const span = trace.start("model_call", { routerHost: "openrouter.ai", model: "bad-model" });
  trace.fail(span, new Error("LLM HTTP 402: Payment required"));

  const guidanceNote = trace.events.find((ev) => ev.kind === "provider_guidance");
  assert.ok(guidanceNote, "Expected provider_guidance note emitted onto TraceBus");
  assert.equal(guidanceNote.category, "credits");
  assert.match(guidanceNote.guidance, /402/);
});

test("AssistantMount.normalizeGoogleModelSettings lets user clear and type in #ns-router and #ns-model without snapping back", async () => {
  const { AssistantMount } = await import("../../sites/little-oven/site.js");

  const makeInput = (initial = "") => {
    const listeners = new Map();
    return {
      value: initial,
      dataset: {},
      textContent: "",
      addEventListener(type, fn) {
        const list = listeners.get(type) || [];
        list.push(fn);
        listeners.set(type, list);
      },
      dispatch(type) {
        for (const fn of listeners.get(type) || []) {
          fn({ target: this, type });
        }
      }
    };
  };

  const els = {
    "#ns-key": makeInput("sk-or-fake-key"),
    "#ns-router": makeInput("https://openrouter.ai/api/v1"),
    "#ns-model": makeInput("openrouter/free"),
    "#ns-profile-hint": makeInput("")
  };

  const root = {
    querySelector: (sel) => els[sel] || null
  };
  const fakeEngine = {
    byokKey: "sk-or-fake-key",
    routerOverride: "https://openrouter.ai/api/v1",
    modelOverride: "openrouter/free"
  };

  AssistantMount.normalizeGoogleModelSettings(root, fakeEngine);

  // Simulate user clearing #ns-router and typing a custom endpoint while sk-or- key is present
  els["#ns-router"].value = "";
  els["#ns-router"].dispatch("input");
  assert.equal(els["#ns-router"].value, "", "Cleared #ns-router must not snap back to engine.routerOverride");

  els["#ns-router"].value = "https://custom-gateway.example/v1";
  els["#ns-router"].dispatch("input");
  assert.equal(els["#ns-router"].value, "https://custom-gateway.example/v1");

  // Simulate user clearing #ns-model and typing a custom model ID
  els["#ns-model"].value = "";
  els["#ns-model"].dispatch("input");
  assert.equal(els["#ns-model"].value, "", "Cleared #ns-model must not snap back while typing");

  els["#ns-model"].value = "google/gemini-2.5-flash-lite";
  els["#ns-model"].dispatch("input");
  assert.equal(els["#ns-model"].value, "google/gemini-2.5-flash-lite");
  assert.equal(els["#ns-router"].value, "https://custom-gateway.example/v1");

  // Bare otari.ai still normalizes cleanly on change/blur
  els["#ns-key"].value = "otk_fake_us_key";
  els["#ns-router"].value = "https://otari.ai/api/v1";
  els["#ns-router"].dispatch("change");
  assert.equal(els["#ns-router"].value, "https://api.otari.ai/api/v1");
});

test("AssistantMount.patchRuntimeProviders fixes Otari OAuth URLs & OpenRouter model, and installLlmSafetyNet breaks repeat/post-CRUSE loops", async () => {
  const { AssistantMount } = await import("../../sites/little-oven/site.js");
  const { OtariConnect } = await import("../../sites/little-oven/runtime/otari-connect.js");
  const { OpenRouterConnect } = await import("../../sites/little-oven/runtime/openrouter-connect.js");

  const fakeOtari = { AUTHORIZE_URL: OtariConnect.AUTHORIZE_URL, TOKEN_URL: OtariConnect.TOKEN_URL };
  const fakeOpenRouter = { MODEL: OpenRouterConnect.MODEL };
  class FakeLlm {
    constructor(opts = {}) {
      this.baseUrl = opts.baseUrl || "https://openrouter.ai/api/v1";
      this.mock = Boolean(opts.mock);
      this.scripted = opts.scripted;
    }
    async chat(req) {
      return this.scripted(req);
    }
  }

  AssistantMount.patchRuntimeProviders({
    OtariConnect: fakeOtari,
    OpenRouterConnect: fakeOpenRouter,
    LlmClient: FakeLlm
  });

  assert.equal(fakeOtari.AUTHORIZE_URL, "https://api.otari.ai/api/v1/oauth/apps/authorize");
  assert.equal(fakeOtari.TOKEN_URL, "https://api.otari.ai/api/v1/oauth/apps/token");
  assert.equal(fakeOpenRouter.MODEL, "nvidia/nemotron-3.5-lightning:free");

  // 1. Exact duplicate tool call loop is terminated cleanly
  const dupLlm = new FakeLlm({
    scripted: async () => ({
      content: "",
      toolCalls: [{ id: "tc2", type: "function", function: { name: "website_get_restaurant_state", arguments: "{}" } }],
      finishReason: "tool_calls"
    })
  });
  const dupRes = await dupLlm.chat({
    messages: [
      { role: "system", content: "sys" },
      { role: "user", content: "Show menu" },
      { role: "assistant", content: null, tool_calls: [{ id: "tc1", type: "function", function: { name: "website_get_restaurant_state", arguments: "{}" } }] },
      { role: "tool", tool_call_id: "tc1", name: "website_get_restaurant_state", content: '{"ok":true,"menu_count":4}' }
    ]
  });
  assert.deepEqual(dupRes.toolCalls, []);
  assert.equal(dupRes.finishReason, "stop");
  assert.match(dupRes.content, /menu_count/);

  // 2. Post-CRUSE loop stops instead of looping more tools
  const cruseRes = await dupLlm.chat({
    messages: [
      { role: "user", content: "Compare quotes" },
      { role: "assistant", content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "render_cruse", arguments: '{"presentation":{"version":1}}' } }] },
      { role: "tool", tool_call_id: "c1", name: "render_cruse", content: '{"status":"accepted","message":"Widgets are attached to your response."}' }
    ]
  });
  assert.deepEqual(cruseRes.toolCalls, []);
  assert.match(cruseRes.content, /Select one to continue/i);

  // 3. OpenRouter :free HTTP 429 automatically falls back to alternate free upstream, while paid model does not
  const attempted = [];
  const rateLimitedFreeLlm = new FakeLlm({
    scripted: async (req) => {
      attempted.push(req.model);
      if (attempted.length === 1) {
        throw new Error("LLM HTTP 429: google/gemma-4-26b-a4b-it:free is temporarily rate-limited upstream.");
      }
      return { content: "Recovered on alternate free model", toolCalls: [], finishReason: "stop" };
    }
  });
  const recovered = await rateLimitedFreeLlm.chat({
    model: "google/gemma-4-26b-a4b-it:free",
    messages: [{ role: "user", content: "hi" }]
  });
  assert.equal(recovered.content, "Recovered on alternate free model");
  assert.equal(attempted.length, 2);
  assert.notEqual(attempted[1], "google/gemma-4-26b-a4b-it:free");

  const paidLlm = new FakeLlm({
    scripted: async () => { throw new Error("LLM HTTP 429: paid rate limit"); }
  });
  await assert.rejects(
    paidLlm.chat({ model: "google/gemini-2.5-flash-lite", messages: [{ role: "user", content: "hi" }] }),
    /HTTP 429/
  );

  // 4. Malformed render_cruse info/choice components are auto-repaired so runtime/cruse.js accepts them
  const { normalizePresentation } = await import("../../sites/little-oven/runtime/cruse.js");
  const badCruseLlm = new FakeLlm({
    scripted: async () => ({
      content: "",
      toolCalls: [{
        id: "rc1",
        type: "function",
        function: {
          name: "render_cruse",
          arguments: JSON.stringify({
            presentation: {
              version: 1,
              components: [
                { id: "bad-info", kind: "info", title: "Cart Summary", content: "2x Margherita ($24.00)" },
                { id: "no-kind", description: "Delivery cap $10.00" }
              ]
            }
          })
        }
      }],
      finishReason: "tool_calls"
    })
  });
  const repairedRes = await badCruseLlm.chat({ messages: [{ role: "user", content: "Show cart" }] });
  assert.equal(repairedRes.toolCalls.length, 1);
  const parsedArgs = JSON.parse(repairedRes.toolCalls[0].function.arguments);
  const check = normalizePresentation(parsedArgs.presentation, "cruse-test");
  assert.equal(check.issues.length, 0, `Expected 0 CRUSE issues, got: ${check.issues.join("; ")}`);
  assert.equal(check.presentation.components[0].kind, "info");
  assert.equal(check.presentation.components[0].fields.Details, "2x Margherita ($24.00)");
  assert.equal(check.presentation.components[1].fields.Details, "Delivery cap $10.00");

  // 5. OpenRouter :free timeout ("signal timed out") fails over automatically, and duplicate reworded peer calls are stripped
  const timedAttempts = [];
  const timeoutLlm = new FakeLlm({
    scripted: async (req) => {
      timedAttempts.push(req.model);
      if (timedAttempts.length === 1) {
        const err = new Error("signal timed out");
        err.name = "TimeoutError";
        throw err;
      }
      return { content: "Recovered after timeout", toolCalls: [], finishReason: "stop" };
    }
  });
  const timeoutRec = await timeoutLlm.chat({
    model: "nvidia/nemotron-3.5-lightning:free",
    messages: [{ role: "user", content: "hi" }]
  });
  assert.equal(timeoutRec.content, "Recovered after timeout");
  assert.equal(timedAttempts.length, 2);

  // User abort signal must NOT fail over
  const userController = new AbortController();
  userController.abort();
  let abortAttempts = 0;
  const userAbortLlm = new FakeLlm({
    scripted: async () => {
      abortAttempts += 1;
      throw new DOMException("The operation was aborted.", "AbortError");
    }
  });
  await assert.rejects(
    userAbortLlm.chat({ model: "nvidia/nemotron-3.5-lightning:free", signal: userController.signal, messages: [{ role: "user", content: "hi" }] }),
    /aborted/i
  );
  assert.equal(abortAttempts, 1);

  // Duplicate peer tool call with reworded args is stripped while keeping non-duplicate calls
  const peerDupLlm = new FakeLlm({
    scripted: async () => ({
      content: "",
      toolCalls: [
        { id: "k2", type: "function", function: { name: "kestrel", arguments: JSON.stringify({ request: "Reworded retry" }) } },
        { id: "c2", type: "function", function: { name: "render_cruse", arguments: JSON.stringify({ presentation: { version: 1, components: [{ id: "q", kind: "info", fields: { Price: "$7.99" } }] } }) } }
      ],
      finishReason: "tool_calls"
    })
  });
  const peerFiltered = await peerDupLlm.chat({
    messages: [
      { role: "user", content: "zone b" },
      { role: "assistant", content: null, tool_calls: [{ id: "k1", type: "function", function: { name: "kestrel", arguments: JSON.stringify({ request: "First quote" }) } }] },
      { role: "tool", tool_call_id: "k1", name: "kestrel", content: '{"quote_ref":"KES-1"}' }
    ]
  });
  assert.equal(peerFiltered.toolCalls.length, 1);
  assert.equal(peerFiltered.toolCalls[0].function.name, "render_cruse");

  // Live HTTPS courier short-circuit skips redundant echo LLM call once quote_offer is obtained
  let httpsCalls = 0;
  const courierLlm = new FakeLlm({
    baseUrl: "https://openrouter.ai/api/v1",
    scripted: async () => { httpsCalls += 1; return { content: "should not be called", toolCalls: [], finishReason: "stop" }; }
  });
  const shortRes = await courierLlm.chat({
    model: "nvidia/nemotron-3.5-lightning:free",
    messages: [
      { role: "system", content: "You calculate Kestrel Express quotes." },
      { role: "user", content: "Quote 2x Margherita" },
      { role: "assistant", content: null, tool_calls: [{ id: "q1", type: "function", function: { name: "website_get_delivery_quote", arguments: "{}" } }] },
      { role: "tool", tool_call_id: "q1", name: "website_get_delivery_quote", content: JSON.stringify({ ok: true, quote_offer: { quote_ref: "KES-999", price_minor: 799 } }) }
    ]
  });
  assert.equal(httpsCalls, 0);
  assert.deepEqual(shortRes.toolCalls, []);
  assert.match(shortRes.content, /KES-999/);

  // 6. Same-batch duplicate peer calls ([kestrel_1, kestrel_2, pelicar]) drop kestrel_2 on live https://
  const batchDupLlm = new FakeLlm({
    baseUrl: "https://openrouter.ai/api/v1",
    scripted: async () => ({
      content: "",
      toolCalls: [
        { id: "k1", type: "function", function: { name: "kestrel", arguments: JSON.stringify({ request: "Quote A" }) } },
        { id: "k2", type: "function", function: { name: "kestrel", arguments: JSON.stringify({ request: "Quote B" }) } },
        { id: "p1", type: "function", function: { name: "pelicar", arguments: JSON.stringify({ request: "Quote C" }) } }
      ],
      finishReason: "tool_calls"
    })
  });
  const batchRes = await batchDupLlm.chat({
    model: "google/gemini-2.5-flash-lite",
    messages: [{ role: "user", content: "zone b" }]
  });
  assert.deepEqual(
    batchRes.toolCalls.map((t) => t.function.name),
    ["kestrel", "pelicar"]
  );

  // 7. Empty zero-token SSE response triggers :free failover instead of returning blank
  const sseAttempts = [];
  const emptySseLlm = new FakeLlm({
    baseUrl: "https://openrouter.ai/api/v1",
    scripted: async (req) => {
      sseAttempts.push(req.model);
      if (sseAttempts.length === 1) {
        return { content: "", toolCalls: [], finishReason: null };
      }
      return { content: "Recovered from empty SSE", toolCalls: [], finishReason: "stop" };
    }
  });
  const sseRec = await emptySseLlm.chat({
    model: "nvidia/nemotron-3.5-lightning:free",
    messages: [{ role: "user", content: "hi" }]
  });
  assert.equal(sseRec.content, "Recovered from empty SSE");
  assert.equal(sseAttempts.length, 2);

  // 8. Current Google AI Studio models (gemini-helium, gemini-3.5-flash-lite, gemini-4-neon, gemini-4-carbon) & fallback free models are preserved
  for (const validGemini of ["gemini-helium", "gemini-3.5-flash-lite", "gemini-4-neon", "gemini-4-carbon"]) {
    const pair = AssistantMount.resolveProviderPair({
      key: "AIzaFakeGoogleKey",
      router: "https://generativelanguage.googleapis.com/v1beta/openai",
      model: validGemini
    });
    assert.equal(pair.nextModel, validGemini);
  }
  const gemmaFallback = AssistantMount.resolveProviderPair({
    key: "sk-or-fake-key",
    router: "https://openrouter.ai/api/v1",
    model: "google/gemma-4-31b-it:free"
  });
  assert.equal(gemmaFallback.nextModel, "google/gemma-4-31b-it:free");

  const timeoutInfo = AssistantMount.classifyProviderError("signal timed out", {
    router: "generativelanguage.googleapis.com",
    model: "gemini-helium"
  });
  assert.equal(timeoutInfo.category, "timeout");

  // 9. website_request_delivery normalizes missing client_order_id/currency/pickup/contact_mode/dropoff_zone so write window opens reliably
  const reqDelivLlm = new FakeLlm({
    scripted: async () => ({
      content: "",
      toolCalls: [{
        id: "rd1",
        type: "function",
        function: {
          name: "website_request_delivery",
          arguments: JSON.stringify({
            quote_ref: "PEL-1798268819-4101",
            expected_price_minor: "650",
            dropoff: "zone-b",
            items: [{ name: "Margherita", qty: 2 }]
          })
        }
      }],
      finishReason: "tool_calls"
    })
  });
  const rdRes = await reqDelivLlm.chat({ messages: [{ role: "user", content: "Book Pelicar" }] });
  const rdArgs = JSON.parse(rdRes.toolCalls[0].function.arguments);
  assert.match(rdArgs.client_order_id, /^[0-9a-f-]{36}$/i);
  assert.equal(rdArgs.expected_price_minor, 650);
  assert.equal(rdArgs.currency, "USD");
  assert.equal(rdArgs.pickup, "Little Oven - Downtown");
  assert.equal(rdArgs.dropoff_zone, "Zone-B");
  assert.equal(rdArgs.contact_mode, "visitor-types-in-window");
});

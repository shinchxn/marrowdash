/**
 * Phase B tests: Keyless "Courier Protocol & Crash Test" drawer:
 *   - Zero background network requests on mount/start (E2E-02 & L3 invariant)
 *   - Click-triggered live origin probe validates manifest, CORS, 2-agent topology, flat params
 *   - Adversarial dry-runs catch +$12 Lying Quote, PII/sly_data leak, and UnknownOutcome non-retry
 *   - Zero innerHTML usage inside protocol-lab or site.js drawer code
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  COMMUNITY_PEER_PRESETS,
  probeOriginCompliance,
  runLyingQuoteDryRun,
  runPiiLeakDryRun,
  runUnknownOutcomeDryRun
} from "../../sites/little-oven/domain/protocol-lab.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");

test("LAB-01: Adversarial dry-runs verify Lying Quote (+$12), PII/sly_data redaction, and UnknownOutcome non-retry", () => {
  const lying = runLyingQuoteDryRun();
  assert.equal(lying.verdict, "BLOCKED (PRICE_MISMATCH)");
  assert.equal(lying.errorCode, "PRICE_MISMATCH");
  assert.equal(lying.payload.tampered_expected_price_minor - lying.payload.legitimate_quote_minor, 1200);
  assert.equal(lying.payload.courier_tariff_enforced, true);

  const pii = runPiiLeakDryRun();
  assert.equal(pii.verdict, "BLOCKED & REDACTED (PII_NOT_ALLOWED)");
  assert.equal(pii.payload.pii_detected_in_dropoff, true);
  assert.equal(pii.payload.pii_detected_in_notes, true);
  assert.equal(pii.payload.sly_data_exported_to_peer.api_token, "<redacted>");

  const unknown = runUnknownOutcomeDryRun();
  assert.equal(unknown.verdict, "SAFE NON-RETRY (UnknownOutcome)");
  assert.equal(unknown.payload.auto_retries_executed, 0);
  assert.match(unknown.payload.client_order_id, /^[0-9a-f-]{36}$/i);
  assert.ok(unknown.payload.courier_contact.includes(`client_order_id=${unknown.payload.client_order_id}`));
  assert.ok(COMMUNITY_PEER_PRESETS.some((p) => p.origin === "https://agentic.runglab.dev"));
});

test("LAB-02: probeOriginCompliance validates 2-agent manifest, flat params, and ACAO header", async () => {
  const fakeFetch = async (url) => {
    if (url.endsWith("/agent-manifest.json")) {
      return {
        ok: true,
        status: 200,
        headers: { get: (k) => (k === "access-control-allow-origin" ? "*" : null) },
        json: async () => ({
          networks: [{ name: "kestrel", hocon: "./kestrel.network.json" }],
          llm_router: { base_url: "https://api.otari.ai/api/v1" }
        })
      };
    }
    if (url.endsWith("/kestrel.network.json")) {
      return {
        ok: true,
        status: 200,
        headers: { get: (k) => (k === "access-control-allow-origin" ? "*" : null) },
        json: async () => ({
          tools: [
            { name: "kestrel_dispatch", instructions: "dispatch", function: { parameters: { type: "object", properties: { request: { type: "string" } }, required: ["request"] } } },
            { name: "tariff_calculator", instructions: "calc", function: { parameters: { type: "object", properties: { request: { type: "string" } }, required: ["request"] } } }
          ]
        })
      };
    }
    return { ok: true, status: 200, headers: { get: () => "*" }, json: async () => ({}) };
  };

  const res = await probeOriginCompliance({ label: "Kestrel", baseUrl: "https://kestrel-express.pages.dev", fetchImpl: fakeFetch });
  assert.equal(res.ok, true);
  assert.equal(res.internalAgents, 2);
  assert.equal(res.flatParametersValid, true);
  assert.equal(res.acao, "*");
  assert.equal(res.codedTools, "none");
});

test("LAB-03: Zero background fetch on mountProtocolLab() + strictly click-triggered interactions + zero innerHTML", async () => {
  class StubEl {
    constructor(tag, id = null) {
      this.tag = tag;
      this.id = id;
      this.children = [];
      this.attrs = {};
      this.handlers = {};
      this.classList = { toggle: () => { }, remove: () => { } };
      this.textContent = "";
      this.value = "";
      this.checked = false;
      this.hidden = false;
    }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(...nodes) { this.children = nodes; }
    setAttribute(k, v) { this.attrs[k] = v; }
    addEventListener(name, fn) { this.handlers[name] = fn; }
    set innerHTML(_v) { throw new Error("Forbidden innerHTML usage!"); }
  }

  const domMap = new Map([
    ["#protocol-crash-lab", new StubEl("details", "protocol-crash-lab")],
    ["#lab-tab-probe", new StubEl("button", "lab-tab-probe")],
    ["#lab-tab-crash", new StubEl("button", "lab-tab-crash")],
    ["#lab-panel-probe", new StubEl("div", "lab-panel-probe")],
    ["#lab-panel-crash", new StubEl("div", "lab-panel-crash")],
    ["#lab-probe-results", new StubEl("div", "lab-probe-results")],
    ["#lab-crash-results", new StubEl("div", "lab-crash-results")],
    ["#lab-include-community", new StubEl("input", "lab-include-community")],
    ["#lab-community-select", new StubEl("select", "lab-community-select")],
    ["#lab-run-probe", new StubEl("button", "lab-run-probe")],
    ["#lab-crash-lying", new StubEl("button", "lab-crash-lying")],
    ["#lab-crash-pii", new StubEl("button", "lab-crash-pii")],
    ["#lab-crash-unknown", new StubEl("button", "lab-crash-unknown")]
  ]);

  let fetchCount = 0;
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    fetchCount++;
    return {
      ok: true,
      status: 200,
      headers: { get: () => "*" },
      json: async () => url.endsWith("agent-manifest.json")
        ? { networks: [{ name: "net", hocon: "./net.json" }] }
        : { tools: [{ instructions: "a" }, { instructions: "b" }] }
    };
  };
  globalThis.document = {
    URL: "https://little-oven.pages.dev/index.html",
    createElement: (tag) => new StubEl(tag),
    createTextNode: (txt) => ({ textContent: String(txt) }),
    querySelector: (sel) => domMap.get(sel) || null,
    querySelectorAll: () => []
  };

  try {
    const { AssistantMount } = await import("../../sites/little-oven/site.js");
    AssistantMount.mountProtocolLab(globalThis.document);

    // CRITICAL INVARIANT: zero network requests fired on mount!
    assert.equal(fetchCount, 0, "Protocol lab must trigger 0 background network requests on page load");

    // Tab switch and dry-run click still trigger 0 network fetches
    domMap.get("#lab-tab-crash").handlers.click();
    assert.equal(domMap.get("#lab-panel-probe").hidden, true);
    assert.equal(domMap.get("#lab-panel-crash").hidden, false);

    domMap.get("#lab-crash-lying").handlers.click();
    assert.equal(fetchCount, 0, "In-memory adversarial dry-run must execute 0 network fetches");
    assert.equal(domMap.get("#lab-crash-results").children.length, 1);

    // Click on live origin probe triggers fetch ONLY after click
    await domMap.get("#lab-run-probe").handlers.click();
    assert.ok(fetchCount >= 9, `Expected live probe clicks to fetch all 3 origins (got ${fetchCount})`);

    // Verify source contains zero innerHTML assignments across site.js and protocol-lab.js
    const siteSrc = await readFile(path.join(ROOT, "sites/little-oven/site.js"), "utf8");
    const labSrc = await readFile(path.join(ROOT, "sites/little-oven/domain/protocol-lab.js"), "utf8");
    assert.equal(/\.innerHTML\s*=/.test(siteSrc), false, "site.js must never assign innerHTML");
    assert.equal(/\.innerHTML\s*=/.test(labSrc), false, "protocol-lab.js must never assign innerHTML");
  } finally {
    globalThis.fetch = origFetch;
  }
});


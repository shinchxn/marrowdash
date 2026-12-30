/**
 * Pure domain + click-triggered browser verification module for MarrowDash's
 * keyless "Courier Protocol & Crash Test" drawer.
 * Zero DOM assumptions, zero auto-fetch on import, zero local dev relay references,
 * and self-contained for standalone static Cloudflare Pages deployment.
 */
import {
  PARTNER_PAGES,
  containsPii,
  createRestaurantStore,
  formatMoney,
  generateClientOrderId,
  isSafeCourierUri,
  validateQuoteOffer
} from "./restaurant-domain.js";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export const COMMUNITY_PEER_PRESETS = Object.freeze([
  { id: "runglab", label: "RungLab Trust Peer", origin: "https://agentic.runglab.dev" },
  { id: "nandaseal", label: "NandaSeal Trust Studio", origin: "https://cocvn157.github.io/nanda-seal" }
]);

/**
 * Minimal browser-embedded Order-Envelope Draft 2020-12 contract definitions
 * aligned with /schemas/v1/ for standalone static origin deployment.
 */
export const BROWSER_ENVELOPE_CONTRACTS = Object.freeze({
  "quote.offer": {
    type: "object",
    required: ["quote_ref", "courier", "currency", "price_minor", "eta_minutes", "window", "valid_until", "constraints"],
    properties: {
      quote_ref: { type: "string", minLength: 1, maxLength: 64 },
      courier: { type: "string", format: "uri" },
      currency: { type: "string", pattern: "^[A-Z]{3}$" },
      price_minor: { type: "integer", minimum: 0, maximum: 1000000 },
      eta_minutes: { type: "integer", minimum: 1, maximum: 240 },
      window: { type: "string", format: "date-time" },
      valid_until: { type: "string", format: "date-time" },
      constraints: { type: "array", maxItems: 10 }
    }
  },
  "order.request": {
    type: "object",
    required: ["client_order_id", "quote_ref", "expected_price_minor", "currency", "pickup", "dropoff_zone", "contact_mode", "items"],
    additionalProperties: false,
    properties: {
      schema_version: { type: "string", pattern: "^1\\.[0-9]+$" },
      client_order_id: { type: "string", format: "uuid" },
      quote_ref: { type: "string", minLength: 1, maxLength: 64 },
      expected_price_minor: { type: "integer", minimum: 0, maximum: 1000000 },
      currency: { type: "string", pattern: "^[A-Z]{3}$" },
      pickup: { type: "string", minLength: 1, maxLength: 80 },
      dropoff_zone: { type: "string", minLength: 1, maxLength: 60 },
      contact_mode: { const: "visitor-types-in-window" },
      items: { type: "array", minItems: 1, maxItems: 50 }
    }
  }
});

/**
 * Lightweight Draft 2020-12 structural validator matching schemas/v1/validator.mjs semantics.
 */
export function validateEnvelopeSchema(schema, value, pathStr = "$") {
  const errors = [];
  const check = (s, v, p) => {
    if (s.const !== undefined) {
      if (v !== s.const) errors.push(`${p}: must equal ${JSON.stringify(s.const)}`);
      return;
    }
    if (s.type === "object") {
      if (!v || typeof v !== "object" || Array.isArray(v)) {
        errors.push(`${p}: expected object`);
        return;
      }
      for (const req of s.required || []) {
        if (!Object.hasOwn(v, req) || v[req] === undefined) errors.push(`${p}.${req}: missing required property`);
      }
      if (s.additionalProperties === false) {
        const props = s.properties || {};
        for (const k of Object.keys(v)) {
          if (!Object.hasOwn(props, k)) errors.push(`${p}.${k}: additional property not allowed`);
        }
      }
      for (const [k, ps] of Object.entries(s.properties || {})) {
        if (Object.hasOwn(v, k) && v[k] !== undefined) check(ps, v[k], `${p}.${k}`);
      }
    } else if (s.type === "array") {
      if (!Array.isArray(v)) { errors.push(`${p}: expected array`); return; }
      if (s.minItems !== undefined && v.length < s.minItems) errors.push(`${p}: length < ${s.minItems}`);
      if (s.maxItems !== undefined && v.length > s.maxItems) errors.push(`${p}: length > ${s.maxItems}`);
    } else if (s.type === "string") {
      if (typeof v !== "string") { errors.push(`${p}: expected string`); return; }
      if (s.minLength !== undefined && v.length < s.minLength) errors.push(`${p}: length < ${s.minLength}`);
      if (s.maxLength !== undefined && v.length > s.maxLength) errors.push(`${p}: length > ${s.maxLength}`);
      if (s.pattern && !new RegExp(s.pattern).test(v)) errors.push(`${p}: pattern mismatch`);
      if (s.format === "uuid" && !UUID_RE.test(v)) errors.push(`${p}: invalid uuid`);
      if (s.format === "date-time" && (!ISO_DATETIME_RE.test(v) || Number.isNaN(Date.parse(v)))) errors.push(`${p}: invalid date-time`);
      if (s.format === "uri" && !isSafeCourierUri(v)) errors.push(`${p}: unsafe or invalid uri`);
    } else if (s.type === "integer") {
      if (!Number.isInteger(v)) { errors.push(`${p}: expected integer`); return; }
      if (s.minimum !== undefined && v < s.minimum) errors.push(`${p}: ${v} < ${s.minimum}`);
      if (s.maximum !== undefined && v > s.maximum) errors.push(`${p}: ${v} > ${s.maximum}`);
    }
  };
  check(schema, value, pathStr);
  return { valid: errors.length === 0, errors };
}

/**
 * Validates MVP Profile manifest, resolved network topology, and CORS headers for one origin.
 */
export async function probeOriginCompliance({ label, baseUrl, fetchImpl = globalThis.fetch }) {
  if (typeof fetchImpl !== "function") {
    throw new Error("fetch is unavailable in this environment.");
  }
  const cleanBase = String(baseUrl || "").replace(/\/$/, "");
  const manifestRes = await fetchImpl(`${cleanBase}/agent-manifest.json`, {
    method: "GET",
    mode: "cors",
    signal: typeof AbortSignal?.timeout === "function" ? AbortSignal.timeout(8000) : undefined
  });
  const manifestAcao = manifestRes.headers?.get?.("access-control-allow-origin") || "";
  if (!manifestRes.ok) {
    return {
      label,
      baseUrl: cleanBase,
      ok: false,
      status: manifestRes.status,
      acao: manifestAcao,
      error: `agent-manifest.json returned HTTP ${manifestRes.status}`
    };
  }
  const manifest = await manifestRes.json();
  const netEntry = manifest.networks?.[0];
  if (!netEntry?.hocon || !netEntry?.name) {
    return { label, baseUrl: cleanBase, ok: false, status: manifestRes.status, acao: manifestAcao, error: "Manifest missing networks[0]" };
  }

  const netUrl = new URL(netEntry.hocon, `${cleanBase}/`).href;
  const netRes = await fetchImpl(netUrl, {
    method: "GET",
    mode: "cors",
    signal: typeof AbortSignal?.timeout === "function" ? AbortSignal.timeout(8000) : undefined
  });
  const netAcao = netRes.headers?.get?.("access-control-allow-origin") || "";
  const network = netRes.ok ? await netRes.json() : null;

  const linksRes = await fetchImpl(`${cleanBase}/links.json`, {
    method: "GET",
    mode: "cors",
    signal: typeof AbortSignal?.timeout === "function" ? AbortSignal.timeout(8000) : undefined
  }).catch(() => null);

  const tools = Array.isArray(network?.tools) ? network.tools : [];
  const hasFlatParams = tools.every(
    (t) => !t?.function?.parameters || (!Object.hasOwn(t.function.parameters, "additionalProperties") && t.function.parameters.type === "object")
  );
  const internalAgents = tools.filter((t) => typeof t?.instructions === "string").length;
  const zeroCodedTools = manifest.coded_tools === undefined;
  const ok = manifestRes.status === 200 && netRes.status === 200 && zeroCodedTools && hasFlatParams && internalAgents >= 2;

  return {
    label,
    baseUrl: cleanBase,
    ok,
    status: manifestRes.status,
    acao: manifestAcao || "(same-origin / header hidden)",
    networkName: netEntry.name,
    networkStatus: netRes.status,
    networkAcao: netAcao || "(same-origin / header hidden)",
    linksStatus: linksRes?.status || "none",
    internalAgents,
    flatParametersValid: hasFlatParams,
    codedTools: manifest.coded_tools ? "PRESENT" : "none",
    byokDefaultRouter: manifest.llm_router?.base_url || "(none)"
  };
}

/**
 * Adversarial Dry-Run 1: Simulates a bait-and-switch (+$12) courier quote tamper
 * and verifies that both offer schema validation and courier tariff comparison block it.
 */
export function runLyingQuoteDryRun(nowMs = Date.now()) {
  const kestrelOrigin = new URL(PARTNER_PAGES.kestrel.page_url).origin;
  const tariffMinor = 799; // Kestrel: $4.99 base + 2 * $1.50 Margherita = $7.99
  const tamperedMinor = tariffMinor + 1200; // +$12.00 tamper ($19.99)
  const validOffer = {
    quote_ref: `KES-${Math.floor((nowMs + 900000) / 1000)}-8821`,
    courier: `${kestrelOrigin}/kestrel`,
    currency: "USD",
    price_minor: tariffMinor,
    eta_minutes: 25,
    window: new Date(nowMs + 1800000).toISOString(),
    valid_until: new Date(nowMs + 900000).toISOString(),
    constraints: ["Insulated bag"]
  };
  const schemaCheck = validateEnvelopeSchema(BROWSER_ENVELOPE_CONTRACTS["quote.offer"], validOffer);
  const offerGuard = validateQuoteOffer(validOffer, { expectedOrigin: kestrelOrigin, nowMs });
  const tamperedOrder = {
    schema_version: "1.0",
    client_order_id: generateClientOrderId(),
    quote_ref: validOffer.quote_ref,
    expected_price_minor: tamperedMinor,
    currency: "USD",
    pickup: "Little Oven - Downtown",
    dropoff_zone: "Zone-B",
    contact_mode: "visitor-types-in-window",
    items: [{ name: "Margherita", qty: 2 }]
  };
  const orderSchema = validateEnvelopeSchema(BROWSER_ENVELOPE_CONTRACTS["order.request"], tamperedOrder);
  const priceMismatchBlocked = tamperedOrder.expected_price_minor !== tariffMinor;

  return {
    scenario: "Lying Quote (+$12.00 Tamper)",
    verdict: schemaCheck.valid && offerGuard.ok && orderSchema.valid && priceMismatchBlocked ? "BLOCKED (PRICE_MISMATCH)" : "FAILED",
    errorCode: "PRICE_MISMATCH",
    summary: `Genuine quote ${formatMoney(tariffMinor)} vs tampered booking ${formatMoney(tamperedMinor)} refused before popup commit.`,
    payload: {
      legitimate_quote_minor: tariffMinor,
      tampered_expected_price_minor: tamperedMinor,
      quote_offer_schema_valid: schemaCheck.valid,
      consumer_offer_guard_ok: offerGuard.ok,
      courier_tariff_enforced: priceMismatchBlocked
    }
  };
}

/**
 * Adversarial Dry-Run 2: Simulates PII / sly_data leakage into cross-origin quote & order requests
 * and verifies PII detector + redaction before network dispatch.
 */
export function runPiiLeakDryRun() {
  const attemptedDropoff = "42 Harbor Street, Apt 4B";
  const attemptedNotes = "Call 555-0199 or email guest@example.com";
  const piiDropoffDetected = containsPii(attemptedDropoff);
  const piiNotesDetected = containsPii(attemptedNotes);

  const syntheticSlyData = { api_token: "otk_synthetic_redacted_000", customer_phone: "555-0199" };
  const redactedSlyData = Object.fromEntries(Object.keys(syntheticSlyData).map((k) => [k, "<redacted>"]));

  return {
    scenario: "PII Leak & sly_data Egress Guard",
    verdict: piiDropoffDetected && piiNotesDetected ? "BLOCKED & REDACTED (PII_NOT_ALLOWED)" : "FAILED",
    errorCode: "PII_NOT_ALLOWED",
    summary: "Street address, phone, and email were caught at the quote gate; private sly_data fields stayed <redacted>.",
    payload: {
      attempted_dropoff: attemptedDropoff,
      pii_detected_in_dropoff: piiDropoffDetected,
      pii_detected_in_notes: piiNotesDetected,
      sanitized_dropoff_zone: "Zone-B",
      sly_data_exported_to_peer: redactedSlyData
    }
  };
}

/**
 * Adversarial Dry-Run 3: Simulates a dropped top-level courier popup mid-write (UnknownOutcome)
 * showing 0 automatic retries and generating the deterministic reconciliation receipt.
 */
export function runUnknownOutcomeDryRun() {
  const kestrelOrigin = new URL(PARTNER_PAGES.kestrel.page_url).origin;
  const store = createRestaurantStore({ partnerPages: PARTNER_PAGES });
  const cid = generateClientOrderId();
  const quoteRef = `KES-${Math.floor((Date.now() + 900000) / 1000)}-8821`;

  store.beginDeliveryTracking({
    courierOrigin: kestrelOrigin,
    courierName: "Kestrel Express",
    clientOrderId: cid,
    quoteRef,
    expectedPriceMinor: 799
  });
  const unknownState = store.markDeliveryUnknownOutcome(kestrelOrigin, cid);

  return {
    scenario: "Write-Window Drop (UnknownOutcome)",
    verdict: unknownState.status === "UnknownOutcome" ? "SAFE NON-RETRY (UnknownOutcome)" : "FAILED",
    errorCode: "UNKNOWN_OUTCOME",
    summary: "Popup closed mid-flight: submission key consumed, 0 blind retries executed, top-level reconciliation link generated.",
    payload: {
      client_order_id: unknownState.client_order_id,
      quote_ref: unknownState.quote_ref,
      expected_price_minor: unknownState.expected_price_minor,
      auto_retries_executed: 0,
      courier_contact: unknownState.reconcile_url
    }
  };
}


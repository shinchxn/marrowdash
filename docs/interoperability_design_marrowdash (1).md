# Interoperability Layer Design: MarrowDash (Open Agentic Web Reference)

**File Path:** `architecture/INTEROPERABILITY_DESIGN.md`  
**Conformance Target:** Open Agentic Web MVP Profile 0.2 (repository tag `0.1.0`, commit `e4a8727`, 6 Nov 2026), maintained 0.3-compatible  
**Reference Implementation:** `github.com/cognizant-ai-labs/agentic-web` (verified at HEAD `d67755e`; runtime `nsdeploy` commit `53a787c`, Apache-2.0)  
**Companion Documents:** `architecture/DATA_AND_CONTRACT_DESIGN.md`, `architecture/SYSTEM_ARCHITECTURE(updated).md`, `architecture/AGENT_ARCHITECTURE.md`, `architecture/FAILURE_AND_RECOVERY.md`  
**Status:** Design & Review Specification (No APIs implemented in this document)

---

## 1. Interoperability Architecture & Normative Boundaries

The Open Agentic Web MVP Profile 0.2 establishes a browser-first interoperability model: **everything that interoperates is a static HTTPS file served with CORS headers, and all cross-site execution runs locally inside the visitor's browser tab** (MVP Profile §§1, 3.2). There is no remote agent execution, no mandatory server-side orchestrator, and no centralized discovery registry in MVP Profile 0.2.

Throughout this specification, every design element is explicitly classified into one of two categories:
* **`[CONFIRMED PROTOCOL REQUIREMENT]`** — Normatively mandated by MVP Profile 0.2 (`e4a8727`) and verified in `skills/agentify-website/runtime/engine.js` and `tests/linking/`.
* **`[OPTIONAL DESIGN CHOICE]`** — MarrowDash application conventions, canonical Order-Envelope contracts, or hardening choices that ride on top of confirmed mechanisms without altering the wire protocol.

---

## 2. Evidence-Based Evaluation of MCP, A2A, WebMCP & NANDA Index

Neither **MCP** nor **A2A** is mandatory for cross-site agent interoperability in MVP Profile 0.2. Their exact relevance, verified directly from the specification and executed repository code, is summarized below:

| Standard / Ecosystem | Specification Status (MVP 0.2) | Actual Reference Runtime Evidence (`d67755e`) | MarrowDash Decision |
| :--- | :--- | :--- | :--- |
| **Open Agentic Web MVP Profile** | **Mandatory** (`0.2` pinned at `e4a8727`; `0.3` editorial-only diff). | Fully implemented in `runtime/` (`engine.js`, `runner.js`, `action-transport.js`); 105 passing Node tests (`0` failures). | **Adopt (Mandatory Core):** All three origins conform strictly to MVP Profile 0.2. |
| **Model Context Protocol (MCP)** (`2025-11-25` stable; `2026-07-28` RC) | **Baseline tool interface** (Spec §3.1), but **NOT mandatory** for static website interop. | `mcp.js` and `engine.js` `resolveMcp` exist with consent gating, **but zero shipped examples expose a live MCP facade** (`examples/pizza_restaurant_agentified/agent-mcp.json` explicitly marks its public facade unavailable because static hosting has no server). | **`[OPTIONAL DESIGN CHOICE]`:** Rely on native `website_*` actions and cross-origin bridge iframes/windows for MVP. Keep a read-only MCP menu facade strictly as a post-MVP stretch goal. |
| **Agent-to-Agent (A2A) Protocol** (`1.0` Linux Foundation) | **Optional discovery/extension** (Spec §§3.3, 7); **NOT mandatory**. | Spec §3.3 explicitly states: *"this version's nsDeploy loader does not consume that card"* (`/.well-known/agent-card.json`). No A2A JSON-RPC task transport exists in `runtime/`. | **`[OPTIONAL DESIGN CHOICE]`:** Do **not** build A2A task transport. Gate static `/.well-known/agent-card.json` behind a build flag until Discussion #54 clarifies whether extra metadata files pass Stage One validation. |
| **WebMCP** (`navigator.modelContext`, Chrome 146 preview) | **Future work** (Spec §7); W3C WebML CG draft, not a standard. | Not implemented or consumed by `runtime/`. | **Monitor Only:** Zero MVP dependency. |
| **NANDA Index** (`nandaindex.org`) | **Optional registry** (Spec §7, `README.md`). | Not required by `resolveRemote`; peer resolution works purely via direct URLs. | **`[OPTIONAL DESIGN CHOICE]`:** Register our three static origins optionally for ecosystem discoverability. |

---

## 3. Agent Discovery & Manifest Resolution

### 3.1 Decentralized URL-Based Discovery (`[CONFIRMED PROTOCOL REQUIREMENT]`)
A peer agent network is addressed by a canonical URL combining the folder hosting its `agent-manifest.json` and the exact network name:
```text
https://<peer-origin>/<optional-path>/<network_name>
Example: https://kestrel-express.pages.dev/kestrel_delivery
```

### 3.2 Deterministic Resolution Pipeline (`engine.js` `resolveRemote`)
When `little_oven_host` invokes a peer URL listed in its `tools` array, the browser runtime executes a fail-closed resolution sequence:

1. **Origin & Scheme Pre-Check:** `_assertAllowedPeer` verifies `http(s)` scheme and checks the destination origin against `peer_policy` and `allowed_peers` (`L7`, `L10`).
2. **Interactive Consent Gate:** `requestConsent` displays a consent card naming the partner label (from `links.json`), destination host, and request snippet. Declining aborts with **0 HTTP requests** (`L3`).
3. **Manifest Fetch (CORS GET):** Fetches `<folder>/agent-manifest.json` over HTTPS with CORS and zero private credentials (`no Authorization header`, `no cookies` — `L1`, `C1`).
4. **Exact-Name Matching:** Locates the entry whose `name` matches `<network_name>` exactly. Missing or mismatched names fail closed.
5. **Network & Links Fetch (CORS GET):** Fetches the resolved `*.network.json` (pointed to by `hocon`) and optional `links.json` from the same origin.
6. **Validation Gate (`_compile()`):** Parses and validates the network definition before any LLM call occurs. Invalid networks return `"Error from tool"` and make zero model calls (`L9`).

### 3.3 Informational Discovery Files (`[OPTIONAL DESIGN CHOICE]`)
* **`.well-known/nsdeploy.json` / `.well-known/nsdeploy-agent.json`:** Written by `build_network.mjs`; Spec §3.3 classifies them as **informational, non-execution metadata**.
* **`/.well-known/agent-card.json` (A2A 1.0):** Informational only, ignored by the reference loader, and gated behind a build flag pending Discussion #54.

---

## 4. Network & Capability Descriptions

### 4.1 Resolved Data-Only Network JSON (`[CONFIRMED PROTOCOL REQUIREMENT]`)
* Agent networks are authored in Neuro SAN HOCON and compiled via `build_network.mjs` into fully resolved, data-only `*.network.json` files (MVP Profile §2.1–2.2).
* Published JSON files **must** resolve all includes/substitutions and **must not** depend on local file paths, environment variables, or embedded secrets.
* Agent tool `parameters` inside HOCON/JSON strictly use Neuro SAN's flat `type: "object"` + `properties` + `required` subset (see `architecture/DATA_AND_CONTRACT_DESIGN.md` §1).

### 4.2 Model Hints vs. Caller Precedence (`[CONFIRMED PROTOCOL REQUIREMENT]`)
* Any `llm_config` inside a peer's `.network.json` is strictly a **hint**.
* When `little-oven` loads a courier peer network, **the caller's active LLM router, model, step limit (`12` default), and visitor API key always take precedence** (`L2`, `C2`, `L10`).

### 4.3 Canonical Contract Agreement Across Independent Websites (`[OPTIONAL DESIGN CHOICE]`)
Without a central broker or schema registry server, independent websites agree on the same canonical contracts through three mechanisms:
1. **Shared Published Language (`/schemas/v1/`):** `little-oven`, `kestrel-express`, `pelicar-deliveries`, and any third-party courier implement the exact same four bridge actions (`get_delivery_quote`, `request_delivery`, `get_delivery_status`, `cancel_delivery`) and five Order-Envelope JSON Schemas defined in `architecture/DATA_AND_CONTRACT_DESIGN.md`.
2. **Heterogeneous Internal Independence:** Courier A (`kestrel-express`, single agent) and Courier B (`pelicar-deliveries`, specialist multi-agent) keep completely independent internal agent graphs, prompts, and tariffs while emitting identical `quote.offer`, `order.receipt`, and `order.status` contracts.
3. **Consumer-Driven Contract Verification:** Both providers are verified in CI against the exact same golden contract fixture suite (`CT-01` through `CT-10`) before deployment.

---

## 5. Cross-Origin Communication Planes & Interaction Sequences

MarrowDash uses **three browser-native communication planes** with zero custom RPC protocols and zero server-side orchestration:

| Plane | Transport & Direction | Confirmed vs. Optional | Security & Contract Boundary |
| :--- | :--- | :--- | :--- |
| **Plane 1: Control & Discovery** | Caller Tab → Peer Origin via **HTTPS CORS GET** (`agent-manifest.json`, `*.network.json`, `links.json`). | `[CONFIRMED PROTOCOL REQUIREMENT]` (Spec §§3.2, 3.4) | Consent-gated; fail-closed `allowed_peers`; zero cookies or `Authorization` headers; cross-origin redirects trigger fresh consent. |
| **Plane 2: Shared Bridge Reads** | Local Peer Agent → Peer Origin via **Origin-Isolated Bridge Iframe** (`sandbox="allow-scripts allow-same-origin"`, `postMessage`). | `[CONFIRMED PROTOCOL REQUIREMENT]` (`L11`, `C9`) | `effect: "read"`; explicit `callerOrigins` allowlist; validated against `quote.request` / `quote.offer` / `order.status`; zero PII. |
| **Plane 3: Shared Bridge Writes** | Visitor + Caller Runtime → Peer Origin via **Courier-Owned Top-Level Write Window** (`window.open` + `postMessage`, `3-min` limit). | `[CONFIRMED PROTOCOL REQUIREMENT]` (`C10`, `C11`) | Runtime-owned confirmation (`rememberActionPresentation` / `submitActions`); validated against `order.request` / `order.receipt`; visitor types PII directly inside courier window. |

### 5.1 End-to-End Cross-Origin Interoperability Sequence (Two-Turn `L6`-Safe Flow)

```mermaid
sequenceDiagram
  autonumber
  actor VIS as Visitor
  participant LO as little-oven Runtime (Origin 1 — Consumer)
  participant CC as Runtime Consent Card
  participant KA as kestrel-express (Origin 2 — Provider A)
  participant PB as pelicar-deliveries (Origin 3 — Provider B)
  participant LLM as LLM Router (Hosted Otari / OpenRouter)

  Note over VIS,LLM: TURN 1 — Discovery, Consent & Bridge Reads (Max 1 call/partner/msg: L6)
  VIS->>LO: "Order 2 Margheritas and get delivery quotes for Zone-B at 18:00"
  LO->>CC: Display kestrel-express host + label + <120-char request
  VIS->>CC: Click Allow
  LO->>KA: CORS GET agent-manifest.json, kestrel.network.json, links.json (0 auth headers)
  LO->>LO: _compile() validates kestrel.network.json (fail-closed)
  LO->>KA: Bridge Iframe Read: get_delivery_quote (quote.request v1)
  KA-->>LO: quote.offer v1 (KES-Q-1, USD 799, 25 min, valid_until)
  LO->>LLM: Execute kestrel_dispatch locally (caller's model + visitor key ONLY)

  LO->>CC: Display pelicar-deliveries host + label + <120-char request
  alt Visitor Declines Courier B
    VIS->>CC: Click Decline
    CC-->>LO: Abort (0 HTTP requests sent to Origin 3 — L3)
  else Visitor Allows Courier B
    VIS->>CC: Click Allow
    LO->>PB: CORS GET agent-manifest.json, pelicar.network.json, links.json
    LO->>PB: Bridge Iframe Read: get_delivery_quote (quote.request v1)
    PB-->>LO: quote.offer v1 (PEL-Q-9, USD 650, 35 min, valid_until)
    LO->>LLM: Execute pelicar_dispatch + specialists locally (caller's key ONLY)
  end

  LO-->>VIS: Render CRUSE side-by-side quote card (verbatim prices only)

  Note over VIS,LLM: TURN 2 — PII-Safe Cross-Origin Write & Spec §3.1 Reconciliation
  VIS->>LO: Approves Kestrel Express in CRUSE card
  LO->>KA: Open Top-Level Write Window: request_delivery(order.request v1: client_order_id, quote_ref, expected_price_minor)
  VIS->>KA: Verifies $7.99, types street address & phone directly, clicks Confirm
  alt Receipt Returned Within 3 Minutes
    KA-->>LO: postMessage order.receipt v1 (order_ref, client_order_id, status, courier_contact; 0 PII)
    LO-->>VIS: Displays order_ref + read-only status check option
  else Window Closed / 3-Min Timeout
    KA--xLO: UnknownOutcome (submission key stays consumed; 0 auto-retries)
    LO-->>VIS: Honest UnknownOutcome + top-level link courier_contact?client_order_id=...
  end
```

---

## 6. Peer Identity, Origin Validation & Untrusted Payload Containment

| Mechanism | Status | Enforcement Detail |
| :--- | :--- | :--- |
| **Origin-Bound HTTPS Identity** | `[CONFIRMED PROTOCOL REQUIREMENT]` | Production sites must use HTTPS (Spec §3.4); peer identity is bound to DNS + TLS origin (`https://kestrel-express.pages.dev`). |
| **Closed-by-Default `peer_policy`** | `[CONFIRMED PROTOCOL REQUIREMENT]` | Every origin outside `allowed_peers` is refused per hop by `_assertAllowedPeer` (`L7`, `L10`). Non-`http(s)` schemes are always refused. |
| **Exact Network Name & Redirect Re-Consent** | `[CONFIRMED PROTOCOL REQUIREMENT]` | `resolveRemote` requires exact manifest `name` match; HTTP redirects to a new origin require fresh policy check and consent (`linking.md`). |
| **Loop Prevention (`L5`) & Cycle Check** | `[CONFIRMED PROTOCOL REQUIREMENT]` | Partners cannot call back to the caller (`L5`); `RemoteRegistry.checkCycle` blocks circular multi-hop graphs up to depth `5`. |
| **Malicious / Invalid Payload Boundary** | `[OPTIONAL DESIGN CHOICE]` | Every bridge response is validated against `/schemas/v1/` before LLM consumption: negative prices, `javascript:` URIs, origin mismatches on `courier_contact`, extra PII fields on `order.receipt`, and oversized payloads are dropped visibly with `INVALID_SCHEMA`. Prompt-injection text cannot bypass runtime `submitActions` or site confirmation dialogs. |
| **Cryptographic Manifest Signing (e.g., NandaSeal)** | `[OPTIONAL DESIGN CHOICE]` *(Deferred)* | Not consumed by the reference `nsDeploy` runtime; deferred from MVP. |

---

## 7. Permission, Consent & Privacy Boundaries

* **Consent Before Contact (`[CONFIRMED]`):** Interactive approval precedes every third-party manifest fetch, MCP discovery, and MCP tool call (Spec §5). Declining sends `0` HTTP traffic (`L3`, `C3`). "Always allow" is session-scoped in memory and cleared on reload.
* **Consent Card `140`-Char Visibility (`[OPTIONAL DESIGN CHOICE]`):** Because the runtime previews the first `140` characters, `little_oven_host` sends compact `< 120`-character peer inquiries so 100% of the request is visible before approval.
* **Credential Isolation (`[CONFIRMED]`):** Visitor API keys remain in origin-scoped browser storage (`byok.js`) and attach **only** to LLM router requests (`api.otari.ai` or OpenRouter)—never to peer origins, URLs, prompts, or traces (`L1`, `C1`, `C3`). Loopback dev uses three distinct hostnames (`127.0.0.1`–`127.0.0.3`) to avoid `C7` loopback cookie sharing.
* **PII & `sly_data` Isolation (`[CONFIRMED]` + `[OPTIONAL]`):** `sly_data` is deny-by-default across origins and redacted via `redactSlyData`. Visitor PII never enters `quote.request`, `order.request`, `order.receipt`, or model requests (`C10`, `C11`).
* **Caller-Page Write Deviation Mitigation (`SKILL.md`):** Local irreversible `website_checkout_demo_order` enforces `cart_version` matching and a site-owned focus-guarded confirmation dialog.

---

## 8. Error Semantics, Versioning & Backward Compatibility Across Origins

### 8.1 Error & Outcome Semantics (`[CONFIRMED]` + `[OPTIONAL]`)
* **Fail-Closed & No Silent Failures (`[CONFIRMED]`):** Validation errors, policy refusals (`L7`/`L10`), over-budget skips (`L6`), and schema rejections surface explicitly in chat and `trace.js`.
* **Accurate Outcome Reporting (`[CONFIRMED]` — Spec §3.1):** Interrupted writes enter `UnknownOutcome`, never report success, and never auto-retry (`submitActions` keeps the submission key consumed).
* **Standardized Error Envelope (`[OPTIONAL]`):** All local and bridge actions return `{ ok: false, error, message, retryable, details? }` (see `architecture/DATA_AND_CONTRACT_DESIGN.md` §5).
* **Top-Level Reconciliation (`[OPTIONAL]`):** Because modern browsers partition cross-origin iframe storage from top-level popup storage, `UnknownOutcome` directs the visitor to `courier_contact?client_order_id=...` in a top-level tab.

### 8.2 Cross-Origin Versioning & Backward Compatibility
* **Pinned Protocol Baseline:** Open Agentic Web MVP Profile **0.2** (`e4a8727`, tag `0.1.0`), 0.3-compatible (editorial-only diff at HEAD `d67755e`). Deployed `runtime/` copies remain **100% byte-identical** (`L8` green); the turn-level `AbortController` timeout/cancel patch lives in `/patches/` as an upstream PR.
* **Independent Origin Evolution (v1.x):** Because independent courier sites deploy on independent schedules, `little-oven` implements the **Tolerant Reader** pattern on read responses (`quote.offer`, `order.status`), allowing Courier B to upgrade from `v1.0` to `v1.1` (additive optional fields) without breaking `little-oven` or Courier A. Breaking changes require `/schemas/v2/`.

---

## 9. Interoperability Proof & Contract Compliance Matrix

### 9.1 MVP Profile 0.2 Section 6 Compliance Matrix (`[CONFIRMED]`)

| MVP Profile §6 Check | MarrowDash Implementation & Verification Evidence |
| :--- | :--- |
| **Check 1:** Load a 2+ agent network from HTTPS with CORS | `pelicar-deliveries` (multi-agent) + `little-oven` + `kestrel-express` fetched via HTTPS CORS GET; verified in `/docs/conformance/` and nightly CI. |
| **Check 2:** Run on default router and BYOK router | Verified on hosted Otari (`alibaba/qwen3.8-flash`) and OpenRouter BYOK (`otari-connect.js` / `openrouter-connect.js`). |
| **Check 3:** Internal agent + grounded capability via site action / bridge read | `little-oven` live menu/cart `website_*` tools + courier bridge iframe reads (`get_delivery_quote`). |
| **Check 4:** Consented cross-origin load of exact named network | `little-oven` loads `kestrel_delivery` and `pelicar_delivery` after consent cards; verified by `L1`/`L4` and `check_partner.mjs`. |
| **Check 5:** Visitor key isolation proven | `L1`/`C1`/`C3` assert zero `Authorization` headers and zero BYOK cookies sent to peer origins. |
| **Check 6:** Private-context (`sly_data`) absence / redaction | `redactSlyData` in remote traces + zero PII in bridge args (`C10`/`C11`) + dedicated adversarial negative test. |
| **Check 7:** Invalid network, over-budget, and denied origin fail closed visibly | `L6` (duplicate skip), `L7`/`L10` (denied peer), `L9` (invalid network) + adversarial contract suite (`CT-01`–`CT-10`). |

### 9.2 Four-Layer Verification & Contract Testing Integration
1. **Layer 1 — Stage One Conformance (`/docs/conformance/`):** Scripted MVP Profile §6 checks + `build_network.mjs --check` + `check_partner.mjs`.
2. **Layer 2 — Consumer-Driven Contract & Adversarial Suites (`node --test`):** Borrowed `tests/linking/linking.test.mjs` (`L1–L11`), cross-provider golden fixtures (`CT-01`–`CT-10` proving `kestrel-express` and `pelicar-deliveries` match the same canonical v1 schemas), backward-compatibility tests (`CT-02`), and adversarial payload tests (`CT-03`, `CT-06`, `CT-08`, `CT-09`).
3. **Layer 3 — Live Cross-Host Chrome (`C1–C11`):** Executed across 3 distinct hostnames verifying iframe reads, write-window PII isolation, and zero key headers.
4. **Layer 4 — Unaffiliated External Peer:** Live cross-origin read call with at least one community website from `docs/agentic_websites.md`.

### 9.3 Unresolved External Protocol Questions
* **GitHub Discussion #54 (Unanswered):** Formal organizer confirmation on 0.2 vs. 0.3 Stage One checks, extra metadata files (`/.well-known/agent-card.json`), and official validator release.
* **GitHub Discussion #44 (Unanswered):** Authoritative validation entry point for `link_slots` (MarrowDash uses static `links.json` validated by `build_network.mjs --check` to avoid this discrepancy).
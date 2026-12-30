# Interoperability Layer Design: MarrowDash (Open Agentic Web Reference)

**File Path:** `architecture/INTEROPERABILITY_DESIGN.md`  
**Conformance Target:** Open Agentic Web MVP Profile 0.2 (repository tag `0.1.0`, commit `e4a8727`, 6 Nov 2026), maintained 0.3-compatible  
**Reference Implementation:** `github.com/cognizant-ai-labs/agentic-web` (verified at HEAD `d67755e`; runtime `nsdeploy` commit `53a787c`, Apache-2.0)  
**Companion Documents:** `architecture/DATA_AND_CONTRACT_DESIGN.md`, `architecture/SYSTEM_ARCHITECTURE(updated).md`, `architecture/AGENT_ARCHITECTURE.md`, `architecture/FAILURE_AND_RECOVERY.md`

---

## 1. Interoperability Architecture & Normative Boundaries

The Open Agentic Web MVP Profile 0.2 establishes a browser-first interoperability model: **everything that interoperates is a static HTTPS file served with CORS headers, and all cross-site execution runs locally inside the visitor's browser tab** (MVP Profile §§1, 3.2). There is no remote agent execution, no mandatory server-side orchestrator, and no centralized discovery registry in MVP Profile 0.2.

Throughout this specification, every design element is explicitly classified into one of two categories:
* **`[CONFIRMED PROTOCOL REQUIREMENT]`** — Normatively mandated by MVP Profile 0.2 (`e4a8727`) and verified in `skills/agentify-website/runtime/engine.js` and `tests/linking/`.
* **`[OPTIONAL DESIGN CHOICE]`** — MarrowDash application conventions, optional profile extensions, or hardening choices that ride on top of confirmed mechanisms without altering the wire protocol.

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
When `little_oven_host` invokes a peer URL listed in its `tools` array, the browser runtime executes the following fail-closed resolution sequence:

1. **Origin & Scheme Pre-Check:** `_assertAllowedPeer` verifies that the scheme is `http(s)` and the destination origin is permitted by the initiating site's `peer_policy` and `allowed_peers` (`L7`, `L10`).
2. **Interactive Consent Gate:** `requestConsent` displays a consent card naming the partner label (from `links.json`), destination host, and request snippet. If declined, resolution aborts with **0 HTTP requests** (`L3`).
3. **Manifest Fetch (CORS GET):** Fetches `<folder>/agent-manifest.json` over HTTPS with CORS and zero private credentials (`no Authorization header`, `no cookies` — `L1`, `C1`).
4. **Exact-Name Matching:** Locates the entry whose `name` matches `<network_name>` exactly. Missing or mismatched names fail closed.
5. **Network & Links Fetch (CORS GET):** Fetches the resolved `*.network.json` (pointed to by `hocon` in the manifest) and optional `links.json` from the same origin.
6. **Validation Gate (`_compile()`):** Parses and validates the network definition before any LLM call occurs. Invalid networks return `"Error from tool"` and make zero model calls (`L9`).

### 3.3 Informational Discovery Files (`[OPTIONAL DESIGN CHOICE]`)
* **`.well-known/nsdeploy.json` / `.well-known/nsdeploy-agent.json`:** Automatically generated by `build_network.mjs`; Spec §3.3 classifies them as **informational, non-execution metadata**.
* **`/.well-known/agent-card.json` (A2A 1.0):** Informational only, ignored by the reference loader, and gated behind a build flag pending Discussion #54.

---

## 4. Network & Capability Descriptions

### 4.1 Resolved Data-Only Network JSON (`[CONFIRMED PROTOCOL REQUIREMENT]`)
* Agent networks are authored in Neuro SAN HOCON and compiled via `build_network.mjs` into fully resolved, data-only `*.network.json` files (MVP Profile §2.1–2.2).
* Published JSON files **must** have all includes and substitutions resolved and **must not** reference local file paths, environment variables, or secrets.
* `agent-manifest.json` binds the network `name`, selects the public entry agent via `front_man`, points `hocon` to the resolved `.network.json`, and declares `peer_policy`, `allowed_peers`, and local `actions.agentTools`.

### 4.2 Model Hints vs. Caller Precedence (`[CONFIRMED PROTOCOL REQUIREMENT]`)
* Any `llm_config` inside a peer's `.network.json` is treated strictly as a **hint**.
* When `little-oven` loads a courier peer network, **the caller's active LLM router, model, step limit (`12` default), and visitor API key always take precedence** (`L2`, `C2`, `L10`).

### 4.3 Capability Exposure Modes
* **Local Website Actions (`website_*`):** Exported from `restaurant-actions.js` and declared in `agent-manifest.json` (`actions.agentTools`). Exposed only to agents of the owning website—**never** exposed to peer networks running inside the caller's tab. *(Note: per `SKILL.md`, every agent inside a network sees every `website_*` tool of that network, which is why `little-oven` uses a single front agent.)*
* **Cross-Origin Shared Bridge Actions:** Declared in each courier's `bridge/` directory and registered via `action-transport.js` (`registerRemoteActions`) with explicit `effect` (`"read"` vs. `"write"`) and `callerOrigins` allowlists (`L11`, `C9–C11`).

---

## 5. Cross-Origin Communication Planes & Interaction Sequences

MarrowDash uses **three browser-native communication planes** with zero custom RPC protocols and zero server-side orchestration:

| Plane | Transport & Direction | Confirmed vs. Optional | Security & Privacy Boundary |
| :--- | :--- | :--- | :--- |
| **Plane 1: Control & Discovery** | Caller Tab → Peer Origin via **HTTPS CORS GET** (`agent-manifest.json`, `*.network.json`, `links.json`). | `[CONFIRMED PROTOCOL REQUIREMENT]` (Spec §§3.2, 3.4) | Consent-gated; fail-closed `allowed_peers`; zero cookies or `Authorization` headers; redirects to new origins trigger fresh consent. |
| **Plane 2: Shared Bridge Reads** | Local Peer Agent → Peer Origin via **Origin-Isolated Bridge Iframe** (`sandbox="allow-scripts allow-same-origin"`, `postMessage`). | `[CONFIRMED PROTOCOL REQUIREMENT]` (`L11`, `C9`) | `effect: "read"`; explicit `callerOrigins` allowlist; schema-validated inputs/outputs; zero visitor PII. |
| **Plane 3: Shared Bridge Writes** | Visitor + Caller Runtime → Peer Origin via **Courier-Owned Top-Level Write Window** (`window.open` + `postMessage`, `3-min` limit). | `[CONFIRMED PROTOCOL REQUIREMENT]` (`C10`, `C11`) | Runtime-owned confirmation (`rememberActionPresentation` / `submitActions`); visitor types PII directly inside courier window; returns reference-only receipt. |

### 5.1 End-to-End Cross-Origin Interoperability Sequence (Two-Turn `L6`-Safe Flow)

```mermaid
sequenceDiagram
  autonumber
  actor VIS as Visitor
  participant LO as little-oven Runtime (Origin 1)
  participant CC as Runtime Consent Card
  participant KA as kestrel-express (Origin 2 — Cloudflare Pages)
  participant PB as pelicar-deliveries (Origin 3 — GitHub Pages)
  participant LLM as LLM Router (Hosted Otari / OpenRouter)

  Note over VIS,LLM: TURN 1 — Discovery, Consent & Bridge Reads (Max 1 call/partner/msg: L6)
  VIS->>LO: "Order 2 Margheritas and get delivery quotes for Zone-B at 18:00"
  LO->>CC: Display kestrel-express host + label + <120-char request
  VIS->>CC: Click Allow
  LO->>KA: CORS GET agent-manifest.json, kestrel.network.json, links.json (0 auth headers)
  LO->>LO: _compile() validates kestrel.network.json (fail-closed)
  LO->>KA: Bridge Iframe Read: get_delivery_quote (coverage + pricing)
  KA-->>LO: quote_offer (KES-Q-1, USD 799, 25 min, valid_until)
  LO->>LLM: Execute kestrel_dispatch locally (caller's model + visitor key ONLY)

  LO->>CC: Display pelicar-deliveries host + label + <120-char request
  alt Visitor Declines Courier B
    VIS->>CC: Click Decline
    CC-->>LO: Abort (0 HTTP requests sent to Origin 3 — L3)
  else Visitor Allows Courier B
    VIS->>CC: Click Allow
    LO->>PB: CORS GET agent-manifest.json, pelicar.network.json, links.json
    LO->>PB: Bridge Iframe Read: get_delivery_quote
    PB-->>LO: quote_offer (PEL-Q-9, USD 650, 35 min, valid_until)
    LO->>LLM: Execute pelicar_dispatch + specialists locally (caller's key ONLY)
  end

  LO-->>VIS: Render CRUSE side-by-side quote card (verbatim prices only)

  Note over VIS,LLM: TURN 2 — PII-Safe Cross-Origin Write & Spec §3.1 Reconciliation
  VIS->>LO: Approves Kestrel Express in CRUSE card
  LO->>KA: Open Top-Level Write Window: request_delivery(client_order_id, quote_ref, expected_price_minor)
  VIS->>KA: Verifies $7.99, types street address & phone directly, clicks Confirm
  alt Receipt Returned Within 3 Minutes
    KA-->>LO: postMessage reference-only order_receipt (order_ref, status, courier_contact; 0 PII)
    LO-->>VIS: Displays order_ref + read-only status check option
  else Window Closed / 3-Min Timeout
    KA--xLO: UnknownOutcome (submission key stays consumed; 0 auto-retries)
    LO-->>VIS: Honest UnknownOutcome + top-level link courier_contact?client_order_id=...
  end
```

---

## 6. Peer Identity & Origin Validation

| Mechanism | Status | Enforcement Detail |
| :--- | :--- | :--- |
| **Origin-Bound HTTPS Identity** | `[CONFIRMED PROTOCOL REQUIREMENT]` | Production sites must use HTTPS (Spec §3.4); peer identity is cryptographically bound to DNS + TLS origin (`https://kestrel-express.pages.dev`). |
| **Closed-by-Default `peer_policy`** | `[CONFIRMED PROTOCOL REQUIREMENT]` | Unless `peer_policy.mode === "open"`, every origin outside `allowed_peers` is refused per hop by `_assertAllowedPeer` (`L7`, `L10`). Non-`http(s)` schemes are always refused. |
| **Exact Network Name Resolution** | `[CONFIRMED PROTOCOL REQUIREMENT]` | `resolveRemote` refuses execution if the fetched manifest does not declare the exact requested network `name`. |
| **Cross-Origin Redirect Re-Consent** | `[CONFIRMED PROTOCOL REQUIREMENT]` | An HTTP redirect to a different origin is treated as a brand-new destination requiring fresh policy check and consent (`linking.md`). |
| **Loop Prevention (`L5`) & Cycle Check** | `[CONFIRMED PROTOCOL REQUIREMENT]` | Partners are not offered a call back to the caller (`L5`), and `RemoteRegistry.checkCycle` blocks circular multi-hop graphs up to depth `5`. |
| **Cryptographic Manifest Signing (e.g., NandaSeal ECDSA P-256)** | `[OPTIONAL DESIGN CHOICE]` *(Deferred)* | Not consumed by the reference `nsDeploy` runtime; deferred from MVP. |

---

## 7. Permission, Consent & Privacy Boundaries

### 7.1 Mandatory Consent Gates (`[CONFIRMED PROTOCOL REQUIREMENT]`)
* **Before Any Third-Party Traffic:** Interactive visitor approval precedes every third-party manifest fetch, MCP discovery, and MCP tool call (Spec §5).
* **Consent Card Visibility & `140`-Character Constraint:** The reference consent card displays partner label, destination host, and the **first 140 characters** of the request while transmitting the full text. **`[OPTIONAL DESIGN CHOICE]`:** `little_oven_host` formats every peer request as a compact `< 120`-character plain-text summary so 100% of the request is visible to the visitor before clicking Allow.
* **Session-Scoped Memory:** "Always allow" is stored in an in-memory `Map` scoped to the origin and cleared on page reload. Declining sends zero traffic (`L3`, `C3`).

### 7.2 Credential & Private-Context Isolation (`[CONFIRMED PROTOCOL REQUIREMENT]`)
* **BYOK Isolation:** Visitor API keys stay in origin-scoped browser storage (`byok.js`) and attach **only** to requests to the selected LLM router (`api.otari.ai` or OpenRouter)—never to peer origins, URLs, manifests, prompts, action arguments, or traces (`L1`, `C1`, `C3`). For publisher-funded default routers (`PR #55`), the runtime clears `apiKey` before constructing the LLM client.
* **Loopback Dev Caveat (`C7`):** Loopback hosts mirror BYOK profiles into a shared cookie; local multi-site dev must run on three distinct hostnames (`127.0.0.1`, `127.0.0.2`, `127.0.0.3`) with low-limit dev keys.
* **`sly_data` Isolation:** Deny-by-default across origins, bound to destination network identity, and scrubbed by `redactSlyData` in remote traces.
* **Zero PII in Bridge Arguments (`[OPTIONAL DESIGN CHOICE]` reinforced by `linking.md`):** Visitor names, street addresses, emails, and phone numbers never appear in `quote.request`, `order.request`, or model requests (`C10`, `C11`).

### 7.3 Write-Confirmation Boundary & Known Deviation Mitigation
* **Cross-Origin Writes (`[CONFIRMED PROTOCOL REQUIREMENT]`):** Runtime (`rememberActionPresentation` / `submitActions`), never the LLM, binds proposal ID, origin, arguments, and receipt. External natural-language text can never authorize a write.
* **Caller-Page Write Deviation (`SKILL.md`):** In the skill's edited runtime, write-class `website_*` actions on the caller's own page run without a runtime-owned visitor-first dialog. **`[OPTIONAL DESIGN CHOICE]` Mitigation:** `website_checkout_demo_order` enforces a `cart_version` pre-check and opens a site-owned, focus-guarded confirmation dialog before completing.

---

## 8. Error & Outcome Semantics

### 8.1 Normative Rules (`[CONFIRMED PROTOCOL REQUIREMENT]`)
* **Fail-Closed Validation & Policy:** Any manifest, network JSON, schema, origin policy, or cycle check that fails stops execution before any model call or side effect (`L7`, `L9`, `L10`).
* **No Silent Failures:** Declines, policy refusals, over-budget skips (`L6`), HTTP errors, and schema rejections must surface visibly in both chat and `trace.js` (Spec §5).
* **Accurate Outcome Reporting (Spec §3.1):** Once a write begins (`Confirming`), if the 3-minute write window times out or closes before returning `order_receipt`, the outcome is `UnknownOutcome`. It **must never** be reported as success, and the runtime **must never** autonomously repeat the write (`submitActions` keeps the submission key consumed).

### 8.2 Application-Level Reconciliation (`[OPTIONAL DESIGN CHOICE]`)
* Because modern browsers partition cross-origin bridge iframe storage from top-level popup window storage, `order.request` carries a caller-generated `client_order_id` UUID, and `UnknownOutcome` directs the visitor to the courier's top-level `courier_contact?client_order_id=...` page to verify whether the order landed—never retrying `request_delivery` automatically.

---

## 9. Protocol Compatibility, Versioning & MVP Profile 0.2 Compliance Matrix

### 9.1 Version Pinning & Compatibility
* **Pinned Conformance Baseline:** Commit `e4a8727` (tag `0.1.0`, 12 Nov 2026 03:57:53 UTC — **MVP Profile 0.2**), per DevPost Rules §4.
* **0.2 → 0.3 Diff Verification:** Every change between `0.2` (`e4a8727`) and `0.3` (`d67755e`) in `docs/worldwide_agentic_web_mvp_spec.md` is strictly editorial (fixing two leaked internal SharePoint links, removing a duplicated `"Result return:"` heading, and fixing `"MAYautomate"`). Zero normative `MUST`/`MUST NOT` clauses changed.
* **Post-Cutoff Additive Runtime Features:** Otari OAuth connect (`PR #51`) and publisher-funded default router (`PR #55`, already permitted by Spec 0.2 §4) are additive and non-breaking.
* **Runtime Byte-Integrity (`L8`):** All three deployed origins carry a **100% byte-identical** copy of `skills/agentify-website/runtime/`; the turn-level `AbortController` timeout/cancel hardening is kept as an isolated diff in `/patches/` and submitted upstream as a PR.

### 9.2 Stage One & Section 6 Interoperability Compliance Matrix

| MVP Profile §6 Interoperability Check | Requirement Type | MarrowDash Implementation & Verification Evidence |
| :--- | :--- | :--- |
| **Check 1:** Load a 2+ agent network from HTTPS with CORS | `[CONFIRMED]` | `pelicar-deliveries` (multi-agent) + `little-oven` + `kestrel-express` fetched via HTTPS CORS GET; verified in `/docs/conformance/` and nightly CI. |
| **Check 2:** Run on default router and BYOK router | `[CONFIRMED]` | Tested on hosted Otari (`alibaba/qwen3.8-flash`) and OpenRouter BYOK via `otari-connect.js` / `openrouter-connect.js`. |
| **Check 3:** Internal agent + grounded capability via site action / bridge read | `[CONFIRMED]` | `little-oven` live menu/cart `website_*` tools + courier bridge iframe reads (`get_delivery_quote`). |
| **Check 4:** Consented cross-origin load of exact named network | `[CONFIRMED]` | `little-oven` loads `kestrel_delivery` and `pelicar_delivery` after consent cards; verified by `L1`/`L4` and `check_partner.mjs`. |
| **Check 5:** Visitor key isolation proven | `[CONFIRMED]` | `L1`/`C1`/`C3` assert zero `Authorization` headers and zero BYOK cookies sent to peer origins. |
| **Check 6:** Private-context (`sly_data`) absence / redaction | `[CONFIRMED]` | `redactSlyData` in remote traces + zero PII in bridge args (`C10`/`C11`) + new adversarial negative test. |
| **Check 7:** Invalid network, over-budget, and denied origin fail closed visibly | `[CONFIRMED]` | `L6` (duplicate skip), `L7`/`L10` (denied peer), `L9` (invalid network) + adversarial suite (`0` failures). |

### 9.3 Four-Layer Verification & Contract Testing Integration
1. **Layer 1 — Stage One Conformance (`/docs/conformance/`):** Scripted MVP Profile §6 checks + `build_network.mjs --check` + `check_partner.mjs`.
2. **Layer 2 — Consumer-Driven Contract & Adversarial Suites (`node --test`):** Borrowed `tests/linking/linking.test.mjs` (`L1–L11`), cross-provider golden fixtures (`CT-01`–`CT-10` proving `kestrel-express` and `pelicar-deliveries` match the same canonical v1 schemas), backward-compatibility tests (`CT-02`), and adversarial payload tests (`CT-03`, `CT-06`, `CT-08`, `CT-09`).
3. **Layer 3 — Live Cross-Host Chrome (`C1–C11`):** Executed across 3 distinct hostnames verifying iframe reads, write-window PII isolation, and zero key headers.
4. **Layer 4 — Unaffiliated External Peer:** Live cross-origin read call with at least one community website from `docs/agentic_websites.md`.

### 9.4 Unresolved External Protocol Questions
* **GitHub Discussion #54 (Unanswered):** Formal organizer confirmation on 0.2 vs. 0.3 Stage One checks, extra metadata files (`/.well-known/agent-card.json`), and official validator release.
* **GitHub Discussion #44 (Unanswered):** Authoritative validation entry point for `link_slots` (MarrowDash uses static `links.json` validated by `build_network.mjs --check` to avoid this discrepancy).
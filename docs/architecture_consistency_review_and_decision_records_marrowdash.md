# Architecture Consistency Review & Decision Records: MarrowDash

**File Path:** `architecture/ARCHITECTURE_DECISIONS.md`  
**Review Methodology:** Manual senior-architect cross-document consistency audit grounded in `cognizant-ai-labs/agentic-web` (tag `0.1.0` / commit `e4a8727` and HEAD `d67755e`), DevPost rules, and all nine project architecture documents. *(Note: Per the `senior-architect` review guidelines, bundled architecture analysis scripts are incomplete stubs and were NOT used as automated analyzers.)*  
**Conformance Baseline:** Open Agentic Web MVP Profile 0.2 (tag `0.1.0`, commit `e4a8727`, 6 Nov 2026), maintained 0.3-compatible.  
**Scope:** Architecture review and decision governance only. No code is implemented in this document.

---

## Part A — 13-Point Architecture Consistency & Quality Review

### 1. Requirement-to-Architecture Traceability
* **Status:** **Mostly Aligned — 1 Minor Drift Corrected.**
* **Findings:** Every mandatory Stage One obligation (`FR-001`–`FR-005`, `CON-001`–`CON-007`) and Stage Two judging driver maps cleanly to MarrowDash's three static origins, copied `runtime/`, CRUSE quote cards, Order-Envelope toolkit, and 4-layer verification plan (`TESTING_AND_VALIDATION.md`).
* **Drift Identified:** `REQUIREMENTS_SPECIFICATION.md` (`FR-011`) and the initial `SYSTEM_ARCHITECTURE.md` still listed `get_delivery_coverage` as a standalone bridge read action (5 actions total), whereas `COMPONENT_DESIGN.md`, `DATA_AND_CONTRACT_DESIGN.md`, `AGENT_ARCHITECTURE.md`, and `PERFORMANCE_AND_COST.md` folded coverage into `get_delivery_quote` (4 canonical actions) to prevent `L6` (`1` call/partner/message) budget skips.
* **Resolution:** Standardized on **4 canonical bridge actions** (`get_delivery_quote`, `request_delivery`, `get_delivery_status`, `cancel_delivery`) across `ADR-006` and the updated `SYSTEM_ARCHITECTURE.md`.

### 2. Component Responsibilities
* **Status:** **Consistent & Well-Bounded.**
* **Findings:** Each origin (`little-oven`, `kestrel-express`, `pelicar-deliveries`) maps to an autonomous Bounded Context structured with Lightweight Hexagonal Architecture (pure JS domain core + thin DOM/bridge adapters). Pure domain rules (`restaurant-domain.js`, `kestrel-domain.js`, `pelicar-domain.js`) remain free of DOM/runtime dependencies, matching the keyless Node testability proven in `examples/guesthouse_agentified` (34 passing tests).

### 3. System Boundaries
* **Status:** **Consistent & Strictly Enforced.**
* **Findings:** MVP boundaries cleanly exclude application servers, persistent databases, payment rails (x402), durable/background tasks (MVP Profile §1.1), coded-tool bundles (Web Worker sandbox stays closed), and runtime manifest signing. All conflicting backend proposals from *Architecting the Interoperable Agentic Web* (Python/FastAPI worker + PostgreSQL + OAuth 2.1 OBO) have been formally rejected with evidence (`ADR-001`).

### 4. Agent Responsibilities
* **Status:** **1 Minor Tension Resolved (`pelicar-deliveries` Agent Count).**
* **Findings:**
  * `little-oven` was rightly simplified from 2 agents to **1 front agent** (`little_oven_host`) after verifying `SKILL.md`'s rule that every agent in a network sees all `website_*` tools.
  * `kestrel-express` runs **1 front agent** (`kestrel_dispatch`).
  * **Tension Found:** `AGENT_ARCHITECTURE.md` and `COMPONENT_DESIGN.md` listed `pelicar-deliveries` as **3 agents** (`pelicar_dispatch` → `coverage_specialist` + `pricing_specialist`) with a fallback to 2 agents if latency exceeds budget, whereas `PERFORMANCE_AND_COST.md` showed 3 agents pushes Turn 1 to `10–11` sequential LLM round-trips (~`15–38 s` estimated compute) on unbenchmarked `alibaba/qwen3.8-flash`.
  * **Resolution:** Lock **`pelicar-deliveries` to 2 agents by default** (`pelicar_dispatch` → `zone_pricing_specialist`, `ADR-007`). This still proves heterogeneous multi-agent interoperability against 1-agent `kestrel-express` while cutting 2 LLM round-trips and ~`1,000–1,500` tokens from Turn 1.

### 5. Protocol & Contract Consistency
* **Status:** **1 Cross-Document Drift Corrected.**
* **Findings:**
  * MCP and A2A are accurately classified as optional (not mandatory for MVP static browser interop), supported by `agent-mcp.json` (unavailable facade) and Spec §3.3 (reference loader ignores `/.well-known/agent-card.json`).
  * Neuro SAN HOCON's flat parameter schema constraint (`type: "object"` + `properties` + `required` only) is consistently respected alongside Draft 2020-12 standalone schemas (`/schemas/v1/`).
  * **Drift Identified:** Early `SYSTEM_ARCHITECTURE.md` omitted `client_order_id`, `expected_price_minor`, and `currency` from `order.request`, while `DATA_AND_CONTRACT_DESIGN.md`, `COMPONENT_DESIGN.md`, `SECURITY_THREAT_MODEL.md`, and `FAILURE_AND_RECOVERY.md` required them.
  * **Resolution:** Updated `SYSTEM_ARCHITECTURE.md` to match the canonical v1 schemas in `DATA_AND_CONTRACT_DESIGN.md`.

### 6. Security Architecture
* **Status:** **Strong & Honest on Verification State.**
* **Findings:** `SECURITY_THREAT_MODEL.md` covers 14 security areas (`T-01`–`T-15`) and cleanly separates `[VERIFIED]` runtime controls (`L1–L11`, `engine.js` read in full) from `[DOCUMENTED / UNVERIFIED]` Chrome controls (`C1–C11`), `[PLANNED — NOT IMPLEMENTED]` MarrowDash guards, and `[KNOWN GAP]` limitations (`remote.js` missing fetch timeout; caller-page write-dialog deviation; `140`-char consent truncation; loopback cookie sharing `C7`). No unverified protection is falsely claimed as implemented.

### 7. Failure & Recovery Design
* **Status:** **Consistent & Spec §3.1 Compliant.**
* **Findings:** `FAILURE_AND_RECOVERY.md` enforces zero autonomous write retries on `UnknownOutcome`, uses caller-generated `client_order_id` for deduplication and top-level `courier_contact?client_order_id=...` reconciliation (solving browser third-party storage partitioning honestly), and applies lightweight session-scoped + static `links.json` circuit breakers without server infrastructure.

### 8. Performance Assumptions
* **Status:** **Honest, High-Risk Items Flagged for Early Measurement.**
* **Findings:** `PERFORMANCE_AND_COST.md` rejects the unverified `200–300` token claim from `Executive Summary.pdf` and anchors projections to `linking.md`'s measured `~2,500` tokens/partner call (`13,000–18,000` tokens projected per 3-turn journey). The primary unverified performance risk is Turn 1 wall-clock latency on `alibaba/qwen3.8-flash` against the `90 s` budget—mitigated by `ADR-007` (2-agent Pelicar) and a mandatory `N = 10` multi-run benchmark gate (`p95 <= 40 s`).

### 9. Deployment Architecture
* **Status:** **Consistent & Low-Ops (`$0/mo`).**
* **Findings:** Three distinct static HTTPS origins (GitHub Pages + Cloudflare Pages + 2nd GitHub Pages org) mirror `serve_site.mjs` headers (`Access-Control-Allow-Origin: *` on public JSON, `frame-ancestors` on `bridge/index.html`, `COOP: unsafe-none` on `write-window.html`). Local dev uses distinct loopback hostnames (`127.0.0.1`–`127.0.0.3`) to prevent `C7` cookie bleed.

### 10. Unnecessary Complexity Audit
* **Removed / Prevented Complexity:**
  1. **Rejected Backend Microservices / FastAPI / PostgreSQL / OAuth 2.1 OBO** (`ADR-001`).
  2. **Rejected Full 4-Layer Clean Architecture, Tactical DDD, Event Sourcing, and Automated Saga Orchestrators** (`ADR-004`).
  3. **Collapsed `little-oven` from 2 agents to 1 front agent** (`ADR-007`).
  4. **Folded `get_delivery_coverage` into `get_delivery_quote`** (5 actions → 4 actions, `ADR-006`).
  5. **Simplified `pelicar-deliveries` default from 3 agents to 2 agents** (`ADR-007`).
* **Watch Item (Potential Complexity to Prune if Needed):** The session-scoped client-side circuit breaker (`FAILURE_AND_RECOVERY.md` §4.2) is lightweight (~30 lines in `site.js`), but if it complicates demo repeatability during rehearsal, publisher-controlled `links.json` + graceful degradation alone is sufficient for MVP.

### 11. Conflicting Decisions Reconciled
| Conflict | Conflicting Sources | Reconciled Decision |
| :--- | :--- | :--- |
| **Static Browser-Only vs. Hybrid FastAPI Backend** | Forensic Blueprint vs. Phase 1 ADR & MVP Profile 0.2 | **Static Multi-Origin Browser-Only** (`ADR-001`). |
| **Patched Deployed `runtime/` vs. Byte-Identical `L8` Parity** | Phase 1 ADR §15.6 (patch deployed `remote.js`) vs. Doubt `D8` / `COMPONENT_DESIGN.md` | **Byte-identical deployed `runtime/` (`L8` green)** + isolated `/patches/runtime-timeout-cancel.patch` upstream PR (`ADR-003`). |
| **5 Bridge Actions vs. 4 Bridge Actions** | Initial `SYSTEM_ARCHITECTURE.md` / `FR-011` vs. `DATA_AND_CONTRACT_DESIGN.md` | **4 Canonical Bridge Actions** (`get_delivery_coverage` folded into `get_delivery_quote`, `ADR-006`). |
| **Duplicate System Architecture Files** | `SYSTEM_ARCHITECTURE.md` vs. `SYSTEM_ARCHITECTURE(updated).md` | **`architecture/SYSTEM_ARCHITECTURE.md` is canonical** (updated in this review; `SYSTEM_ARCHITECTURE(updated).md` is superseded). |
| **3-Agent vs. 2-Agent `pelicar-deliveries`** | `AGENT_ARCHITECTURE.md` (3 agents) vs. `PERFORMANCE_AND_COST.md` (2-agent latency cap) | **2 Agents by Default** (`pelicar_dispatch` → `zone_pricing_specialist`, `ADR-007`). |

### 12. Missing Architecture Elements (Tracked for Next Phase)
1. **Demo Choreography & UX Wireframe Spec (`UX_AND_DEMO_SCRIPT.md`):** Exact `< 120 s` 8-beat video storyboard, consent/CRUSE/write-window/receipt visual layout, and screenshot checklist (`FR-005`, `AC-008`).
2. **Concrete CI/CD Pipeline Specification:** Exact GitHub Actions YAML structure for `build_network.mjs --check`, `L8` byte-integrity, keyless Node tests, Playwright/Chrome `C1–C11`, and nightly CORS smoke checks.
3. **Authoring Prompt Templates:** Concrete Neuro SAN HOCON instruction blocks enforcing `< 120`-char peer requests (`D7`), verbatim quote rendering, and two-turn `L6` discipline.
4. **Target External Community Peer (`OQ-010`):** Named live site from `docs/agentic_websites.md` for Layer 4 interoperability proof.

### 13. Implementation Feasibility (~48-Day Window to 11 Jan 2027)
* **Verdict:** **High Feasibility.** Reusing the verified 30-file `runtime/`, `build_network.mjs`, `serve_site.mjs`, `check_partner.mjs`, `tests/linking/`, and example templates (`pizza_restaurant_agentified`, `guesthouse_agentified`) eliminates > 70% of protocol and UI plumbing. Genuine new code is bounded to 3 small static bundles, 5 JSON Schemas, pure JS domain modules, adversarial test fixtures, and one small runtime patch PR.

---

## Part B — Comparison With Simpler Alternatives

| Alternative | Architecture | What It Gains | Why Rejected or Adopted |
| :--- | :--- | :--- | :--- |
| **Alt 1: Single-Site Agentified Restaurant (Simulated Delivery)** | 1 static origin (like `examples/pizza_restaurant_agentified`). | Fastest build (~1 week); zero CORS or storage-partitioning issues. | **Rejected:** Duplicates the shipped pizza example; fails to prove cross-origin consent, per-hop `allowed_peers`, or PII-safe cross-site writes. |
| **Alt 2: Two-Origin Pair (1 Restaurant + 1 Courier)** | 2 static origins; no quote comparison. | Halves courier authoring and Turn 1 token cost (~`5,500` tokens). | **Rejected:** Loses multi-provider CRUSE quote comparison and cannot prove two independent courier topologies interoperate under one contract. *(Retained as emergency schedule fallback only if Courier B blocks filming.)* |
| **Alt 3: Three-Origin Static Federated (`MarrowDash` — Selected)** | **3 static HTTPS origins** (1-agent restaurant + 1-agent Courier A + 2-agent Courier B) + byte-identical `runtime/` + 4-action Order-Envelope contract. | **Proves full multi-provider agentic commerce with `$0` server ops, native MVP Profile 0.2 conformance, and reusable community toolkit.** | **Selected:** Sweet spot of simplicity, conformance safety, and judging differentiation. |
| **Alt 4: Hybrid Browser + FastAPI Backend + PostgreSQL** | Static UI + serverless Python worker + DB + OAuth 2.1 OBO. | Durable cross-session order storage and server-side circuit breakers. | **Rejected:** Fights MVP Profile 0.2's no-server conformance model; introduces SSRF/IAM/DevOps burden unnecessary for a 48-day hackathon MVP. |

---

## Part C — Formal Architecture Decision Records (ADRs)

### ADR-001: Purely Static Multi-Origin Federated Execution Over Hybrid Backend
* **Status:** Accepted (Preserved & Re-Verified)
* **Context:** Stage One of the Open Agentic Web Challenge is a pass/fail conformance gate against MVP Profile 0.2 (tag `0.1.0`, commit `e4a8727`), which states *"no application server or dynamic discovery service is required"* (§3.2). One corpus report (*Architecting the Interoperable Agentic Web*, written without direct repo access) proposed adding a Python/FastAPI worker and PostgreSQL database.
* **Decision:** Build MarrowDash as **three independently hosted static HTTPS origins** (`little-oven` on GitHub Pages, `kestrel-express` on Cloudflare Pages, `pelicar-deliveries` on a second GitHub Pages org) executing all agent networks locally inside the visitor's browser tab via fetch-and-run-locally.
* **Alternatives:** (1) Single-site static monolith; (2) Two-origin pair; (3) Hybrid Browser + Python/FastAPI + PostgreSQL + OAuth 2.1 OBO; (4) Server-side A2A orchestrator.
* **Rationale:** Strictly honors MVP Profile 0.2, eliminates server-side SSRF/credential-custody/DevOps surfaces, costs `$0/month`, and directly proves live cross-origin composition.
* **Consequences:** *Positive:* Zero server ops, trivial Stage One audit, horizontal scaling via CDNs. *Negative:* Tab/browser-scoped order ledgers (no cross-device DB), no durable/background tasks (§1.1), and browser third-party storage partitioning constraints.
* **Evidence:** `docs/worldwide_agentic_web_mvp_spec.md` @ `e4a8727` (§§1.1, 3.2); 105 passing Node tests at HEAD `d67755e` (`E2`, `E6`, `E9`).
* **Validation Requirements:** `build_network.mjs --check` clean on all 3 bundles; all 7 MVP Profile §6 checks archived in `/docs/conformance/`; nightly GitHub Actions cross-origin CORS smoke tests green.

---

### ADR-002: Order-Envelope Contract (5 JSON Schemas) Over Native Bridge Actions
* **Status:** Accepted (Refined with v1.1 `client_order_id` & `expected_price_minor`)
* **Context:** Independent courier websites need a shared contract for quoting, PII-safe order placement, and status tracking without inventing a custom transport protocol.
* **Decision:** Publish five Draft 2020-12 JSON Schemas (`/schemas/v1/`: `quote.request`, `quote.offer`, `order.request`, `order.receipt`, `order.status`) riding over `nsdeploy`'s native bridge actions and CRUSE forms. `order.request` binds caller-generated `client_order_id` (UUID), `expected_price_minor`, and `currency`; `order.receipt` enforces `additionalProperties: false` to block PII leakage. Agent HOCON `parameters` strictly follow Neuro SAN's flat `type: "object"` + `properties` + `required` subset.
* **Alternatives:** (1) Custom JSON-RPC / direct cross-origin POST; (2) Mandatory server-side MCP facade; (3) Full A2A task transport.
* **Rationale:** Works out of the box with the verified `nsdeploy` runtime, prevents bait-and-switch pricing and PII leaks, uses Tolerant Reader compatibility on read responses (`quote.offer`, `order.status`), and allows any third-party courier to join in `< 1 hour`.
* **Consequences:** *Positive:* Zero protocol invention, strong contract testability, high Potential Impact score. *Negative:* Convention-based versioning without runtime schema negotiation.
* **Evidence:** `linking.md` ("Share reads / Share writes", `E7`); Neuro SAN HOCON Reference (`parameters` schema limits); `examples/pizza_restaurant_agentified/agent-mcp.json` (unavailable MCP facade, `E11`).
* **Validation Requirements:** Consumer-driven contract tests (`CT-01`–`CT-10`) passing identically against both `kestrel-express` and `pelicar-deliveries`; `build_network.mjs --check` validating HOCON flat schemas.

---

### ADR-003: Byte-Identical Deployed `runtime/` (`L8`) + Isolated Timeout/Cancel Patch PR
* **Status:** Accepted *(Supersedes Phase 1 Draft §15.6 that patched deployed `remote.js`)*
* **Context:** `skills/agentify-website/runtime/` (`nsdeploy` `53a787c`) passes 105 automated tests, and `L8` enforces byte-for-byte runtime parity. However, `remote.js` sets no fetch timeout and the `90 s` turn deadline is checked only at call start—creating a documented hang risk (`linking.md`, `E17`).
* **Decision:** Keep deployed `runtime/` copies across all three live origins **100% byte-identical** to `skills/agentify-website/runtime/` (`L8` green for Stage One safety). Isolate the full turn-level `AbortController` hardening (`8 s` `remote.js` fetch, `10 s` `action-transport.js` bridge read, `llm.js` fetch abort + `ui.js` Cancel button) in `/patches/runtime-timeout-cancel.patch` and submit it as an upstream PR to `cognizant-ai-labs/agentic-web`.
* **Alternatives:** (1) Modify deployed `runtime/` directly and exclude patched files from `L8`; (2) Build a custom browser runtime fork; (3) Ignore the hang defect completely.
* **Rationale:** Eliminates any risk of failing an automated Stage One runtime hash/integrity check while still delivering the tested reliability fix, hung-peer adversarial fixture, and upstream PR rewarded under Potential Impact. Live demo origins run on fast-failing GitHub Pages / Cloudflare Pages CDNs.
* **Consequences:** *Positive:* Guaranteed `L8` parity, zero conformance drift, upstream community contribution. *Negative:* Live demo relies on CDN fast-fail rather than patched fetch aborts unless upstream merges the PR or organizers confirm local runtime patches pass Stage One.
* **Evidence:** `tests/linking/` `L8` byte-integrity tests (`E5`, `E9`); `linking.md` hang limitation (`E17`).
* **Validation Requirements:** CI `L8` byte-integrity check passing on all 3 deployed `runtime/` copies; `tests/adversarial/hung-peer.test.mjs` passing against the `/patches/` build.

---

### ADR-004: Lightweight Hexagonal + Strategic DDD Internal Structure
* **Status:** Accepted
* **Context:** Each static origin needs deterministic, keyless Node unit and adversarial testing (`node --test`) without burdening a 48-day hackathon MVP with enterprise boilerplate.
* **Decision:** Structure each site with **Lightweight Hexagonal Architecture** (pure JS domain module for menu/cart/pricing/zones + thin DOM/bridge adapters) and **Strategic DDD** (each origin = Bounded Context; `/schemas/v1/` = Published Language / ACL; integer minor units = Value Objects). Explicitly reject 4-layer Clean Architecture, Tactical DDD Aggregates/Repositories, Event Sourcing, and CQRS.
* **Alternatives:** (1) Full 4-Layer Clean Architecture + Tactical DDD; (2) Direct DOM/runtime coupling inside monolithic action files.
* **Rationale:** Mirrors the proven testability of `examples/guesthouse_agentified` (34 keyless Node tests) while keeping file count minimal and avoiding unnecessary abstraction.
* **Consequences:** *Positive:* Fast iteration, `>= 90%` unit-test coverage on domain rules with zero browser/LLM dependencies. *Negative:* Minimal discipline required to keep DOM/window calls out of `domain/*.js`.
* **Evidence:** `examples/guesthouse_agentified/tests` (34 passing) and `examples/pizza_restaurant_agentified/tests` (8 passing, `E9`).
* **Validation Requirements:** Keyless `node --test tests/sites/*.unit.test.mjs` achieving `>= 90%` branch coverage on pure domain modules with zero DOM/network mocks required.

---

### ADR-005: Spec §3.1 Non-Retrying `UnknownOutcome` Reconciliation & Partition-Safe Storage
* **Status:** Accepted
* **Context:** MVP Profile §3.1 forbids reporting unknown write outcomes as success and forbids autonomously repeating a write (`engine.js` `submitActions` keeps submission keys consumed). Additionally, modern browsers enforce third-party storage partitioning between top-level courier write windows and cross-origin bridge iframes, and a lost `order_receipt` means the caller never receives `order_ref`.
* **Decision:** Bind a caller-generated `client_order_id` (UUID v4) into `order.request` before opening `write-window.html`. Couriers deduplicate writes by `client_order_id` in top-level `localStorage`. On `Confirming → UnknownOutcome` (`3-min` timeout or closed window), execute **0 autonomous write retries** and render an explicit `UnknownOutcome` notice linking to the courier's **top-level status page** (`courier_contact?client_order_id=<uuid>`), which reads unpartitioned top-level storage.
* **Alternatives:** (1) Auto-retry `request_delivery` on timeout (violates Spec §3.1); (2) Simulated server two-phase commit (impossible without a server); (3) Assume cross-origin bridge iframe can read top-level `localStorage` (breaks under browser storage partitioning).
* **Rationale:** Honors Spec §3.1 honestly in a static browser environment without pretending partitioned iframe storage can see top-level writes.
* **Consequences:** *Positive:* Zero duplicate bookings, honest UX, works in stock Chrome/Firefox/Safari. *Negative:* Recovering from `UnknownOutcome` requires one visitor click to open the courier's top-level status tab.
* **Evidence:** MVP Profile 0.2 §3.1; `engine.js` `submitActions` (`E6`); Chrome `C10`/`C11` write-window model (`E7`).
* **Validation Requirements:** `CT-07` (duplicate `client_order_id` dedup), `CT-08` (`UnknownOutcome` 0-retry proof), and Layer 3 Chrome storage-partitioning test across 3 distinct hostnames.

---

### ADR-006: Four Canonical Bridge Actions & Two-Turn `L6`-Safe Orchestration
* **Status:** Accepted *(Refines Phase 1 Draft 5-action list)*
* **Context:** `engine.js` enforces a hard budget of `maxCallsPerPeer = 1` per user message (`L6`). Invoking `get_delivery_coverage` and `get_delivery_quote` as separate peer calls—or quoting and booking in one user turn—triggers silent/visible `L6` skips. Furthermore, consent cards preview only the first `140` characters of a peer request.
* **Decision:** Fold coverage validation into `get_delivery_quote` (returning `OUT_OF_ZONE` if unserviceable), establishing **4 canonical bridge actions** (`get_delivery_quote`, `request_delivery`, `get_delivery_status`, `cancel_delivery`). Enforce a **two-turn user flow** (Turn 1: quote comparison via 1 call/courier + CRUSE card; Turn 2: visitor CRUSE selection → `request_delivery` write window) and format peer inquiries as `< 120`-character compact plain text.
* **Alternatives:** (1) Keep 5 separate bridge actions (`get_delivery_coverage` + `get_delivery_quote`); (2) Attempt quote + book in a single user message.
* **Rationale:** Eliminates `L6` duplicate-partner skips, saves `~2,500` tokens per courier, and ensures 100% of each peer request is visible on the consent card before approval.
* **Consequences:** *Positive:* Predictable budget compliance, full informed consent visibility, faster Turn 1. *Negative:* Standalone coverage lookup without a quote is no longer a separate external action.
* **Evidence:** `engine.js` `_makeCtx` (`4/1/24/90 s`, `E6`); `tests/linking/linking.test.mjs` `L6` (`E9`); `linking.md` 140-char truncation (`E17`).
* **Validation Requirements:** `L6` linking test; prompt/unit test verifying peer inquiry strings `< 120` chars; `CT-01` and `CT-04` (`OUT_OF_ZONE` returned by `get_delivery_quote`).

---

### ADR-007: Minimal Heterogeneous Agent Topologies (1-Agent Caller; 1-Agent vs. 2-Agent Couriers)
* **Status:** Accepted *(Refines `AGENT_ARCHITECTURE.md` 3-agent Pelicar default)*
* **Context:** `SKILL.md` confirms every agent in a network sees every `website_*` tool of that network (so splitting `little-oven` yields zero tool isolation). Meanwhile, `PERFORMANCE_AND_COST.md` identified sequential LLM round-trips on unbenchmarked `alibaba/qwen3.8-flash` against the `90 s` turn deadline as the #1 latency bottleneck.
* **Decision:** Run **`little-oven` as 1 front agent** (`little_oven_host`), **`kestrel-express` as 1 front agent** (`kestrel_dispatch`), and **`pelicar-deliveries` as 2 agents by default** (`pelicar_dispatch` supervisor → `zone_pricing_specialist`).
* **Alternatives:** (1) 2-agent `little-oven` + 3-agent `pelicar-deliveries` (5 agents / 10–11 LLM calls in Turn 1); (2) 1 agent on every origin (loses heterogeneous multi-agent proof).
* **Rationale:** Proves heterogeneous single-agent vs. multi-agent interoperability under one contract while cutting Turn 1 to `4` agent invocations (`8–9` LLM calls) and saving `~1,000–1,500` tokens and `~4–10 s` of inference latency.
* **Consequences:** *Positive:* Stronger headroom under the `90 s` turn deadline and `< 120 s` demo video cap; lower BYOK token spend. *Negative:* Slightly combined coverage+pricing prompt inside `zone_pricing_specialist`.
* **Evidence:** `SKILL.md` limits (`E8`); `linking.md` `~2,500` tokens/partner call (`E17`); `PERFORMANCE_AND_COST.md` §1–2.
* **Validation Requirements:** `N = 10` multi-run benchmark on hosted Otari (`alibaba/qwen3.8-flash`) achieving Turn 1 compute `p95 <= 40 s` and `>= 90%` clean completion rate.

---

### ADR-008: Standards Adoption & Stage One Metadata Hygiene
* **Status:** Accepted (Preserved & Hardened)
* **Context:** Official GitHub Discussion #54 (asking whether Stage One validates strictly against 0.2 vs. 0.3 and whether extra metadata files like `/.well-known/agent-card.json` are accepted or rejected) remains unanswered.
* **Decision:**
  * **Adopt Mandatory:** Open Agentic Web MVP Profile 0.2 (`e4a8727`, 0.3-compatible), Neuro SAN HOCON/JSON, JSON Schema, OAuth 2.0 + PKCE (`otari-connect.js`, `openrouter-connect.js`), hosted Otari (`alibaba/qwen3.8-flash`) + OpenRouter BYOK.
  * **Gate Behind Build Flag:** Static `/.well-known/agent-card.json` (A2A 1.0, ignored by `nsDeploy` loader) disabled on deployed origins by default until Discussion #54 clarifies extra-file rules.
  * **Optional / Stretch:** NANDA Index listing; read-only MCP menu facade (post-MVP only).
  * **Monitor Only / Reject:** Monitor WebMCP (Chrome 146 preview); reject x402 payment rails, coded-tool bundles, and runtime manifest signing for MVP.
* **Alternatives:** Publish `/.well-known/agent-card.json` unconditionally; build a server-side MCP facade or x402 payment demo.
* **Rationale:** Protects Stage One pass/fail conformance against strict validator edge cases while keeping optional discovery ready to toggle on in seconds if organizers confirm support.
* **Consequences:** *Positive:* Zero unverified Stage One validation risk. *Negative:* A2A Agent Card discovery omitted from live origins unless Discussion #54 confirms acceptance.
* **Evidence:** MVP Profile 0.2 §§3.3, 7 (`E2`, `E13`–`E15`); GitHub Discussion #54.
* **Validation Requirements:** Monitor Discussion #54 prior to final submission; archive all 7 MVP Profile §6 check outputs in `/docs/conformance/`.
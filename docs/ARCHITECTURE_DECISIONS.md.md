# Architecture Decisions & Pattern Evaluation: MarrowDash

**File Path:** `architecture/ARCHITECTURE_DECISIONS.md`  
**Conformance Baseline:** Open Agentic Web MVP Profile 0.2 (tag `0.1.0`, commit `e4a8727`), maintained 0.3-compatible  
**Reference Documents:** `architecture/SYSTEM_OVERVIEW.md`, `architecture/SYSTEM_ARCHITECTURE.md`, Phase 1 Forensic Analysis & ADR (`cognizant-ai-labs/agentic-web` at HEAD `d67755e`)  
**Governing Principle:** Apply only the architectural patterns that solve verified conformance, security, and testability problems within a 48-day hackathon MVP; explicitly reject enterprise patterns that introduce unnecessary complexity.

---

## 1. Pattern Evaluation Summary

MarrowDash operates under a strict environmental constraint: **everything that interoperates is a static HTTPS file, and everything that executes runs inside the visitor's browser tab** (MVP Profile 0.2 §1, §3.2). Standard server-side architecture patterns must therefore be evaluated critically rather than applied dogmatically.

| Architectural Layer | Selected Pattern | Rejected Alternatives | Primary Justification |
| :--- | :--- | :--- | :--- |
| **System / Macro Style** | **Static Multi-Origin Federated (Fetch-and-Run-Locally)** | Hybrid Browser-Backend (FastAPI + DB); Server-Side A2A Orchestrator; Single-Site Vertical Demo | Required for Stage One MVP Profile 0.2 conformance; removes server attack surface; proves live 3-origin interop. |
| **Internal Code Structure** | **Lightweight Hexagonal Architecture (Ports & Adapters)** | Full 4-Layer Clean Architecture; Direct DOM/Runtime Coupling | Isolates pure business rules (pricing, zones, cart validation, state transitions) for fast Node unit testing without Clean Architecture boilerplate. |
| **Domain Modeling** | **Strategic DDD (Bounded Contexts + Published Language / ACL)** | Full Tactical DDD (Aggregates, Repositories, Event Sourcing, CQRS) | Maps naturally to independent static origins sharing the 5-schema Order-Envelope contract while avoiding persistence/event-sourcing over-engineering. |
| **Cross-Origin Transport** | **Origin-Isolated Bridge (Read Iframe + Top-Level Write Window)** | Custom JSON-RPC/A2A Transport; Mandatory Backend MCP Server | Already implemented and test-verified (`L11`, `C9–C11`) in `nsdeploy`; guarantees zero PII in bridge arguments and model prompts. |
| **Failure & Write Safety** | **Explicit Finite State Machine + Non-Retrying Reconciliation** | Automatic Write Retries; Simulated Server Two-Phase Commit; Backend Circuit Breakers | Enforces MVP Profile §3.1 ("never autonomously repeat a write whose outcome is unknown") honestly in a static browser environment. |
| **Runtime Strategy** | **Verbatim Reference Runtime Reuse + Isolated Upstreamable Patch** | Custom Runtime Fork; Unpatched Ignored Hang Risk | Preserves `L8` byte-for-byte conformance while addressing the documented `remote.js` no-timeout defect via an isolated patch/PR. |

---

## 2. Detailed Pattern Evaluations & Trade-Offs

### 2.1 Macro Architecture Style: Static Multi-Origin Federated vs. Hybrid Backend

* **Selected Pattern — Static Multi-Origin Federated (Fetch-and-Run-Locally):** Three independently hosted static HTTPS origins (`little-oven` on GitHub Pages, `kestrel-express` on Cloudflare Pages, `pelicar-deliveries` on a second GitHub Pages org) publish `agent-manifest.json`, resolved `*.network.json`, `links.json`, and `bridge/` assets with CORS headers. All execution runs in the visitor's browser tab via copied `nsdeploy` runtime files using visitor-supplied keys (BYOK) or hosted Otari.
* **Trade-Offs Accepted:**
  * *Pros:* Zero server infrastructure cost, zero server-side SSRF or credential-custody surface, native Stage One conformance, and immediate proof of cross-origin operational independence.
  * *Cons:* Order ledgers are tab/browser-scoped (no cross-session multi-user database), durable/background tasks are unavailable (explicitly out of MVP Profile §1.1 scope), and browser third-party storage partitioning constrains cross-origin status reads after top-level writes.
* **Why Rejected Alternatives Were Discarded:**
  * **Hybrid Browser-Backend (Python/FastAPI Worker + PostgreSQL + OAuth 2.1 OBO):** Proposed in one corpus report that lacked direct access to `cognizant-ai-labs/agentic-web` source code. Rejected because it contradicts MVP Profile 0.2's no-server conformance model, requires managing serverless IAM/circuit breakers/databases within a 48-day window, and solves server-side persistence that is out of MVP scope.
  * **Server-Side A2A Coordinator:** Rejected because A2A remote execution is explicitly optional in spec §3.3/§7 and not consumed by the reference `nsDeploy` loader; only optional static `/.well-known/agent-card.json` publication is retained as a low-cost discovery option.

---

### 2.2 Internal Code Organization: Lightweight Hexagonal (Ports & Adapters) vs. Clean Architecture

* **Selected Pattern — Lightweight Hexagonal Architecture (Ports & Adapters):**
  * **Domain Core (Technology-Agnostic):** Pure ES module functions for menu/cart state calculations (`cart_version` checks), courier zone coverage and pricing logic, quote expiration checks, and order-envelope validation. Zero DOM, `window`, `fetch`, or `nsdeploy` dependencies.
  * **Ports (Explicit Contracts):** The five Order-Envelope JSON Schemas (`quote.request`, `quote.offer`, `order.request`, `order.receipt`, `order.status`), local `website_*` action contracts, and the runtime's bridge/LLM interfaces.
  * **Adapters (Thin Implementations):**
    * `little-oven/restaurant-actions.js` — adapts domain cart/checkout rules to DOM mutations and site-owned confirmation dialogs.
    * `courier/bridge/bridge-actions.js` — adapts pure zone/pricing domain functions to cross-origin iframe reads.
    * `courier/bridge/write-window.js` — adapts order confirmation to the courier-owned browser window and local order store.
    * `tests/adversarial/*` and `tests/linking/*` — swap live routers and peers with scripted-model and malicious-peer test adapters in Node (`node --test`).
* **Why This Fits:** Mirrors the exact testability pattern already proven in `examples/guesthouse_agentified` (34 passing Node tests with a scripted model and no API key) and `examples/pizza_restaurant_agentified` (8 passing tests).
* **Rejected Alternative — Full 4-Layer Clean Architecture:**
  * *Reason for Rejection:* Implementing separate `Entities`, `Use Cases`, `Presenters`, `Gateways`, `DTO Mappers`, and `Repository` abstractions for static menus and in-memory order ledgers is textbook **over-engineering for simple static/CRUD state**. It adds file proliferation and indirection without improving browser conformance, security, or demo quality.
* **Rejected Alternative — Direct DOM/Runtime Coupling (Fat Controllers/Actions):**
  * *Reason for Rejection:* Mixing pricing logic, schema validation, and DOM/window manipulation inside a single script makes Node-based unit and adversarial testing brittle and encourages silent schema failures.

---

### 2.3 Domain Modeling: Strategic DDD vs. Full Tactical DDD

* **Selected Pattern — Strategic DDD (Bounded Contexts + Published Language / Anti-Corruption Layer) + Lightweight Value Objects:**
  * **Bounded Contexts:** Each static website (`little-oven`, `kestrel-express`, `pelicar-deliveries`) is an autonomous bounded context with its own ubiquitous language, pricing rules, and internal agent topology (minimal single-agent vs. specialist multi-agent).
  * **Published Language & Anti-Corruption Layer (ACL):** The five Order-Envelope JSON Schemas act as the explicit boundary contract between bounded contexts. Strict schema validation at every bridge entry point prevents malformed or malicious peer responses from corrupting internal state, and strict no-PII rules prevent personal data from crossing context boundaries into model prompts.
  * **Value Objects (Lightweight):** Monetary amounts use explicit `{ currency: "USD", price_minor: 599 }` integer minor units rather than floating-point numbers, avoiding rounding drift and currency ambiguity.
* **Rejected Alternative — Full Tactical DDD (Aggregates, Repositories, Domain Event Bus, Event Sourcing):**
  * *Reason for Rejection:* Without a persistent backend database or multi-user concurrency, implementing aggregate root reconstitution, repository interfaces, and event-sourced projections adds pure ceremonial complexity. The runtime's existing append-only trace bus (`trace.js`) already provides observable execution without custom event sourcing.

---

### 2.4 Cross-Origin Composition & Side-Effect Isolation: Native Bridge vs. Custom Protocols

* **Selected Pattern — Native `nsdeploy` Origin-Isolated Bridge (Read Iframe + Partner Write Window):**
  * **Reads (`effect: read`):** Executed in an origin-isolated iframe on the courier's domain with explicit `callerOrigins` allowlists (`L11`, `C9`).
  * **Writes (`effect: write`):** Executed in a courier-owned top-level browser window (`3-minute` timeout) where the visitor enters personal contact details directly and returns a reference-only `order_receipt` (`C10`, `C11`).
  * **Grounded CRUSE UI:** Quote comparison and selection happen inside structured CRUSE generative forms rather than unstructured chat text, preventing fabricated prices and enforcing explicit human approval.
* **Rejected Alternatives:**
  * **Custom JSON-RPC / Direct Fetch API Between Sites:** Rejected because static sites have no dynamic write endpoints, direct cross-origin POSTs bypass runtime consent/budget gates, and custom protocols violate the "no new transport" rule of MVP Profile 0.2.
  * **Mandatory Server-Side MCP Facade:** Rejected for MVP because static hosting provides no server (as documented in `examples/pizza_restaurant_agentified/agent-mcp.json`). Retained only as an optional post-MVP stretch goal for read-only menu access.

---

### 2.5 Reliability & Outcome Accuracy: Finite State Machine + Non-Retrying Reconciliation

* **Selected Pattern — Explicit Finite State Machine (FSM) with Spec §3.1 Reconciliation:**
  * States: `QuoteRequested → Quoted | NoProvider`, `Quoted → Accepted | Declined | Expired`, `Accepted → Confirming`, `Confirming → Confirmed | UnknownOutcome`, `UnknownOutcome → Reconciled`, `Confirmed → InFlight → Delivered | Reconciled`.
  * Once a write begins (`Confirming`), any timeout or closed window transitions to `UnknownOutcome`. The runtime **never** autonomously retries the write (`engine.js` `submitActions` keeps the submission key consumed); reconciliation occurs strictly via read-only status verification (and, when third-party storage partitioning isolates cross-origin iframes from top-level popup storage, via the courier's own `courier_contact` status page).
* **Rejected Alternatives:**
  * **Automatic Retry on Write Timeout:** Explicitly violates MVP Profile §3.1 ("unknown outcomes must never be reported as success, and the runtime must not autonomously repeat a write") and risks duplicate bookings.
  * **Simulated Server Two-Phase Commit (2PC):** Proposed in one corpus report; rejected because no server exists in static GitHub/Cloudflare Pages hosting to coordinate a commit protocol.

---

## 3. Architecture Decision Records (ADRs)

### ADR-001: Purely Static Multi-Origin Execution (MarrowDash) Over Hybrid Backend
* **Status:** Accepted (Preserved)
* **Context:** Challenge Stage One is a pass/fail gate against MVP Profile 0.2 (tag `0.1.0`, commit `e4a8727`), which specifies static publication and browser-side execution with no required application server.
* **Decision:** Build three independent static HTTPS origins (`little-oven`, `kestrel-express`, `pelicar-deliveries`) executing entirely in the visitor's browser tab.
* **Consequences:** Zero server maintenance, full Stage One compliance, and direct demonstration of cross-origin consent, budgets, and PII-safe writes. Accepts tab-scoped state and excludes durable/background tasks for MVP.

### ADR-002: Shared Order-Envelope Contract Over Native Bridge Actions
* **Status:** Accepted (Preserved)
* **Context:** Independent courier sites must interoperate with the restaurant site without inventing a custom transport protocol or sharing internal agent architectures.
* **Decision:** Publish five JSON Schemas (`quote.request`, `quote.offer`, `order.request`, `order.receipt`, `order.status`) riding inside native runtime-validated bridge action arguments and CRUSE structured outputs, strictly adhering to Neuro SAN's flat `type: "object"` + `properties` + `required` schema subset.
* **Consequences:** Enables any third-party courier to join the contract in under an hour and proves heterogeneous interop (single-agent Courier A vs. specialist-agent Courier B). Accepts convention-based versioning rather than runtime schema negotiation.

### ADR-003: Verbatim Runtime Reuse (`L8` Integrity) + Isolated Timeout/Cancel Hardening
* **Status:** Accepted (Refined)
* **Context:** `skills/agentify-website/runtime/` passes 105 automated tests, and `L8` verifies byte-for-byte runtime copies. However, `remote.js` sets no fetch timeout on partner files, creating a documented hang risk.
* **Decision:** Reuse the reference runtime byte-for-byte across all three origins without forking semantics. Isolate the `AbortController` timeout + turn-cancel hardening as a minimal, documented patch (prepared as an upstream PR to `cognizant-ai-labs/agentic-web`) rather than maintaining a custom runtime fork.
* **Consequences:** Eliminates conformance drift and contributes a high-value upstream PR under the Potential Impact judging criterion.

### ADR-004: Pragmatic Hexagonal + Strategic DDD Boundaries (No Over-Engineering)
* **Status:** Accepted
* **Context:** Need deterministic, keyless Node unit testing (`node --test`) for pricing, cart validation, and adversarial peers without slowing a 48-day static MVP with enterprise boilerplate.
* **Decision:** Separate pure domain logic (pricing, zones, cart state, schema validation) from thin DOM/bridge adapters (Lightweight Hexagonal) and treat each origin as a Bounded Context communicating via the Published Language Order-Envelope (Strategic DDD). Reject full 4-layer Clean Architecture, ORMs, Repositories, and Event Sourcing.
* **Consequences:** Fast iteration, clean unit/adversarial testability, and zero unnecessary abstractions.

### ADR-005: Standards Adoption & Deliberate MVP Exclusions
* **Status:** Accepted (Preserved)
* **Decision:**
  * **Adopt:** Open Agentic Web MVP Profile 0.2 (0.3-compatible), Neuro SAN HOCON/JSON, JSON Schema, MCP client (`mcp.js`), OAuth 2.0 + PKCE (`otari-connect.js` / `openrouter-connect.js`), hosted Otari default router.
  * **Adopt Optionally (Non-Blocking):** Static `/.well-known/agent-card.json` (A2A 1.0 discovery, gated until Discussion #54 clarifies extra-file validation) and NANDA Index listing.
  * **Monitor Only:** WebMCP (`navigator.modelContext`, Chrome 146 preview — not a standard).
  * **Reject for MVP:** x402 / ERC-8004 payment rails, coded-tool bundles (keep Web Worker sandbox closed), runtime manifest signature verification (NandaSeal already covers this).

---

## 4. Rejected Product & Scope Alternatives (Competitive & Scope Register)

Preserved from Phase 1 Forensic Analysis & ADR Table 10 to prevent scope creep:

| Rejected Alternative | Description | Reason for Rejection |
| :--- | :--- | :--- |
| **A2. Central Discovery Directory / Search Index** | Crawls manifests and answers "who can do X". | **Occupied:** Agent Atlas already ships this (directory + conformance + reachable-origin checks + MCP server) alongside NANDA Index. |
| **A3. Trust / Audit / Conformance Scanner** | Manifest signing, egress firewall, or 0.2 scanner. | **Occupied:** NandaSeal (ECDSA P-256), AegisWeave (15-check auditor), ScopeGate (egress firewall), Agent Customs, Agent Crash Test, and FactGate already cover this space; also risks colliding with an official organizer validator. |
| **A4. Server-Side Coordination + A2A Remote Agents** | Hosted orchestration, durable tasks, backend APIs. | **Fights Conformance:** Contradicts MVP Profile 0.2's static, browser-executed, no-server definition; heavier infrastructure and attack surface. |
| **A5. Single-Site Vertical Demo Only** | Agentified restaurant with simulated delivery (like shipped example). | **Under-Delivers:** Duplicates the repository's own pizza example; fails to demonstrate cross-origin composition, consent, and PII-safe writes. |
| **A6. Payments-Enabled Ordering (x402)** | Real money settlement or escrow between sites. | **Out of Scope:** Outside MVP Profile 0.2; introduces regulatory, fraud, and key-custody burdens incompatible with a 48-day MVP. |
| **A7. Generic Multi-Site Workflow DAG Composer** | Visual DAG builder chaining arbitrary networks. | **Occupied & Generic:** Occupied by MeshWeave Studio; weakens the "credible, specific case for a real problem" judging criterion. |

---

## 5. Evidence & Verification Traceability

* **Repository Execution Evidence:** `cognizant-ai-labs/agentic-web` at HEAD `d67755e` (105 passing Node tests, 0 failures across `tests/linking/linking.test.mjs`, `examples/guesthouse_agentified`, `examples/pizza_restaurant_agentified`; `build_network.mjs --check` clean).
* **Specification & Security Evidence:** `docs/worldwide_agentic_web_mvp_spec.md` at tag `0.1.0` (`e4a8727`, MVP Profile 0.2) vs. `d67755e` (editorial-only diff); `skills/agentify-website/SKILL.md`; `references/linking.md`; `runtime/engine.js`.
* **Competitive Field Evidence:** `docs/agentic_websites.md` (~20 live community agentic websites).
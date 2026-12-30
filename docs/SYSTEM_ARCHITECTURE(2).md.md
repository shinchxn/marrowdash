# System Architecture: MarrowDash (Open Agentic Web Reference)

**File Path:** `architecture/SYSTEM_ARCHITECTURE.md`  
**Conformance Baseline:** Open Agentic Web MVP Profile 0.2 (repository tag `0.1.0`, commit `e4a8727`, 6 Nov 2026), maintained 0.3-compatible  
**Official Repository:** `github.com/cognizant-ai-labs/agentic-web` (verified at HEAD `d67755e`)  
**Reference Runtime:** `skills/agentify-website/runtime/` (edited Apache-2.0 copy of `nsdeploy` at commit `53a787c`)  
**Submission Window:** 11 November 2026 (20:00 PT) – 11 January 2027 (08:00 PT) on `cognizant-agenticweb.devpost.com`

---

## 1. Architectural Goals & Decision Drivers

MarrowDash establishes a reference architecture for cross-site order-and-delivery coordination on the Open Agentic Web. Every architectural pattern and decision is anchored by five evidence-backed drivers from the challenge rules, `architecture/SYSTEM_OVERVIEW.md`, and repository forensic analysis:

1. **Stage One Conformance (Pass/Fail Gate):** Strictly conform to the pinned **MVP Profile 0.2** specification (`e4a8727` / tag `0.1.0`), publishing static, data-only JSON agent networks that execute in a standard web browser with no required server-side agent runtime.
2. **Stage Two Judging Alignment:** Equally weighted across **Technological Implementation** (effective reuse of the spec and runtime), **Design** (a coherent product experience using CRUSE structured forms, dialogs, and receipts rather than chat-only output), **Potential Impact** (reusable schemas, adversarial fixtures, and upstreamable patches), and **Quality of the Idea**.
3. **Competitive Differentiation:** Roughly twenty live community sites in `docs/agentic_websites.md` already cover directories, manifest signing, conformance/egress auditing, adversarial probing, and DAG workflow composers. MarrowDash targets the unshipped flagship commerce gap described in the repository README—multi-provider restaurant-to-delivery coordination—where the shipped pizza example stops at simulated delivery and marks its public MCP facade unavailable.
4. **Maximal Reuse Over Protocol Invention:** Direct execution of the repository's Node suites (105 passing tests, 0 failures across linking, guesthouse, and pizza examples) proves that the protocol, browser runtime, consent cards, budgets, and cross-origin bridge transport already exist and work.
5. **Simplicity & Schedule Discipline:** Sized cleanly for a ~48-day hackathon MVP without introducing enterprise boilerplate, unnecessary infrastructure, or speculative abstractions.

---

## 2. Architecture Pattern Evaluation, Trade-Offs & Justifications

MarrowDash operates under a strict environmental constraint: **everything that interoperates is a static HTTPS file, and everything that executes runs inside the visitor's browser tab** (MVP Profile 0.2 §1, §3.2). Candidate architecture patterns are therefore evaluated strictly against browser-native conformance, security, and testability rather than server-side defaults.

### 2.1 Pattern Selection Matrix

| Architectural Layer | Selected Pattern | Alternatives Compared | Justification |
| :--- | :--- | :--- | :--- |
| **Macro System Style** | **Static Multi-Origin Federated (Fetch-and-Run-Locally)** | Hybrid Browser-Backend (FastAPI + DB); Server-Side A2A Orchestrator; Single-Site Vertical Demo | Required for Stage One MVP Profile 0.2 conformance; removes server attack surface; proves live 3-origin interop. |
| **Internal Code Structure** | **Lightweight Hexagonal Architecture (Ports & Adapters)** | Full 4-Layer Clean Architecture; Direct DOM/Runtime Coupling | Isolates pure domain logic (pricing, zones, cart validation, state transitions) for fast keyless Node unit tests without Clean Architecture boilerplate. |
| **Domain Modeling** | **Strategic DDD (Bounded Contexts + Published Language / ACL) + Value Objects** | Full Tactical DDD (Aggregates, Repositories, Event Sourcing, CQRS) | Maps naturally to independent static origins communicating via the 5-schema Order-Envelope contract while avoiding persistence over-engineering. |
| **Cross-Origin Transport** | **Native Origin-Isolated Bridge (Read Iframe + Partner Write Window) + CRUSE** | Custom JSON-RPC/Direct Fetch; Mandatory Backend MCP Server | Already implemented and test-verified (`L11`, `C9–C11`) in `nsdeploy`; guarantees zero PII in bridge arguments and model prompts. |
| **Failure & Write Safety** | **Explicit Finite State Machine (FSM) + Spec §3.1 Non-Retrying Reconciliation** | Automatic Write Retries; Simulated Server Two-Phase Commit (2PC); Backend Circuit Breakers | Enforces MVP Profile §3.1 ("never autonomously repeat a write whose outcome is unknown") honestly in a static browser environment. |
| **Runtime Strategy** | **Verbatim Reference Runtime Reuse (`L8` Integrity) + Isolated Upstreamable Patch** | Custom Runtime Fork; Unpatched Ignored Hang Risk | Preserves byte-for-byte conformance while addressing the documented `remote.js` no-timeout defect via a scoped patch/PR. |

---

### 2.2 Macro Style: Static Multi-Origin Federated vs. Hybrid Browser-Backend

* **Selected Pattern:** Three independently hosted static HTTPS origins (`little-oven` on GitHub Pages, `kestrel-express` on Cloudflare Pages, `pelicar-deliveries` on a second GitHub Pages org) publish `agent-manifest.json`, resolved `*.network.json`, `links.json`, and `bridge/` assets with CORS headers. Cross-site composition uses **fetch-and-run-locally**: after visitor consent, the caller's runtime downloads a peer's static files over CORS GET and executes the peer's network locally inside the caller's tab on the visitor's active LLM router (BYOK or hosted Otari).
* **Trade-Offs:**
  * *Benefits:* Zero server infrastructure cost, zero server-side SSRF or credential-custody surface, native Stage One compliance, and genuine cross-origin operational independence.
  * *Costs:* Tab/browser-scoped state (no cross-session multi-user order database), no durable/background tasks (explicitly out of MVP Profile §1.1 scope), and browser third-party storage partitioning constraints on cross-origin reads after top-level writes.
* **Why Hybrid Browser-Backend Was Rejected:** One research report (*Architecting the Interoperable Agentic Web*, written without direct access to `cognizant-ai-labs/agentic-web` source code) proposed adding an ephemeral Python/FastAPI worker, PostgreSQL/Redis, and OAuth 2.1 OBO delegation. Direct inspection and execution of the repository proved this contradicts MVP Profile 0.2's no-server conformance model, adds unnecessary serverless/IAM complexity, and duplicates capabilities the shipped browser runtime and bridge transport already provide.

### 2.3 Internal Code Organization: Lightweight Hexagonal (Ports & Adapters) vs. Clean Architecture

* **Selected Pattern:** Keep a thin, dependency-free **Domain Core** inside each site's JavaScript modules, surrounded by explicit **Ports** (the five Order-Envelope JSON Schemas and local `website_*` contracts) and thin **Adapters**:
  * *Domain Core:* Pure ES module functions for menu/cart calculations, `cart_version` checks, courier zone coverage, deterministic pricing, quote expiry, and schema validation—zero DOM, `window`, or runtime dependencies.
  * *Driving/Driven Adapters:* `restaurant-actions.js` (DOM + site-owned confirmation dialog), `bridge/bridge-actions.js` (iframe reads), `bridge/write-window.js` (partner confirmation window + local order ledger), and Node test harnesses (`tests/linking/`, `tests/adversarial/`) that swap live routers and peers with scripted-model fixtures.
* **Trade-Offs:** Mirrors the exact testability model proven in `examples/guesthouse_agentified` (34 passing keyless Node tests) and `examples/pizza_restaurant_agentified` (8 passing tests), keeping file count low while enabling deterministic unit and adversarial testing.
* **Why Alternatives Were Rejected:**
  * *Full 4-Layer Clean Architecture:* Separate `Entities`, `Use Cases`, `Presenters`, `Gateways`, and `DTO Mappers` for static menus and in-memory ledgers is unnecessary boilerplate that slows iteration without improving security or conformance.
  * *Direct DOM/Runtime Coupling:* Embedding pricing and validation rules directly inside DOM handlers or UI callbacks prevents fast keyless Node unit testing and increases silent schema-failure risk.

### 2.4 Domain Modeling: Strategic DDD vs. Full Tactical DDD

* **Selected Pattern:** Apply **Strategic DDD** only where boundaries are real:
  * *Bounded Contexts:* Each static origin (`little-oven`, `kestrel-express`, `pelicar-deliveries`) is an autonomous bounded context owning its own pricing model, zone rules, and internal agent topology (single-agent vs. specialist multi-agent).
  * *Published Language & Anti-Corruption Layer (ACL):* The five Order-Envelope JSON Schemas define the explicit boundary contract. Strict schema validation at every bridge entry point acts as an ACL protecting each origin from malformed or malicious peer payloads, while strict no-PII rules block personal data from crossing context boundaries into prompts.
  * *Lightweight Value Objects:* Monetary amounts use integer minor units (`{ currency: "USD", price_minor: 599 }`) to avoid floating-point drift.
* **Why Full Tactical DDD Was Rejected:** Implementing Aggregates, Repository interfaces, Domain Event Buses, CQRS, or Event Sourcing without a backend database or multi-user concurrency adds pure ceremony. The runtime's existing trace bus (`trace.js`) already provides observable execution without custom event sourcing.

### 2.5 Cross-Origin Composition: Native Origin-Isolated Bridge + CRUSE vs. Custom RPC / Backend MCP

* **Selected Pattern:** Use `nsdeploy`'s native bridge transport (`action-transport.js`): origin-isolated iframes (`effect: read`, explicit `callerOrigins`) for coverage/quote/status reads (`L11`, `C9`), courier-owned browser windows (`3-minute` limit) for PII-safe irreversible writes (`C10`, `C11`), and CRUSE generative forms for grounded side-by-side quote comparison and approval.
* **Why Alternatives Were Rejected:**
  * *Custom JSON-RPC / Direct Cross-Origin Fetch:* Static sites have no dynamic write endpoints, direct cross-origin POSTs bypass runtime consent and budget gates, and inventing a new transport violates MVP Profile 0.2's core scope.
  * *Mandatory Server-Side MCP Facade:* Static hosting provides no server (explicitly noted in `examples/pizza_restaurant_agentified/agent-mcp.json`). Retained only as an optional post-MVP stretch goal for read-only menu reads.

### 2.6 Reliability & Write Safety: Explicit FSM + Spec §3.1 Reconciliation vs. Auto-Retries / 2PC

* **Selected Pattern:** Model the order lifecycle as a compact **Finite State Machine (FSM)** mapped directly to bridge actions. Once a write begins (`Confirming`), any timeout or closed window transitions to `UnknownOutcome`. The runtime **never** autonomously retries the write (`engine.js` `submitActions` keeps the submission key consumed); reconciliation uses read-only status checks (and, where browser storage partitioning isolates iframes from top-level popups, the courier's own `courier_contact` status page).
* **Why Alternatives Were Rejected:**
  * *Automatic Write Retries on Timeout:* Violates MVP Profile §3.1 ("unknown outcomes must never be reported as success, and the runtime must not autonomously repeat a write") and risks duplicate bookings.
  * *Simulated Server Two-Phase Commit (2PC):* Impossible without a coordinating server in a static GitHub/Cloudflare Pages deployment.

### 2.7 Runtime Strategy: Verbatim Reuse + Isolated Patch vs. Custom Fork

* **Selected Pattern:** Reuse `skills/agentify-website/runtime/` verbatim across all three origins (`L8` byte-integrity checked in CI). Address the documented `remote.js` missing-fetch-timeout defect via a minimal, isolated `AbortController` timeout + turn-cancel patch prepared as an upstream PR rather than forking runtime semantics.
* **Why Custom Runtime Fork Was Rejected:** Rebuilding or forking core orchestration, consent, or validation logic burns the 48-day schedule and introduces high Stage One conformance-drift risk.

---

## 3. Rejected Alternatives Register (Technical & Product Scope)

| Rejected Alternative | Category | Reason for Rejection |
| :--- | :--- | :--- |
| **Hybrid Browser + FastAPI Backend + PostgreSQL + OAuth OBO** | Technical Pattern | Fights MVP Profile 0.2's static, no-server mandate; proposed without direct repo inspection; adds unnecessary serverless/IAM complexity. |
| **Full 4-Layer Clean Architecture / Tactical DDD / Event Sourcing** | Technical Pattern | Over-engineering for static menus and tab-scoped ledgers; Lightweight Hexagonal + Strategic DDD achieves full testability with minimal code. |
| **Automatic Write Retries / Simulated Server 2PC** | Reliability Pattern | Auto-retrying unknown writes violates MVP Profile §3.1; 2PC has no server coordinator in static hosting. |
| **Custom Runtime Fork / Custom Transport Protocol** | Runtime / Protocol | Breaks `L8` byte parity, risks Stage One failure, and reinvents 105 tests' worth of working Apache-2.0 runtime plumbing. |
| **A2. Central Discovery Directory / Search Index** | Product Scope | Occupied by Agent Atlas (directory + conformance + reachable-origin checks + MCP) and NANDA Index. |
| **A3. Trust / Audit / Conformance Scanner** | Product Scope | Occupied by NandaSeal (ECDSA P-256), AegisWeave (15-check auditor), ScopeGate (egress firewall), Agent Customs, Agent Crash Test, and FactGate. |
| **A4. Server-Side Coordination + A2A Remote Agents** | Product Scope | Contradicts browser-executed static conformance; A2A remote execution is explicitly optional in spec §3.3/§7. |
| **A5. Single-Site Vertical Demo Only** | Product Scope | Duplicates `examples/pizza_restaurant_agentified`; fails to prove cross-origin, consented, PII-safe commerce composition. |
| **A6. Payments-Enabled Ordering (x402 / Escrow)** | Product Scope | Out of MVP Profile 0.2 scope; regulatory, fraud, and key-custody burdens incompatible with a 48-day MVP. |
| **A7. Generic Multi-Site Workflow DAG Composer** | Product Scope | Occupied by MeshWeave Studio; weakens the "credible, specific case for a real problem" judging criterion. |

---

## 4. System Boundaries & Actors

### 4.1 System Boundaries

* **Inside MVP Scope:** Three static HTTPS origins (`little-oven`, `kestrel-express`, `pelicar-deliveries`), copied `runtime/` bundles, the 5-schema Order-Envelope Toolkit, adversarial peer test fixtures, isolated timeout/cancel patch/PR, CI + headless Chrome verification, archived §6 conformance pack, and `< 2-minute` demo video.
* **Outside MVP Scope:** Application servers, persistent databases, payment rails (x402), durable/background/scheduled tasks (spec §1.1), coded-tool bundles (Web Worker sandbox stays closed), runtime manifest signing, custom registries, mobile layouts, and non-English i18n.

### 4.2 Actors & Trust Posture

| Actor | Type | Responsibilities & Trust Posture |
| :--- | :--- | :--- |
| **Visitor (Customer / Reviewer / Judge)** | Human | Chats on `little-oven`, configures BYOK or uses hosted Otari/OpenRouter, explicitly approves/declines consent cards, selects a courier via CRUSE, and types personal contact details directly inside the chosen courier's write window. |
| **Restaurant Publisher (`little-oven`)** | Caller Site Owner | Hosts restaurant UI, local `website_*` menu/cart/checkout actions, static agent bundle, publisher-owned `links.json`, and fail-closed `allowed_peers` policy. |
| **Independent Courier Publishers (`kestrel-express`, `pelicar-deliveries`, Third Parties)** | Peer Site Owners | Host independent static HTTPS origins exposing shared order-envelope bridge reads and writes under distinct internal agent topologies. Treated as **untrusted inputs** by the caller runtime. |
| **LLM Router (`api.otari.ai` / OpenRouter)** | External Service | Sole external endpoint receiving visitor API keys (BYOK) or serving publisher-funded default inference (`alibaba/qwen3.8-flash` default on hosted Otari). |
| **Community Ecosystem & Registries (Optional)** | External Peers | Optional NANDA Index listing, plus unaffiliated community websites from `docs/agentic_websites.md` used for external-peer verification. |

---

## 5. End-to-End System Structure

### 5.1 System Context Diagram

```mermaid
flowchart LR
  VIS["Visitor<br>(customer / reviewer)"] --> UI["Restaurant site page<br>(HTML + site actions)"]
  UI --> RT["Browser runtime<br>(nsdeploy engine + runner)"]
  RT -->|model calls,<br>visitor key only| RTR["LLM router<br>(Otari / OpenRouter, BYOK)"]
  RT -->|consent card,<br>then manifest fetch| PEER["Delivery provider sites<br>(agent-manifest + network.json)"]
  PEER -->|bridge frame,<br>shared reads| BACT["Partner bridge actions<br>(reads / write windows)"]
  RT -.->|optional listing<br>and verification| NANDA["NANDA index<br>(agent registry)"]
  RT -.->|optional stretch<br>tools and data| MCP["MCP server<br>(typed capabilities)"]

  subgraph BORDER["Trust boundaries"]
    TB1["Consent card gates every<br>third-party origin contact"]
    TB2["Visitor key never leaves<br>the browser, except to router"]
  end

  RT --- TB1
  RT --- TB2
```
*(Preserved from Phase 1 Forensic Analysis & ADR Figure 1.)*

### 5.2 Cross-Site Coordination Flow

```mermaid
sequenceDiagram
  actor VIS as Visitor
  participant RT as Caller Runtime (little-oven)
  participant CC as Consent Card
  participant PEER as Peer Static Files (CORS GET)
  participant PNET as Peer Network (runs in caller tab)
  participant BR as Peer Bridge (iframe / write window)
  participant RTR as LLM Router (visitor key only)

  VIS->>RT: Request delivery quotes for order
  RT->>CC: Show partner label, host, first 140 chars of request
  alt Visitor Declines
    VIS->>CC: Decline
    CC-->>RT: Abort (zero HTTP traffic sent to peer)
  else Visitor Allows
    VIS->>CC: Allow
    RT->>PEER: CORS GET agent-manifest.json, *.network.json, links.json
    RT->>PNET: Instantiate peer front agent locally
    PNET->>BR: Shared bridge read (get_delivery_coverage / get_delivery_quote)
    BR-->>PNET: Grounded quote_offer (price, ETA, constraints)
    PNET->>RTR: Model calls (visitor key only)
    PNET-->>RT: Structured quote answer
    RT->>VIS: Render side-by-side CRUSE choice form
    VIS->>RT: Approve selected courier
    RT->>BR: Shared bridge write (request_delivery)
    BR-->>VIS: Open write window on courier origin (3-min limit)
    VIS->>BR: Type contact details directly & Confirm
    BR-->>RT: Reference-only order_receipt (order_ref, status, courier_contact; zero PII)
    RT-->>VIS: Display receipt & support read-only status check
  end
```
*(Preserved from Phase 1 Forensic Analysis & ADR Figure 2.)*

### 5.3 Order Lifecycle & Unknown-Outcome Reconciliation State Machine

```mermaid
stateDiagram-v2
  [*] --> QuoteRequested: delivery requested
  QuoteRequested --> Quoted: bridge reads return quote_offer[]
  QuoteRequested --> NoProvider: all couriers declined or unreachable
  Quoted --> Declined: visitor declines options
  Quoted --> Expired: valid_until elapsed
  Expired --> QuoteRequested: new quote requested
  Quoted --> Accepted: visitor approves via CRUSE
  Accepted --> Confirming: courier write window opened
  Confirming --> Confirmed: receipt returned with order_ref
  Confirming --> UnknownOutcome: timeout or window closed
  UnknownOutcome --> Reconciled: read-only status check (NEVER auto-retry write)
  Confirmed --> InFlight: dispatch progresses
  InFlight --> Delivered: status read confirms
  InFlight --> Reconciled: status mismatch
  Delivered --> [*]
  Reconciled --> [*]
  Declined --> [*]
  NoProvider --> [*]
```

---

## 6. Major Subsystems & Order-Envelope Data Contracts

### 6.1 Subsystem Responsibilities & Reuse Matrix

| Subsystem | Origin / Location | Responsibilities (Hexagonal Role) | Build vs. Reuse |
| :--- | :--- | :--- | :--- |
| **1. Restaurant Subsystem (`little-oven`)** | Static Origin 1 (GitHub Pages) | Menu/cart domain logic + `website_*` DOM adapters (`cart_version` check & confirmation dialog), delivery sub-flow calling both couriers, CRUSE comparison, write-window launch, receipt & status display. | **Adapt** `examples/pizza_restaurant_agentified`. |
| **2. Courier A Subsystem (`kestrel-express`)** | Static Origin 2 (Cloudflare Pages) | Minimal single-agent network + pure zone/pricing domain module + bridge read/write adapters with styled confirmation window and bridge-window order ledger. | **Build new**, modeled on `examples/guesthouse_agentified`. |
| **3. Courier B Subsystem (`pelicar-deliveries`)** | Static Origin 3 (Separate GitHub Pages org) | Specialist multi-agent network (dispatch → coverage + pricing) exposing the exact same bridge contract with an independent pricing model. | **Build new** (proves independent internal designs). |
| **4. Browser Runtime Subsystem (`runtime/`)** | Copied into all 3 origins | Validation gate, ReAct loop, budgets, consent cards, CRUSE renderer, BYOK/OAuth2+PKCE, `sly_data` redaction, trace bus, and bridge transport. | **Reuse byte-for-byte** from `skills/agentify-website/runtime/`. |
| **5. Order-Envelope Toolkit & Hardening Patch** | `/schemas`, `/tests/adversarial`, `/patches` | Five JSON Schemas (Published Language), `partner_rules` templates, adversarial fixtures (injection, lying-quote, hung peer), `< 1-hour` onboarding guide, and upstreamable timeout/cancel patch. | **Build new** (targets Potential Impact). |
| **6. Build, CI & Verification Subsystem** | GitHub Actions + Node 22+ scripts | Runs `build_network.mjs --check`, `check_partner.mjs`, Node linking (`L1–L11`), site, and adversarial suites, `L8` byte-integrity checks, headless Chrome (`C1–C11`), and nightly CORS smoke tests. | **Reuse & extend** `skills/agentify-website/scripts/` and `tests/linking/`. |

### 6.2 Shared Order-Envelope Contract (Published Language — 5 JSON Schemas)

The five schemas ride inside native runtime-validated bridge action arguments and CRUSE outputs—introducing zero new transport protocols:

1. **`quote.request` (No PII):** `{ pickup, dropoff, ready_at (ISO-8601), window (ISO-8601), items: [{ name, qty }], notes (no PII) }`
2. **`quote.offer`:** `{ courier (network URL), currency (ISO-4217), price_minor (int), eta_minutes (int), window (ISO-8601), valid_until (ISO-8601), constraints: [string] }`
3. **`order.request` (No PII):** `{ quote_ref, pickup, dropoff_zone (no street address), contact_mode: "visitor-types-in-window", items }`
4. **`order.receipt` (Reference-Only, No PII):** `{ order_ref, status: "confirmed" | "declined" | "cancelled", accepted_window (ISO-8601), courier_contact (courier-owned URL) }`
5. **`order.status`:** `{ order_ref, state: "confirmed" | "in_transit" | "delivered" | "not_found", as_of (ISO-8601) }`

* **Grounded Pricing Guardrail:** Restaurant instructions forbid fabricating or modifying prices or ETAs; every displayed figure must come verbatim from a `quote.offer` bridge read.

---

## 7. Deployment Model

```mermaid
flowchart TB
  subgraph HOSTING["Static HTTPS hosting (CORS on public files)"]
    S1["little-oven (GitHub Pages)<br>manifest + network.json<br>links.json + bridge/ + runtime/"]
    S2["kestrel-express (Cloudflare Pages)<br>manifest + network.json<br>bridge reads + write window + runtime/"]
    S3["pelicar-deliveries (GitHub Pages)<br>manifest + network.json<br>bridge reads + write window + runtime/"]
    S4["Optional stretch: read-only MCP facade<br>(same-origin server, NOT MVP)"]
  end

  subgraph BROWSER["Visitor browser (single tab)"]
    RUN["Copied runtime/<br>engine + runner + ui + bridge transport"]
    KEY["BYOK profile<br>origin-scoped browser storage"]
  end

  subgraph EXT["External services"]
    OT["Hosted Otari router<br>api.otari.ai (CORS allowed)"]
    OR["OpenRouter (BYOK alternative)"]
    NANDA["NANDA Index listing<br>(optional discovery)"]
  end

  S1 --> RUN
  S2 --> RUN
  S3 --> RUN
  S4 -.-> RUN
  RUN --> KEY
  RUN -->|HTTPS model calls| OT
  RUN -.->|HTTPS model calls| OR
  RUN -.-> NANDA
```
*(Adapted from Phase 1 Forensic Analysis & ADR Figure 3.)*

* **Deliberately Distinct Providers:** Hosting across GitHub Pages and Cloudflare Pages demonstrates real cross-origin operational independence.
* **Header & Framing Parity:** Production static host headers mirror `scripts/serve_site.mjs`—returning CORS headers on public JSON artifacts and allowing authorized framing on `bridge/` pages.
* **Local Development Caveat:** Because BYOK profiles mirror into a shared cookie on loopback hosts (`linking.md`, case `C7`), local multi-site testing uses three distinct loopback hostnames and low-limit keys.

---

## 8. Security Architecture, Execution Budgets & Observability

### 8.1 Seven Enforced Security Boundaries (Testable Invariants)
1. **Consent-First:** Zero HTTP traffic to any peer origin before explicit visitor approval; declining sends nothing (`L1`, `C1`).
2. **Fail-Closed Origin Policy:** `peer_policy` defaults to closed with per-hop `allowed_peers` enforcement (`L7`, `L10`).
3. **Credential Isolation:** Visitor API keys remain browser-confined and attach only to requests to the selected LLM router—never in peer headers, URLs, prompts, or traces (`L1`, `L3`, `C3`).
4. **PII & Private-Context Isolation:** `sly_data` is deny-by-default across origins and redacted via `redactSlyData`; zero visitor PII enters bridge arguments or model prompts (`C10`, `C11`).
5. **Runtime-Owned Confirmation:** External agent text can never authorize a write; only visitor interaction with CRUSE cards and courier write windows binds proposal ID, origin, arguments, and receipt (`submitActions`).
6. **Accurate Outcome Reporting & No Silent Failure:** Declines, refusals, over-budget skips, and unknown outcomes surface visibly in chat and trace; unknown writes are never auto-retried (Spec §3.1).
7. **Closed Code Sandbox:** Zero coded-tool bundles ship in MVP, keeping arbitrary peer code execution disabled by construction.

### 8.2 Hard Runtime Budgets (`engine.js` `_makeCtx`)
* **Peer Calls:** Max `4` partner calls/message; max `1` call per unique partner (`L6`).
* **Agent & Step Limits:** Max `24` total agent calls; `12` default steps/agent; nesting depth `5`; cycle detection fails closed.
* **Timeouts & Economics:** `90 s` elapsed deadline (checked at call start); `3-minute` write-window timeout; observed partner call cost ≈ `2,500` tokens.

### 8.3 Observability
The runtime trace bus (`trace.js`) and Agents Panel (`ui.js`) record contacted origins, consent decisions, tool calls (with redacted `sly_data`), HTTP status codes on provider errors, and receipts without ever logging API keys or visitor PII. Nightly GitHub Actions smoke tests verify live HTTPS/CORS reachability across all three origins.

---

## 9. Architecture Decision Records (Summary)

| ADR | Decision | Rationale & Accepted Trade-Offs |
| :--- | :--- | :--- |
| **ADR-001** | **Static Multi-Origin Federated Execution** (rejects Hybrid FastAPI/DB backend). | Strictly honors MVP Profile 0.2 §3.2; eliminates backend attack surface; verified by 105 repo tests. *Trade-off:* Tab-scoped state only; no durable order DB in MVP. |
| **ADR-002** | **5-Schema Order-Envelope Contract over Native Bridge Actions + CRUSE.** | Zero transport protocol invention; runtime-validated schemas; PII stays inside courier write windows; `< 1-hour` third-party onboarding. *Trade-off:* Convention-based versioning. |
| **ADR-003** | **Verbatim `runtime/` Reuse (`L8` Integrity) + Isolated Timeout/Cancel Hardening.** | Preserves Stage One conformance while addressing the documented `remote.js` no-timeout hang risk via an upstreamable PR. |
| **ADR-004** | **Lightweight Hexagonal + Strategic DDD Boundaries.** | Isolates pure domain logic for keyless Node tests and enforces clean context boundaries without Clean Architecture or Event Sourcing boilerplate. |
| **ADR-005** | **Standards Adoption:** MVP Profile 0.2, Neuro SAN HOCON/JSON, JSON Schema, MCP client, OAuth 2.0 + PKCE (Otari/OpenRouter); optional static A2A Agent Card & NANDA Index; monitor WebMCP; reject x402. | Maximizes interop without taking dependencies on unstandardized drafts or non-MVP payment rails. |

---

## 10. Assumptions, Constraints & Unresolved Questions

### Assumptions & Known Runtime Constraints
* **Pinned Specification Assumption:** Tag `0.1.0` (`e4a8727`, MVP Profile 0.2) governs per DevPost cutoff rules; outputs remain 0.3-compatible because the 0.2→0.3 diff is editorial-only.
* **Known Runtime Sharp Edges (`linking.md` & `SKILL.md`):** (1) `remote.js` sets no fetch timeout on partner files and `90 s` is checked only at call start; (2) caller-page write actions run without a runtime-owned visitor-first dialog (mitigated by site-owned confirmation dialogs); (3) consent cards preview only the first `140` characters; (4) every agent in a network sees every `website_*` tool of that network.

### Unresolved Questions
1. **Organizer Spec & Validator Clarifications (Discussion #54):** Whether Stage One validates strictly against 0.2 vs. 0.3, whether extra metadata files (like `/.well-known/agent-card.json`) are ignored or rejected, and whether an official submission validator will ship remain unconfirmed.
2. **Runtime `link_slots` Validation Discrepancy (Discussion #44):** Differing `link_slots` handling between runtime validation entry points remains unconfirmed.
3. **Headless Chrome Cross-Origin Write Execution (`C1–C11`):** The 11-case headless Chrome suite (including live cross-origin bridge writes, PII isolation, and third-party storage behavior) has not yet been executed in our environment.
4. **Private-Context Destination Scoping Tests:** `redactSlyData` is confirmed in traces, but destination-network-identity scoping for `sly_data` lacks dedicated automated tests.
5. **Default Model Latency & Cost Benchmarks:** Multi-site tool-calling reliability and latency on the default hosted Otari model (`alibaba/qwen3.8-flash`) have not yet been empirically measured.

---

## 11. Verification Architecture (4-Layer Interoperability Proof)

1. **Layer 1 — Stage One Profile Checks (`/docs/conformance/`):** Scripted execution of all seven MVP Profile §6 checks against the three live HTTPS origins, plus `build_network.mjs --check` and `check_partner.mjs` outputs archived as evidence.
2. **Layer 2 — Node Linking & Adversarial Harness:** Borrowed `tests/linking/linking.test.mjs` (`L1–L11`), site action suites, and new adversarial fixtures (prompt-injection peer, lying-quote peer, hung peer, and non-retrying `UnknownOutcome` reconciliation).
3. **Layer 3 — Live Cross-Host Browser:** Headless Chrome assertions (`C1–C11` subset) across three distinct hostnames verifying iframe reads, write-window PII isolation, and zero key leakage.
4. **Layer 4 — Unaffiliated External Peer:** Live cross-origin read call involving at least one external community website from `docs/agentic_websites.md`.

---

## 12. Primary Evidence Sources Register

* **Challenge Rules & Official Repo:** DevPost Rules & Overview (`cognizant-agenticweb.devpost.com`); `cognizant-ai-labs/agentic-web` at tag `0.1.0` (`e4a8727`) and HEAD (`d67755e`); `docs/worldwide_agentic_web_mvp_spec.md`; `skills/agentify-website/SKILL.md`; `references/linking.md`; `runtime/engine.js` and `runtime/README.md`; executed Node suites (`tests/linking/linking.test.mjs`, `examples/guesthouse_agentified`, `examples/pizza_restaurant_agentified`, `build_network.mjs --check`); `docs/agentic_websites.md`.
* **External Standards:** MCP Spec `2025-11-25` (and `2026-07-28` RC); A2A Protocol `1.0` (Linux Foundation); WebMCP Chrome 146 preview (monitor-only); `nsdeploy` (`53a787c`); Neuro SAN HOCON; Mozilla Otari; NANDA Index.
* **Research Reports Reconciled:** Phase 1 Forensic Analysis & ADR (`Open_Agentic_Web_Challenge_Forensic_Analysis_and_ADR`), Executive Summary (`Executive Summary.pdf`), and Forensic Blueprint (`Architecting the Interoperable Agentic Web`, whose backend worker proposal was rejected against executed repository evidence).
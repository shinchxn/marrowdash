# System Architecture (Distributed Analysis Update): MarrowDash

**File Path:** `architecture/SYSTEM_ARCHITECTURE(updated).md`  
**Conformance Baseline:** Open Agentic Web MVP Profile 0.2 (tag `0.1.0`, commit `e4a8727`, 6 Nov 2026), maintained 0.3-compatible  
**Official Repository:** `github.com/cognizant-ai-labs/agentic-web` (verified at HEAD `d67755e`, 105 passing Node tests)  
**Reference Runtime:** `skills/agentify-website/runtime/` (`nsdeploy` commit `53a787c`, Apache-2.0)  
**Analysis Scope:** Distributed systems evaluation across origin boundaries, ownership, cross-origin communication, data consistency, concurrency, discovery, failure isolation, timeouts, idempotency, and operational complexity.

---

## 1. Distributed Architecture Verdict: Why Static Multi-Origin Beats Microservices

Applying the `@microservices-patterns` decision criteria (*"Do not use microservices when there is no operational support for distributed systems, or when distributed complexity is unnecessary"*) alongside Open Agentic Web MVP Profile 0.2 (§1, §3.2: *"no application server or dynamic discovery service is required"*) yields a clear verdict:

**Do NOT force a server-side microservices architecture.** MarrowDash is a **Static Multi-Origin Federated System** where independent organizations publish static HTTPS files and all distributed coordination executes inside the visitor's browser tab via **fetch-and-run-locally**.

### 1.1 Architectural Comparison: Simpler vs. Selected vs. Microservices

| Dimension | Option A: Single-Site Modular Monolith | Option B: Static Multi-Origin Federated (**Selected: MarrowDash**) | Option C: Backend Microservices / Hybrid FastAPI + Event Bus |
| :--- | :--- | :--- | :--- |
| **Deployment Units** | 1 static website (like `examples/pizza_restaurant_agentified`). | **3 independent static HTTPS origins** (GitHub Pages + Cloudflare Pages + 2nd GitHub Pages org). | Browser frontend + API Gateway + FastAPI workers + Kafka/SQS + PostgreSQL/Redis. |
| **Stage One Conformance (MVP 0.2)** | Passes, but under-demonstrates cross-origin composition. | **Full native conformance:** zero server-side agent code, HTTPS + CORS, BYOK isolation. | **Fights conformance:** introduces server-side orchestration and coded-tool bridges outside MVP Profile 0.2. |
| **Interoperability Proof** | Fails to prove cross-origin consent, per-hop `allowed_peers`, or PII-safe cross-site writes. | **Proves real 3-origin commerce interop** across independent owners and heterogeneous agent topologies. | Shifts interop from open browser standards into private backend APIs. |
| **Distributed Failure Modes** | Minimal (local DOM/LLM only). | Bounded browser-boundary risks (CORS, timeouts, storage partitioning, consent UX). | High (SSRF, OAuth OBO, distributed transactions, broker outages, DB failover, IAM). |
| **Operational Complexity & Cost** | Trivial (`$0/mo`). | **Very low (`$0/mo`):** static CDN hosting + GitHub Actions CI + nightly CORS smoke checks. | High (`$$/mo` + DevOps overhead); unsustainable for a 48-day hackathon MVP. |
| **Verdict** | **Rejected** (duplicates shipped pizza example). | **Accepted** (minimum complexity that proves true multi-origin agentic commerce). | **Rejected** (premature microservices; violates MVP Profile 0.2 no-server rule). |

---

## 2. Distributed System Topology & Origin Boundaries

### 2.1 Independent Website & Origin Boundaries (Focus Area 1)

Instead of network-segmented backend microservices behind an API Gateway, MarrowDash uses **Web Origins (`scheme + host + port`)** as hard security and ownership boundaries enforced natively by the browser's Same-Origin Policy (SOP), CORS, and `nsdeploy`'s `allowed_peers` policy:

* **Origin 1 — `little-oven` (Restaurant Caller, GitHub Pages):** Owns the visitor UI, menu/cart state, local `website_*` actions, CRUSE quote comparison, and the publisher-controlled `links.json` + `allowed_peers` allowlist.
* **Origin 2 — `kestrel-express` (Courier A, Cloudflare Pages):** Independently hosted minimal single-agent peer (`kestrel_dispatch`) with flat-rate + per-item pricing and its own bridge/write window.
* **Origin 3 — `pelicar-deliveries` (Courier B, Separate GitHub Pages Org):** Independently hosted specialist multi-agent peer (`pelicar_dispatch` → coverage + pricing) implementing the exact same external contract with an independent pricing model.
* **External Credentialed Boundary — LLM Router (`api.otari.ai` / OpenRouter):** The **only** external origin that ever receives visitor API keys (BYOK) or serves publisher-funded default inference (`alibaba/qwen3.8-flash`).

```mermaid
flowchart TB
  subgraph TAB["Visitor Browser Tab (Single Execution Process — Caller Origin: little-oven)"]
    UI["Little Oven UI + CRUSE Cards"]
    RT["Copied nsdeploy Runtime<br>(engine.js, runner.js, budgets, consent)"]
    L_ACT["Local Site Actions<br>(restaurant-actions.js)"]
    P_RUN["Local Peer Execution Contexts<br>(kestrel_dispatch & pelicar_dispatch)<br>No caller website_* tools"]

    UI <--> RT
    RT <--> L_ACT
    RT <--> P_RUN
  end

  subgraph O1["Origin 1: little-oven (GitHub Pages)"]
    S1["Static Bundle: manifest, network.json, links.json, runtime/"]
  end

  subgraph O2["Origin 2: kestrel-express (Cloudflare Pages)"]
    S2["Static Bundle: manifest, network.json, links.json"]
    B2_R["Bridge Iframe (Read-Only)<br>callerOrigins gated"]
    B2_W["Top-Level Write Window<br>(3-min limit, owns PII & ledger)"]
  end

  subgraph O3["Origin 3: pelicar-deliveries (GitHub Pages Org 2)"]
    S3["Static Bundle: manifest, network.json, links.json"]
    B3_R["Bridge Iframe (Read-Only)<br>callerOrigins gated"]
    B3_W["Top-Level Write Window<br>(3-min limit, owns PII & ledger)"]
  end

  subgraph EXT["External Services"]
    LLM["LLM Router (Otari / OpenRouter)<br>Sole recipient of Visitor API Key"]
    NANDA["NANDA Index (Optional Discovery)"]
  end

  S1 -->|Initial Load| TAB
  RT -->|Consent-gated CORS GET| S2
  RT -->|Consent-gated CORS GET| S3
  P_RUN -->|postMessage Read| B2_R
  P_RUN -->|postMessage Read| B3_R
  RT -->|Visitor-approved Write| B2_W
  RT -->|Visitor-approved Write| B3_W
  RT -->|HTTPS + Visitor Key ONLY| LLM
  RT -.->|Optional Lookup| NANDA
```

---

## 3. Service & Component Ownership (Focus Area 2)

MarrowDash maps the microservices principle of **Service Decomposition by Business Capability / Bounded Context** directly onto static website origins, without introducing server processes:

| Bounded Context / Origin | Owned Capabilities | Owned Artifacts & State | Explicitly NOT Owned |
| :--- | :--- | :--- | :--- |
| **`little-oven` (Restaurant)** | Menu catalog, cart lifecycle, local demo checkout, delivery quote orchestration, CRUSE comparison UX. | Menu/cart DOM state, `cart_version`, `little_oven.network.json`, `links.json`, `allowed_peers`. | Courier pricing rules, courier order ledgers, visitor street address/phone for delivery. |
| **`kestrel-express` (Courier A)** | Zone serviceability, flat-rate quoting, order acceptance, order status tracking. | `kestrel.network.json`, `bridge/` read/write pages, Kestrel browser `localStorage` order ledger, visitor delivery PII. | Restaurant menu/cart, Pelicar pricing, visitor LLM API keys. |
| **`pelicar-deliveries` (Courier B)** | Zone serviceability, dynamic/specialist quoting, order acceptance, order status tracking. | `pelicar.network.json` (multi-agent), `bridge/` read/write pages, Pelicar browser `localStorage` order ledger, visitor delivery PII. | Restaurant menu/cart, Kestrel pricing, visitor LLM API keys. |
| **Shared Order-Envelope Toolkit (`/schemas/`)** | Published Language contract (`quote.request`, `quote.offer`, `order.request`, `order.receipt`, `order.status`). | 5 versioned JSON Schemas, adversarial test fixtures, `< 1-hr` onboarding guide. | Runtime state or execution authority. |
| **Copied Runtime (`runtime/`)** | Validation gate, ReAct loop, consent cards, budget enforcement, bridge transport, CRUSE rendering. | Byte-identical copy of `skills/agentify-website/runtime/` on every origin (`L8` verified). | Business rules (kept strictly in site domain modules). |

---

## 4. Cross-Origin Communication Patterns (Focus Area 3)

Because there is no server-to-server mesh, traditional microservices transport patterns (gRPC, Kafka, RabbitMQ, API Gateway) do not apply. Instead, MarrowDash uses **three browser-native, consent-gated communication planes**:

| Plane | Direction & Transport | Auth / Policy Gate | Payload & Privacy Rule |
| :--- | :--- | :--- | :--- |
| **1. Control & Discovery Plane** | Caller Tab → Peer Origin via **HTTPS CORS GET** (`agent-manifest.json`, `*.network.json`, `links.json`). | `peer_policy: "closed"`, per-hop `allowed_peers`, exact network-name match, **Visitor Consent Card** before any HTTP request (`L1`, `L3`, `L7`, `L10`). | Public static JSON only. Zero `Authorization` headers, zero cookies, zero BYOK keys. |
| **2. Read Data Plane** | Local Peer Agent → Peer Origin via **Origin-Isolated Bridge Iframe** (`postMessage` via `action-transport.js`). | `effect: "read"`, per-action `callerOrigins` allowlist (`L11`, `C9`). | Strictly schema-validated JSON (`quote.request` → `quote.offer`; `{ order_ref }` → `order.status`). **Zero visitor PII.** |
| **3. Write Side-Effect Plane** | Visitor + Caller Runtime → Peer Origin via **Courier-Owned Top-Level Write Window** (`window.open` + `postMessage` receipt, `3-min` timeout). | Runtime-owned confirmation (`rememberActionPresentation` + `submitActions`), CRUSE user selection, explicit Confirm click inside courier window (`C10`, `C11`). | `order.request` carries `client_order_id`, `quote_ref`, `expected_price_minor`, `currency`, `dropoff_zone`, `items` (zero PII). Visitor types contact details directly in courier window; returns reference-only `order.receipt`. |

### End-to-End Cross-Origin Interaction Flow (Two-Turn Budget-Safe Sequence)

```mermaid
sequenceDiagram
  autonumber
  actor VIS as Visitor
  participant LO as little-oven Tab (Runtime + little_oven_host)
  participant CC as Consent Card
  participant KA as kestrel-express Origin (Cloudflare Pages)
  participant PB as pelicar-deliveries Origin (GitHub Pages)
  participant LLM as LLM Router (Visitor Key ONLY)

  Note over VIS,LLM: TURN 1 — Consented Multi-Origin Quote Comparison (Max 1 call per peer: L6)
  VIS->>LO: "Get delivery quotes for 2 Margheritas to Zone-B"
  LO->>CC: Show kestrel-express origin + <120-char request
  VIS->>CC: Allow
  LO->>KA: CORS GET manifest + kestrel.network.json + links.json
  LO->>KA: Bridge iframe read: get_delivery_quote (coverage + pricing)
  KA-->>LO: quote_offer (KES-Q-1, USD 799, 25 min)

  LO->>CC: Show pelicar-deliveries origin + <120-char request
  alt Visitor Declines Courier B
    VIS->>CC: Decline
    CC-->>LO: Abort (0 HTTP requests sent to pelicar-deliveries)
  else Visitor Allows Courier B
    VIS->>CC: Allow
    LO->>PB: CORS GET manifest + pelicar.network.json + links.json
    LO->>LLM: Run pelicar_dispatch + specialists locally (caller's key ONLY)
    LO->>PB: Bridge iframe read: get_delivery_quote
    PB-->>LO: quote_offer (PEL-Q-9, USD 650, 35 min)
  end

  LO-->>VIS: Render CRUSE side-by-side quote comparison card (verbatim prices)

  Note over VIS,LLM: TURN 2 — PII-Safe Cross-Origin Write & Spec §3.1 Reconciliation
  VIS->>LO: Approves Kestrel Express in CRUSE card
  LO->>KA: Open top-level Write Window: request_delivery(client_order_id, quote_ref, expected_price_minor: 799)
  VIS->>KA: Verifies $7.99, types street address & phone directly, clicks Confirm
  alt Receipt Returned Within 3 Minutes
    KA-->>LO: Reference-only order_receipt (order_ref: KES-8821, status: confirmed; 0 PII)
    LO-->>VIS: Displays order_ref KES-8821 + read-only status check
  else Timeout / Window Closed Before Receipt
    KA--xLO: UnknownOutcome (submission key consumed; 0 auto-retries)
    LO-->>VIS: Honest UnknownOutcome + top-level link courier_contact?client_order_id=...
  end
```

---

## 5. Data Ownership, Consistency & Storage Partitioning (Focus Area 4)

MarrowDash enforces the microservices **Database-Per-Service** principle as **Browser-Storage-Per-Origin**:

* **Zero Shared Database:** Each origin owns its own data strictly within its browser origin boundary. `little-oven` holds menu/cart state in page memory; each courier holds confirmed delivery orders and visitor contact details exclusively in its own origin's `localStorage`.
* **Eventual Consistency Across Origins:** There is no distributed lock or two-phase commit (2PC) between the restaurant and couriers. Consistency is achieved through immutable reference IDs (`quote_ref`, caller-generated `client_order_id`, courier-generated `order_ref`) and explicit state transitions.
* **Browser Third-Party Storage Partitioning (Critical Constraint):** Modern browsers (Chrome, Firefox, Safari) partition storage for cross-origin iframes (`(little-oven, kestrel-express)`) separately from top-level windows (`(kestrel-express, kestrel-express)`). Consequently:
  * A confirmed order written in Kestrel's top-level write window may be **invisible** to Kestrel's cross-origin bridge iframe during a subsequent `get_delivery_status` read.
  * **Architectural Resolution:** Happy-path receipts carry the confirmed `order_ref` and `status` directly back via `window.opener` `postMessage`. For `UnknownOutcome` recovery (where no receipt returned), reconciliation directs the visitor to the courier's **top-level status URL** (`courier_contact?client_order_id=...`), which runs in the courier's unpartitioned top-level storage context.
* **Private Context (`sly_data`) Isolation:** `sly_data` is deny-by-default across origins, bound to destination network identity, and scrubbed by `redactSlyData` in remote traces.

---

## 6. Distributed Execution & Concurrency Model (Focus Area 5)

Although artifacts are distributed across three origins, **execution is co-located in one browser tab's single-threaded JavaScript event loop** (with Web Worker sandboxing unused/closed in MVP):

* **Concurrency & Parallelism:** Multiple courier manifest fetches and bridge iframe reads can execute concurrently via `Promise` / async I/O without blocking the UI thread, while LLM calls serialize cleanly against the visitor's active router.
* **Hard Composition Budgets (`engine.js` `_makeCtx`):**
  * Max `4` remote peer calls per user message; max `1` call per unique partner (`L6`).
  * Max `24` total agent calls per turn; `12` default steps per agent (peers inherit caller's step limit and model).
  * Max nesting depth `5` with fail-closed cycle detection (`RemoteRegistry.checkCycle`).
  * `90 s` elapsed turn deadline (checked at call start); `180 s` (`3-minute`) shared write-window limit.
* **Optimistic Concurrency Control (Local Writes):** `little-oven`'s `website_checkout_demo_order` enforces a `cart_version` integer check, rejecting stale or racing checkout attempts with `STALE_CART_VERSION`.
* **Two-Turn Concurrency Discipline:** Because `L6` skips a second call to the same partner in one message, coverage validation is folded into `get_delivery_quote` (1 call per courier in Turn 1), and `request_delivery` executes in Turn 2 after CRUSE approval.

---

## 7. Service Discovery & Peer Communication (Focus Area 6)

* **Decentralized Static Discovery (No Central Registry Required):** A peer network is addressed by URL (`https://<origin>/<network_name>`), resolved by fetching `agent-manifest.json` at that origin, matching the exact `name`, and loading the referenced `.network.json` and `links.json`.
* **Fail-Closed Per-Hop Authorization:** `peer_policy` defaults to `"closed"`. Every hop enforces `allowed_peers` (`_assertAllowedPeer`, `L7`, `L10`), refusing unlisted origins and non-`http(s)` schemes.
* **Informed Consent Visibility:** Because the runtime's consent card previews only the first `140` characters of a peer request, `little_oven_host` formats every peer inquiry into a `< 120`-character plain-text summary so 100% of the request is visible before the visitor clicks Allow.
* **Optional External Discovery:** Static listing in **NANDA Index** is optional; `/.well-known/agent-card.json` (A2A 1.0) is gated behind a build flag pending organizer clarification on Discussion #54 (and is not consumed by the reference `nsDeploy` loader).

---

## 8. Failure Isolation, Network Partitions, Timeouts & Idempotency (Focus Areas 7–9)

*(Detailed failure matrix and recovery procedures are documented in `architecture/FAILURE_AND_RECOVERY.md`.)*

* **Failure Isolation (Browser Bulkheads):** Browser SOP + per-peer `try/catch` isolation + fail-closed `_compile()` validation ensure that an unreachable, CORS-blocked, invalid, or declined courier degrades gracefully to the remaining healthy courier without crashing `little-oven`.
* **Network Partitions & Timeouts:**
  * *Known Runtime Defect:* `remote.js` (`fetchManifest`/`fetchText`) sets **no fetch timeout**, and the `90 s` budget is checked only at call start—meaning an accepting-but-silent peer or stalled LLM fetch can freeze the tab until reload.
  * *Reconciled Mitigation:* Keep deployed `runtime/` **100% byte-identical** (`L8` green for Stage One conformance) while relying on fast-failing static CDNs (GitHub Pages / Cloudflare Pages) for live demo origins, and ship the full turn-level `AbortController` patch (`8 s` manifest fetch, `10 s` bridge read, LLM fetch abort + UI Cancel button) in `/patches/runtime-timeout-cancel.patch` and as an upstream PR.
* **Retry & Idempotency Policies (Why No Auto-Saga Compensation):**
  * **Reads (`get_delivery_quote`, `get_delivery_status`):** Idempotent; safe to re-run on a fresh user turn if transient network errors occur.
  * **Writes (`request_delivery`):** Strictly **zero autonomous retries** once opened (MVP Profile §3.1). `engine.js` `submitActions` marks the submission key consumed on attempt. Rather than a server-side Saga orchestrator with automatic compensating transactions, MarrowDash uses **explicit human-verified reconciliation** (`Confirming → UnknownOutcome → Reconciled` via `courier_contact?client_order_id=...`) and an optional explicit `cancel_delivery` write window.

---

## 9. Deployment & Operational Complexity (Focus Area 10)

* **Hosting Topology:** Three independent static HTTPS origins across two distinct CDN providers (**GitHub Pages** for `little-oven`, **Cloudflare Pages** for `kestrel-express`, **separate GitHub Pages org** for `pelicar-deliveries`).
* **Zero Server Ops:** No containers, Kubernetes, databases, secrets managers, or server-side TLS/IAM rotations. Inference cost is visitor-paid (BYOK) or covered by hosted Otari.
* **Header Parity & Drift Prevention:** Static host configs replicate `serve_site.mjs` headers (`Access-Control-Allow-Origin: *` on public JSON; no `X-Frame-Options: DENY` on `bridge/index.html`; `Cross-Origin-Opener-Policy: unsafe-none` on `write-window.html`).
* **Automated Operational Guardrails:**
  * Every push runs `build_network.mjs --check`, Node linking (`L1–L11`), site unit tests, adversarial suites, and `L8` runtime byte-integrity checks.
  * Nightly GitHub Actions cross-origin CORS smoke tests verify all live HTTPS JSON endpoints before judging.
  * Local multi-site development uses three distinct loopback hostnames (`127.0.0.1`, `127.0.0.2`, `127.0.0.3`) to prevent `C7` loopback BYOK cookie sharing.

---

## 10. Architectural Trade-Offs & Unresolved Risks

### 10.1 Accepted Trade-Offs
| Trade-Off | Benefit Gained | Accepted Limitation |
| :--- | :--- | :--- |
| **Static browser execution over backend microservices** | Zero server attack surface, `$0` hosting, native MVP Profile 0.2 conformance. | Tab-scoped state; no cross-session order DB, background tasks, or real payment rails. |
| **Byte-identical deployed `runtime/` (`L8`) over live local fork** | Eliminates Stage One conformance-validator hash-failure risk. | Live demo relies on CDN fast-fail rather than patched fetch aborts until upstream merges `/patches/`. |
| **Human reconciliation over automated Saga compensation** | Strictly obeys MVP Profile §3.1 (zero autonomous write retries) with no server orchestrator. | Visitor must click `courier_contact?client_order_id=...` if a write window drops mid-flight. |

### 10.2 Unresolved Risks
1. **Organizer Clarifications Pending (Discussions #54 & #44):** Official confirmation of 0.2 vs. 0.3 validation, extra metadata files (`/.well-known/agent-card.json`), official validator availability, and `link_slots` validation parity remains open.
2. **Unexecuted Headless Chrome Matrix (`C1–C11`):** Live cross-origin write windows, PII isolation assertions, and real Chrome third-party storage partitioning behavior must be verified in Layer 3 testing before filming.
3. **Default Model Latency & Tool Reliability (`alibaba/qwen3.8-flash`):** Unbenchmarked latency across multi-origin turns (especially `pelicar-deliveries` specialist delegation) could threaten the `90 s` budget; must be benchmarked early and simplified to 2 agents if needed.
4. **External Provider Availability:** Hosted Otari (`api.otari.ai`) or CDN outages during judging; mitigated by supporting OpenRouter BYOK fallback and nightly smoke checks.
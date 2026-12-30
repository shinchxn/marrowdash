# System Architecture: MarrowDash (Open Agentic Web Reference)

**File Path:** `architecture/SYSTEM_ARCHITECTURE.md` *(Canonical — supersedes `SYSTEM_ARCHITECTURE(updated).md`)*  
**Conformance Baseline:** Open Agentic Web MVP Profile 0.2 (repository tag `0.1.0`, commit `e4a8727`, 6 Nov 2026), maintained 0.3-compatible  
**Official Repository:** `github.com/cognizant-ai-labs/agentic-web` (verified at HEAD `d67755e`, 105 passing Node tests)  
**Reference Runtime:** `skills/agentify-website/runtime/` (edited Apache-2.0 copy of `nsdeploy` at commit `53a787c`)  
**Submission Window:** 11 November 2026 (20:00 PT) – 11 January 2027 (08:00 PT) on `cognizant-agenticweb.devpost.com`

---

## 1. Architectural Goals & Decision Drivers

MarrowDash establishes a reference architecture for cross-site order-and-delivery coordination on the Open Agentic Web, anchored by five evidence-backed drivers:

1. **Stage One Conformance (Pass/Fail Gate):** Strictly conform to the pinned **MVP Profile 0.2** specification (`e4a8727` / tag `0.1.0`), publishing static, data-only JSON agent networks that execute in a standard web browser with no required server-side agent runtime.
2. **Stage Two Judging Alignment:** Equally weighted across **Technological Implementation**, **Design** (coherent product UX via CRUSE cards, dialogs, and receipts), **Potential Impact** (reusable schemas, adversarial fixtures, and upstreamable patches), and **Quality of the Idea**.
3. **Competitive Differentiation:** Roughly twenty live community sites in `docs/agentic_websites.md` already cover directories, manifest signing, conformance/egress auditing, adversarial probing, and DAG workflow composers. MarrowDash delivers the unshipped flagship commerce journey described in the repository README—multi-provider restaurant-to-delivery coordination.
4. **Maximal Reuse Over Protocol Invention:** Direct execution of the repository's Node suites (105 passing tests, 0 failures) proves the protocol, browser runtime, consent cards, budgets, and cross-origin bridge transport already exist and work.
5. **Simplicity & Schedule Discipline:** Sized cleanly for a ~48-day hackathon MVP without backend microservices, persistent databases, or unnecessary Clean Architecture boilerplate.

---

## 2. Selected Architecture Patterns & Rejected Alternatives

MarrowDash operates under MVP Profile 0.2's core constraint: **everything that interoperates is a static HTTPS file, and everything that executes runs inside the visitor's browser tab.** Full pattern rationale and formal ADRs (`ADR-001`–`ADR-008`) live in `architecture/ARCHITECTURE_DECISIONS.md`.

| Layer | Selected Pattern | Rejected Alternatives |
| :--- | :--- | :--- |
| **Macro System Style** | **Static Multi-Origin Federated (Fetch-and-Run-Locally)** (`ADR-001`) | Hybrid Browser-Backend (FastAPI + PostgreSQL + OAuth OBO); Server-Side A2A Orchestrator; Single-Site Vertical Demo. |
| **Internal Code Structure** | **Lightweight Hexagonal (Ports & Adapters)** (`ADR-004`) | Full 4-Layer Clean Architecture; Direct DOM/Runtime Coupling. |
| **Domain Modeling** | **Strategic DDD (Bounded Contexts + Published Language / ACL + Value Objects)** (`ADR-004`) | Full Tactical DDD (Aggregates, Repositories, Event Sourcing, CQRS). |
| **Cross-Origin Transport** | **Native Origin-Isolated Bridge (Read Iframe + Top-Level Write Window) + CRUSE** (`ADR-002`) | Custom JSON-RPC/Direct Fetch; Mandatory Backend MCP Server. |
| **Agent Topologies** | **Minimal Heterogeneous Networks:** 1-agent caller (`little-oven`), 1-agent Courier A (`kestrel-express`), 2-agent Courier B (`pelicar-deliveries`) (`ADR-007`) | 2-agent caller (no `website_*` isolation per `SKILL.md`); 3-agent Courier B (excess Turn 1 latency). |
| **Failure & Write Safety** | **Explicit FSM + Spec §3.1 Non-Retrying Reconciliation** (`ADR-005`) | Automatic Write Retries; Simulated Server Two-Phase Commit; Backend Circuit Breakers. |
| **Runtime Strategy** | **100% Byte-Identical Deployed `runtime/` (`L8` Green) + Isolated `/patches/` PR** (`ADR-003`) | Live local runtime fork (Stage One hash risk); ignoring `remote.js` hang defect. |

---

## 3. System Boundaries & Actors

* **Inside MVP Scope:** Three static HTTPS origins (`little-oven`, `kestrel-express`, `pelicar-deliveries`), byte-identical `runtime/` bundles, the 5-schema Order-Envelope Toolkit (`/schemas/v1/`), 4 canonical bridge actions, adversarial peer test fixtures, isolated timeout/cancel patch PR (`/patches/`), CI + headless Chrome verification, archived §6 conformance pack, and `< 2-minute` demo video.
* **Outside MVP Scope:** Application servers, persistent databases, payment rails (x402), durable/background/scheduled tasks (spec §1.1), coded-tool bundles (Web Worker sandbox stays closed), runtime manifest signing, custom registries, mobile layouts, and non-English i18n.

| Actor | Type | Responsibilities & Trust Posture |
| :--- | :--- | :--- |
| **Visitor (Customer / Reviewer / Judge)** | Human | Chats on `little-oven`, configures BYOK or uses hosted Otari/OpenRouter, explicitly approves/declines consent cards, selects a courier via CRUSE, and types personal contact details directly inside the chosen courier's write window. |
| **Restaurant Publisher (`little-oven`)** | Caller Site Owner | Hosts restaurant UI, local `website_*` menu/cart/checkout actions, static agent bundle, publisher-owned `links.json`, and fail-closed `allowed_peers` policy. |
| **Courier Publishers (`kestrel-express`, `pelicar-deliveries`, Third Parties)** | Peer Site Owners | Host independent static HTTPS origins exposing the 4 canonical order-envelope bridge actions under distinct internal agent topologies. Treated as **untrusted inputs** by the caller runtime. |
| **LLM Router (`api.otari.ai` / OpenRouter)** | External Service | Sole external endpoint receiving visitor API keys (BYOK) or serving hosted default inference (`alibaba/qwen3.8-flash`). |
| **Community Ecosystem & Registries (Optional)** | External Peers | Optional NANDA Index listing; unaffiliated community site from `docs/agentic_websites.md` for Layer 4 verification. |

---

## 4. End-to-End System Structure

### 4.1 System Context & Origin Boundaries

```mermaid
flowchart TB
  subgraph TAB["Visitor Browser Tab (Single Execution Process — Origin: little-oven)"]
    UI["Little Oven UI + CRUSE Comparison Cards"]
    RT["Copied nsdeploy Runtime (L8 byte-identical)<br>(engine.js, runner.js, consent, budgets)"]
    LOC["Local Site Actions (restaurant-actions.js)"]
    PEER_EXEC["Local Peer Execution Contexts<br>(kestrel_dispatch & pelicar_dispatch)<br>Zero access to caller website_* tools"]
    UI <--> RT
    RT <--> LOC
    RT <--> PEER_EXEC
  end

  subgraph O1["Origin 1: little-oven (GitHub Pages)"]
    S1["Static Bundle: manifest, little_oven.network.json, links.json, runtime/"]
  end

  subgraph O2["Origin 2: kestrel-express (Cloudflare Pages)"]
    S2["Static Bundle: manifest, kestrel.network.json (1 agent), links.json"]
    B2R["Bridge Iframe (Read-Only, callerOrigins gated)"]
    B2W["Top-Level Write Window (3-min limit, owns PII & ledger)"]
  end

  subgraph O3["Origin 3: pelicar-deliveries (GitHub Pages Org 2)"]
    S3["Static Bundle: manifest, pelicar.network.json (2 agents), links.json"]
    B3R["Bridge Iframe (Read-Only, callerOrigins gated)"]
    B3W["Top-Level Write Window (3-min limit, owns PII & ledger)"]
  end

  subgraph EXT["External Services"]
    LLM["LLM Router (Hosted Otari / OpenRouter)<br>Sole recipient of Visitor API Key"]
    NANDA["NANDA Index (Optional Discovery)"]
  end

  S1 -->|Initial Load| TAB
  RT -->|Consent-gated CORS GET| S2
  RT -->|Consent-gated CORS GET| S3
  PEER_EXEC -->|postMessage Read| B2R
  PEER_EXEC -->|postMessage Read| B3R
  RT -->|Visitor-approved Write| B2W
  RT -->|Visitor-approved Write| B3W
  RT -->|HTTPS + Visitor Key ONLY| LLM
  RT -.->|Optional Lookup| NANDA
```

### 4.2 Two-Turn `L6`-Safe Cross-Origin Interaction Flow

Because `engine.js` enforces `maxCallsPerPeer = 1` per message (`L6`), coverage validation is folded into `get_delivery_quote` (Turn 1), and booking executes on visitor CRUSE approval (Turn 2):

```mermaid
sequenceDiagram
  autonumber
  actor VIS as Visitor
  participant LO as little-oven Tab (Runtime + little_oven_host)
  participant CC as Consent Card
  participant KA as kestrel-express (Cloudflare Pages)
  participant PB as pelicar-deliveries (GitHub Pages Org 2)
  participant LLM as LLM Router (Visitor Key ONLY)

  Note over VIS,LLM: TURN 1 — Consented Multi-Origin Quote Comparison (Max 1 call/partner: L6)
  VIS->>LO: "Get delivery quotes for 2 Margheritas to Zone-B at 18:00"
  LO->>CC: Show kestrel-express + compact <120-char request
  VIS->>CC: Allow
  LO->>KA: CORS GET manifest + kestrel.network.json + links.json
  LO->>KA: Bridge iframe read: get_delivery_quote (coverage + pricing)
  KA-->>LO: quote_offer (KES-Q-1, USD 799, 25 min)

  LO->>CC: Show pelicar-deliveries + compact <120-char request
  alt Visitor Declines Courier B
    VIS->>CC: Decline
    CC-->>LO: Abort (0 HTTP requests sent to Origin 3 — L3)
  else Visitor Allows Courier B
    VIS->>CC: Allow
    LO->>PB: CORS GET manifest + pelicar.network.json + links.json
    LO->>LLM: Run pelicar_dispatch + zone_pricing_specialist locally (visitor key ONLY)
    LO->>PB: Bridge iframe read: get_delivery_quote
    PB-->>LO: quote_offer (PEL-Q-9, USD 650, 35 min)
  end

  LO-->>VIS: Render CRUSE side-by-side quote comparison card (verbatim prices)

  Note over VIS,LLM: TURN 2 — PII-Safe Cross-Origin Write & Spec §3.1 Reconciliation
  VIS->>LO: Approves Kestrel Express in CRUSE card
  LO->>KA: Open top-level Write Window: request_delivery(client_order_id, quote_ref, expected_price_minor: 799, currency: USD)
  VIS->>KA: Verifies $7.99, types street address & phone directly, clicks Confirm
  alt Receipt Returned Within 3 Minutes
    KA-->>LO: Reference-only order_receipt (order_ref: KES-8821, client_order_id, status: confirmed; 0 PII)
    LO-->>VIS: Displays order_ref KES-8821 & read-only status check
  else Timeout / Window Closed Before Receipt
    KA--xLO: UnknownOutcome (submission key consumed; 0 auto-retries)
    LO-->>VIS: Honest UnknownOutcome + top-level link courier_contact?client_order_id=...
  end
```

### 4.3 Order Lifecycle & Spec §3.1 Reconciliation State Machine

```mermaid
stateDiagram-v2
  [*] --> QuoteRequested: Turn 1 — Delivery requested
  QuoteRequested --> Quoted: >= 1 valid quote_offer returned
  QuoteRequested --> NoProvider: All couriers declined / unreachable / OUT_OF_ZONE
  Quoted --> Declined: Visitor declines options
  Quoted --> Expired: valid_until elapsed
  Expired --> QuoteRequested: Fresh quote turn allowed
  Quoted --> Accepted: Turn 2 — CRUSE selection
  Accepted --> Confirming: Courier write window opened (client_order_id bound)
  Confirming --> Confirmed: Reference-only order_receipt returned
  Confirming --> UnknownOutcome: 3-min timeout or window closed (0 auto-retries)
  UnknownOutcome --> Reconciled: Top-level courier_contact?client_order_id=... check
  Confirmed --> InFlight: Courier dispatches
  InFlight --> Delivered: Read-only get_delivery_status confirms
  InFlight --> Reconciled: Status mismatch or explicit cancel_delivery
  Delivered --> [*]
  Reconciled --> [*]
  Declined --> [*]
  NoProvider --> [*]
```

---

## 5. Major Subsystems & Canonical Contracts

### 5.1 Subsystem Responsibilities & Reuse Matrix

| Subsystem | Origin / Location | Responsibilities | Build vs. Reuse |
| :--- | :--- | :--- | :--- |
| **1. Restaurant (`little-oven`)** | Static Origin 1 (GitHub Pages) | 1 front agent (`little_oven_host`), pure menu/cart domain logic, `website_*` adapters (`cart_version` + site-owned checkout dialog), CRUSE quote comparison, write-window launch, receipt & reconciliation display. | **Adapt** `examples/pizza_restaurant_agentified`. |
| **2. Courier A (`kestrel-express`)** | Static Origin 2 (Cloudflare Pages) | 1 front agent (`kestrel_dispatch`), pure flat-rate zone/pricing module, 4 canonical bridge actions, styled write window, top-level `index.html?client_order_id=` status lookup. | **Build new**, modeled on `examples/guesthouse_agentified`. |
| **3. Courier B (`pelicar-deliveries`)** | Static Origin 3 (GitHub Pages Org 2) | 2-agent specialist network (`pelicar_dispatch` → `zone_pricing_specialist`) exposing the exact same 4 canonical bridge actions with independent pricing. | **Build new** (proves heterogeneous interop). |
| **4. Browser Runtime (`runtime/`)** | Copied into all 3 origins | Validation gate, ReAct loop, budgets, consent cards, CRUSE renderer, BYOK/OAuth2+PKCE, `sly_data` redaction, trace bus, bridge transport. | **Reuse 100% byte-identical** (`L8` verified). |
| **5. Order-Envelope Toolkit & Patch** | `/schemas/v1/`, `/tests/adversarial/`, `/patches/` | 5 JSON Schemas, instruction templates, adversarial fixtures, `< 1-hr` onboarding guide, and upstreamable `AbortController` timeout/cancel PR. | **Build new** (Potential Impact). |
| **6. Build, CI & Verification** | GitHub Actions + Node 22+ scripts | `build_network.mjs --check`, `check_partner.mjs`, Node linking (`L1–L11`), site/contract/adversarial suites, `L8` byte-integrity, Chrome `C1–C11`, nightly CORS smoke tests. | **Reuse & extend** `skills/agentify-website/scripts/` and `tests/linking/`. |

### 5.2 Canonical Bridge Actions & Order-Envelope Schemas (`/schemas/v1/`)
*(Full Draft 2020-12 JSON Schemas, error codes, and contract tests `CT-01`–`CT-10` live in `architecture/DATA_AND_CONTRACT_DESIGN.md`.)*

* **4 Canonical Courier Bridge Actions:** `get_delivery_quote` (`read`, includes coverage check), `request_delivery` (`write`, partner window), `get_delivery_status` (`read`), `cancel_delivery` (`write`, partner window).
* **5 Order-Envelope Schemas (Zero PII):**
  1. **`quote.request`:** `pickup`, `dropoff` (zone only), `ready_at`, `window`, `items[]`, `notes` (≤ 120 chars).
  2. **`quote.offer`:** `quote_ref`, `courier` (HTTPS URL), `currency` (ISO-4217), `price_minor` (int), `eta_minutes`, `window`, `valid_until`, `constraints[]`.
  3. **`order.request`:** `client_order_id` (UUID v4), `quote_ref`, `expected_price_minor`, `currency`, `pickup`, `dropoff_zone`, `contact_mode: "visitor-types-in-window"`, `items[]`.
  4. **`order.receipt` (`additionalProperties: false`):** `order_ref`, `client_order_id`, `status` (`confirmed|declined|cancelled`), `accepted_window`, `courier_contact` (same-origin HTTPS URL).
  5. **`order.status`:** `order_ref` (or `client_order_id`), `state` (`confirmed|in_transit|delivered|not_found`), `as_of`.

---

## 6. Deployment Model, Security Invariants & Budgets

* **Multi-Origin Static Hosting (`$0/mo`):** GitHub Pages (`little-oven`), Cloudflare Pages (`kestrel-express`), and a second GitHub Pages org (`pelicar-deliveries`). Headers mirror `serve_site.mjs` (`Access-Control-Allow-Origin: *` on public JSON; no `X-Frame-Options: DENY` on `bridge/index.html`; `COOP: unsafe-none` on `write-window.html`). Local dev runs on three distinct loopback hostnames (`127.0.0.1`–`127.0.0.3`) to prevent `C7` loopback BYOK cookie sharing.
* **Seven Enforced Security Invariants:** (1) Consent-first (`0` HTTP traffic on decline — `L1`, `L3`); (2) Fail-closed `peer_policy: "closed"` + per-hop `allowed_peers` (`L7`, `L10`); (3) BYOK key isolation to LLM router only (`L1`, `C1`, `C3`); (4) Zero PII in bridge args/prompts + `redactSlyData` (`C10`, `C11`); (5) Runtime-owned write confirmation (`submitActions`) + site-owned checkout dialog; (6) Spec §3.1 accurate outcomes with `0` autonomous write retries + no silent failures; (7) Closed code sandbox (`0` coded-tool bundles).
* **Hard Runtime Budgets (`engine.js` `_makeCtx`):** Max `4` peer calls/msg, `1` call/unique peer (`L6`), `24` total agent calls, `90 s` turn deadline (checked at call start), depth `5` with cycle detection, `12` default steps/agent, `3-min` write-window timeout, `~2,500` observed tokens/partner call.

---

## 7. Verification Strategy & Cross-References

Verification follows a **4-Layer Interoperability Proof** detailed in `architecture/TESTING_AND_VALIDATION.md`:
1. **Layer 1 — Stage One Conformance (`/docs/conformance/`):** All 7 MVP Profile §6 checks + `build_network.mjs --check` + `check_partner.mjs`.
2. **Layer 2 — Keyless Node Suites (`node --test`):** Linking (`L1–L11`), domain/action unit tests, consumer-driven contract tests (`CT-01`–`CT-10`), and adversarial fixtures (`injection-peer`, `lying-quote`, `hung-peer` against `/patches/`, `unknown-outcome`).
3. **Layer 3 — Live Cross-Host Browser (Playwright / Headless Chrome `C1–C11`):** Executed across 3 distinct hostnames verifying iframe reads, write-window PII isolation, zero key headers, and storage partitioning.
4. **Layer 4 — External Community Peer & Multi-Run Benchmarks:** Live call with 1 unaffiliated site from `docs/agentic_websites.md` + `N = 10` performance benchmark (`PERFORMANCE_AND_COST.md`).

**Companion Documents:** `SYSTEM_OVERVIEW.md`, `ARCHITECTURE_DECISIONS.md`, `AGENT_ARCHITECTURE.md`, `COMPONENT_DESIGN.md`, `INTEROPERABILITY_DESIGN.md`, `DATA_AND_CONTRACT_DESIGN.md`, `SECURITY_THREAT_MODEL.md`, `FAILURE_AND_RECOVERY.md`, `TESTING_AND_VALIDATION.md`, `PERFORMANCE_AND_COST.md`, `OPEN_QUESTIONS.md`.
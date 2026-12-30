# Component Design (Distributed Architecture Analysis): MarrowDash

**File Path:** `architecture/COMPONENT_DESIGN.md`  
**Architecture Style:** Static Multi-Origin Federated (Fetch-and-Run-Locally) + Lightweight Hexagonal (Ports & Adapters) + Strategic DDD Bounded Contexts  
**Conformance Baseline:** Open Agentic Web MVP Profile 0.2 (tag `0.1.0`, commit `e4a8727`, 6 Nov 2026), maintained 0.3-compatible  
**Reference Runtime:** `skills/agentify-website/runtime/` (edited Apache-2.0 copy of `nsdeploy` at commit `53a787c`)  
**Companion Documents:** `architecture/SYSTEM_OVERVIEW.md`, `architecture/SYSTEM_ARCHITECTURE(updated).md`, `architecture/AGENT_ARCHITECTURE.md`, `architecture/FAILURE_AND_RECOVERY.md`

---

## 1. Distributed Architecture Evaluation: Static Multi-Origin vs. Simpler & Microservices Alternatives

Before decomposing components, we evaluate whether MarrowDash's **Static Multi-Origin Federated** architecture is appropriate or whether a simpler monolith or server-side microservices architecture should be used instead.

| Evaluation Axis | Option A: Single-Site Static Monolith | Option B: Static Multi-Origin Federated (**Selected: MarrowDash**) | Option C: Server-Side Microservices / Hybrid FastAPI + Event Bus |
| :--- | :--- | :--- | :--- |
| **Deployment Units** | 1 static site (duplicates `examples/pizza_restaurant_agentified`). | **3 independent static HTTPS origins** (GitHub Pages + Cloudflare Pages + 2nd GitHub Pages org). | Browser UI + API Gateway + FastAPI/Python workers + Message Broker + PostgreSQL/Redis. |
| **MVP Profile 0.2 Conformance** | Conforms, but leaves cross-origin composition untested. | **Full native conformance** (§1, §3.2: no application server or dynamic discovery service required). | **Fights conformance:** introduces server-side orchestration and coded-tool bridges outside the browser-executed profile. |
| **Interoperability Proof** | Cannot prove cross-origin consent cards, per-hop `allowed_peers`, or PII-safe cross-site writes. | **Proves real 3-origin commerce interop** across independent owners and heterogeneous internal agent designs. | Moves interop into private backend APIs rather than open browser-executed agent networks. |
| **Operational & Security Surface** | Trivial (`$0/mo`). | **Minimal (`$0/mo`):** static CDN hosting, zero server secrets/SSRF, browser-enforced SOP/CORS. | High (`$$/mo`): SSRF, OAuth 2.1 OBO token custody, broker outages, DB failover, IAM, DevOps overhead. |
| **Verdict** | **Rejected** (under-delivers on challenge goals). | **Selected** (minimum complexity that proves real multi-origin agentic commerce). | **Rejected** (premature microservices; unnecessary distributed complexity for a 48-day hackathon MVP). |

**Justification:** Do **not** force a server-side microservices architecture. Static multi-origin federation gives us the organizational autonomy and bounded-context isolation of distributed services—using **Web Origins** as hard boundaries—while executing all coordination locally inside the visitor's browser tab with zero server-side infrastructure.

---

## 2. Independent Website & Origin Boundaries (Focus Area 1)

MarrowDash replaces network-segmented backend microservices with **three independent HTTPS Web Origins (`scheme + host + port`)** plus one external credentialed inference boundary:

1. **Origin 1 — `little-oven` (Restaurant Caller, GitHub Pages):** Owns the visitor UI, menu/cart DOM state, local `website_*` actions, CRUSE quote-comparison cards, and publisher-controlled `links.json` + `allowed_peers`.
2. **Origin 2 — `kestrel-express` (Courier A, Cloudflare Pages):** Independently hosted minimal single-agent peer (`kestrel_dispatch`) exposing deterministic flat-rate + per-item quoting, a bridge iframe, and a top-level confirmation write window.
3. **Origin 3 — `pelicar-deliveries` (Courier B, Separate GitHub Pages Org):** Independently hosted specialist multi-agent peer (`pelicar_dispatch` → coverage + pricing specialists) exposing the exact same external contract with an independent pricing model.
4. **External Inference Boundary — LLM Router (`api.otari.ai` / OpenRouter):** The **sole** external origin that ever receives visitor API keys (BYOK) or serves default hosted inference (`alibaba/qwen3.8-flash`).

```mermaid
flowchart TB
  subgraph TAB["Visitor Browser Tab (Single Execution Process — Origin: little-oven)"]
    UI["Little Oven UI + CRUSE Comparison Cards"]
    RT["Copied nsdeploy Runtime<br>(engine.js, runner.js, consent, budgets)"]
    LOC["Local Site Actions Adapter<br>(restaurant-actions.js)"]
    PEER_EXEC["Local Peer Execution Contexts<br>(kestrel_dispatch & pelicar_dispatch)<br>Zero access to caller website_* tools"]
    UI <--> RT
    RT <--> LOC
    RT <--> PEER_EXEC
  end

  subgraph O1["Origin 1: little-oven (GitHub Pages)"]
    S1["Static Bundle: agent-manifest.json, little_oven.network.json, links.json, runtime/"]
  end

  subgraph O2["Origin 2: kestrel-express (Cloudflare Pages)"]
    S2["Static Bundle: agent-manifest.json, kestrel.network.json, links.json"]
    B2R["Bridge Iframe (Read-Only)<br>callerOrigins gated"]
    B2W["Top-Level Write Window<br>(3-min limit, owns PII & ledger)"]
  end

  subgraph O3["Origin 3: pelicar-deliveries (GitHub Pages Org 2)"]
    S3["Static Bundle: agent-manifest.json, pelicar.network.json, links.json"]
    B3R["Bridge Iframe (Read-Only)<br>callerOrigins gated"]
    B3W["Top-Level Write Window<br>(3-min limit, owns PII & ledger)"]
  end

  subgraph EXT["External Services"]
    LLM["LLM Router (Hosted Otari / OpenRouter)<br>Sole recipient of Visitor API Key"]
    NANDA["NANDA Index (Optional Discovery)"]
  end

  S1 -->|Page Load| TAB
  RT -->|Consent-gated CORS GET| S2
  RT -->|Consent-gated CORS GET| S3
  PEER_EXEC -->|postMessage Read| B2R
  PEER_EXEC -->|postMessage Read| B3R
  RT -->|Visitor-approved Write| B2W
  RT -->|Visitor-approved Write| B3W
  RT -->|HTTPS + Visitor Key ONLY| LLM
  RT -.->|Optional Lookup| NANDA
```

---

## 3. Service & Component Ownership (Focus Area 2)

Each static origin is an autonomous **Bounded Context** internally structured with **Lightweight Hexagonal Architecture (Ports & Adapters)**—keeping pure domain logic free of DOM, `window`, or runtime dependencies so every rule is testable in keyless Node (`node --test`).

### 3.1 Ownership Matrix

| Component / Bounded Context | Owned Capabilities | Owned Artifacts & State | Explicitly NOT Owned |
| :--- | :--- | :--- | :--- |
| **`little-oven` (Origin 1)** | Menu grounding, cart management, local demo checkout (`cart_version`), delivery quote orchestration, CRUSE comparison UX. | `domain/restaurant-domain.js`, `restaurant-actions.js`, `little_oven.network.json`, `links.json`, `allowed_peers`, page cart state. | Courier tariffs, courier order ledgers, visitor delivery street address/phone. |
| **`kestrel-express` (Origin 2)** | Zone serviceability, flat-rate quoting, order acceptance, top-level status lookup. | `domain/kestrel-domain.js`, `kestrel.network.json` (1 agent), `bridge/` read & write pages, Kestrel browser `localStorage` ledger + visitor PII. | Restaurant menu/cart, Pelicar pricing, visitor LLM API keys. |
| **`pelicar-deliveries` (Origin 3)** | Zone serviceability, specialist dynamic quoting, order acceptance, top-level status lookup. | `domain/pelicar-domain.js`, `pelicar.network.json` (2–3 specialist agents), `bridge/` read & write pages, Pelicar `localStorage` ledger + visitor PII. | Restaurant menu/cart, Kestrel pricing, visitor LLM API keys. |
| **Order-Envelope Toolkit (`/schemas/`)** | Published Language contract (`quote.request`, `quote.offer`, `order.request`, `order.receipt`, `order.status`). | 5 versioned JSON Schemas, adversarial test fixtures, `< 1-hr` courier onboarding guide. | Runtime execution or live state. |
| **Copied Runtime (`runtime/`)** | Validation gate (`_compile`), ReAct loop, budgets, consent cards, BYOK/OAuth2+PKCE, bridge transport, CRUSE renderer. | **100% byte-identical** copy of `skills/agentify-website/runtime/` across all 3 origins (`L8` verified). | Business rules (strictly isolated in site domain modules). |
| **Timeout/Cancel Patch (`/patches/`)** | Turn-level `AbortController` (`remote.js` `8 s`, `action-transport.js` `10 s`, `llm.js` abort + `ui.js` Cancel button). | Isolated diff + upstream PR to `cognizant-ai-labs/agentic-web`. | Deployed live `runtime/` files (kept unmodified until upstream merge / Stage One sign-off). |

### 3.2 Internal Hexagonal Structure (Per Origin)

```mermaid
flowchart LR
  subgraph Origin["Autonomous Static Origin (e.g., kestrel-express.pages.dev)"]
    direction TB
    RT["Copied runtime/<br>(Byte-identical nsdeploy, L8 verified)"]
    AD_R["Read Adapter: bridge/bridge-actions.js<br>(Origin-isolated iframe, callerOrigins gated)"]
    AD_W["Write Adapter: bridge/write-window.js<br>(Top-level window, 3-min limit, localStorage)"]
    STATUS["Reconciliation UI: index.html<br>(Top-level ?client_order_id= lookup)"]
    CORE["Domain Core: domain/kestrel-domain.js<br>(Pure JS: zones, rates, expiry, price-match)"]
    PORTS["Ports: /schemas/*.schema.json<br>(5 Order-Envelope Contracts)"]

    RT <--> AD_R
    RT <--> AD_W
    AD_R --> CORE
    AD_W --> CORE
    STATUS --> CORE
    CORE -. validates against .-> PORTS
  end
```

### 3.3 Repository & File Layout

```text
marrowdash/
├── schemas/                             # Published Language (5 Order-Envelope JSON Schemas)
│   ├── quote.request.schema.json
│   ├── quote.offer.schema.json
│   ├── order.request.schema.json
│   ├── order.receipt.schema.json
│   └── order.status.schema.json
├── sites/
│   ├── little-oven/                     # Origin 1: Restaurant Caller (GitHub Pages)
│   │   ├── index.html                   # Menu, Cart, Focus-Guarded Review Dialog, #agent-chat
│   │   ├── site.js                      # Calls runtime boot(), injects grounded menu/cart/order state
│   │   ├── domain/restaurant-domain.js  # Pure menu/cart math, cart_version, client_order_id UUID
│   │   ├── restaurant-actions.js        # Thin website_* adapter + site-owned checkout dialog
│   │   ├── agent-manifest.json          # front_man: little_oven_host, peer_policy: closed, allowed_peers
│   │   ├── little_oven.hocon            # Authoring source (1 front agent)
│   │   ├── little_oven.network.json     # Compiled, fully resolved data-only JSON
│   │   ├── links.json                   # Publisher-owned courier URLs + consent labels
│   │   ├── runtime/                     # Byte-identical copy of skills/agentify-website/runtime/
│   │   └── .well-known/                 # nsdeploy.json / nsdeploy-agent.json
│   ├── kestrel-express/                 # Origin 2: Courier A (Cloudflare Pages, 1 agent)
│   │   ├── index.html                   # Courier landing + top-level status page (?client_order_id=)
│   │   ├── domain/kestrel-domain.js     # Pure flat-rate + per-item pricing, zone & price-match logic
│   │   ├── agent-manifest.json
│   │   ├── kestrel.hocon / kestrel.network.json
│   │   ├── links.json
│   │   ├── bridge/
│   │   │   ├── index.html               # Origin-isolated iframe (callerOrigins allowlisted)
│   │   │   ├── bridge-actions.js        # get_delivery_quote (with coverage), get_delivery_status
│   │   │   └── write-window.html / .js  # Styled confirmation window + top-level localStorage ledger
│   │   ├── _headers                     # Cloudflare Pages CORS + framing + COOP headers
│   │   └── runtime/                     # Byte-identical runtime copy
│   └── pelicar-deliveries/              # Origin 3: Courier B (2nd GitHub Pages, 2-3 agents)
│       ├── index.html                   # Courier landing + top-level status page (?client_order_id=)
│       ├── domain/pelicar-domain.js     # Pure distance/surge pricing & zone rules
│       ├── agent-manifest.json
│       ├── pelicar.hocon / pelicar.network.json
│       ├── links.json
│       ├── bridge/                      # Identical 4-action contract, independent styling & ledger
│       └── runtime/                     # Byte-identical runtime copy
├── patches/
│   └── runtime-timeout-cancel.patch     # Upstreamable PR: remote.js + action-transport.js + llm.js + ui.js
├── scripts/                             # Reused build_network.mjs, serve_site.mjs, check_partner.mjs
├── tests/
│   ├── linking/                         # Borrowed L1-L11 Node harness + Chrome C1-C11 runner
│   ├── sites/                           # Keyless Node domain & action unit tests
│   └── adversarial/                     # injection-peer, lying-quote, hung-peer, unknown-outcome
└── docs/
    ├── conformance/                     # Archived MVP Profile §6 check outputs
    └── courier-onboarding.md            # < 1-hour guide to join the Order-Envelope contract
```

---

## 4. Cross-Origin Communication & Order-Envelope Contracts (Focus Area 3)

MarrowDash uses **three browser-native, consent-gated communication planes** (no custom RPC protocols, no server-to-server mesh):

| Plane | Mechanism & Direction | Policy & Consent Gate | Payload & Privacy Constraint |
| :--- | :--- | :--- | :--- |
| **1. Discovery & Control** | Caller Tab → Peer Origin via **HTTPS CORS GET** (`agent-manifest.json`, `*.network.json`, `links.json`). | `peer_policy: "closed"`, per-hop `_assertAllowedPeer`, exact network-name match, **Consent Card** before any HTTP request (`L1`, `L3`, `L7`, `L10`). | Public static JSON only. Zero `Authorization` headers, zero cookies, zero BYOK keys. |
| **2. Read Data Plane** | Local Peer Agent → Peer Origin via **Origin-Isolated Bridge Iframe** (`postMessage`, `action-transport.js`). | `effect: "read"`, per-action `callerOrigins` allowlist (`L11`, `C9`). | Strictly schema-validated JSON (`quote.request` → `quote.offer`; `{ order_ref }` → `order.status`). **Zero visitor PII.** |
| **3. Write Side-Effect Plane** | Visitor + Caller Runtime → Peer Origin via **Courier-Owned Top-Level Write Window** (`window.open` + `postMessage`, `3-min` limit). | Runtime-owned confirmation (`rememberActionPresentation` + `submitActions`), CRUSE selection, explicit Confirm click inside courier window (`C10`, `C11`). | `order.request` passes `client_order_id`, `quote_ref`, `expected_price_minor`, `currency`, `dropoff_zone`, `items` (zero PII). Visitor types PII directly in courier window; returns reference-only `order.receipt`. |

### 4.1 Five Order-Envelope Schemas (Neuro SAN Flat-Schema Compliant)
Per the Neuro SAN HOCON reference, agent tool `parameters` strictly use the flat **`type: "object"` + `properties` + `required`** subset (avoiding `anyOf`, `$ref`, or `additionalProperties` inside HOCON `parameters`).

| Schema | Key Fields (Zero PII) | Distributed Role |
| :--- | :--- | :--- |
| **`quote.request`** | `pickup`, `dropoff` (zone only), `ready_at`, `window`, `items[]`, `notes` (≤ 120 chars) | Sent via bridge iframe read; coverage validation is folded into `get_delivery_quote` so Turn 1 uses 1 call/courier. |
| **`quote.offer`** | `quote_ref`, `courier` (URL), `currency` (ISO-4217), `price_minor` (int), `eta_minutes`, `window`, `valid_until`, `constraints[]` | Integer minor units; rendered verbatim in CRUSE comparison cards (non-fabrication rule). |
| **`order.request`** | `client_order_id` (UUID), `quote_ref`, `expected_price_minor`, `currency`, `pickup`, `dropoff_zone`, `contact_mode` (`"visitor-types-in-window"`), `items[]` | Binds caller idempotency/reconciliation key (`client_order_id`) and quoted price (`expected_price_minor`) before opening write window. |
| **`order.receipt`** | `order_ref`, `client_order_id`, `status` (`confirmed\|declined\|cancelled`), `accepted_window`, `courier_contact` (URL) | Reference-only return; zero visitor PII crosses back to caller or model. |
| **`order.status`** | `order_ref` (or `client_order_id`), `state` (`confirmed\|in_transit\|delivered\|not_found`), `as_of` | Read-only status & reconciliation payload. |

### 4.2 End-to-End Cross-Origin Interaction Flow (Two-Turn `L6`-Safe Sequence)

```mermaid
sequenceDiagram
  autonumber
  actor VIS as Visitor
  participant LO as little-oven Tab (Runtime + little_oven_host)
  participant CC as Consent Card
  participant KA as kestrel-express Origin (Cloudflare Pages)
  participant PB as pelicar-deliveries Origin (GitHub Pages)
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
    LO-->>VIS: Displays order_ref KES-8821 & status check
  else Timeout / Window Closed Before Receipt
    KA--xLO: UnknownOutcome (submission key consumed; 0 auto-retries)
    LO-->>VIS: Honest UnknownOutcome + top-level link courier_contact?client_order_id=...
  end
```

---

## 5. Data Ownership, Consistency & Distributed Execution (Focus Areas 4 & 5)

### 5.1 Browser-Storage-Per-Origin & Third-Party Storage Partitioning
* **Zero Shared Database:** Each origin owns its own browser state. `little-oven` holds menu/cart state in page memory; each courier stores confirmed orders and visitor PII exclusively in its own origin's `localStorage`.
* **Eventual Consistency Without 2PC:** Cross-origin consistency relies on immutable reference keys (`quote_ref`, caller-generated `client_order_id`, courier-generated `order_ref`) rather than distributed locks.
* **Third-Party Storage Partitioning Constraint:** Modern browsers (Chrome, Firefox, Safari) isolate storage for cross-origin iframes (`(little-oven, kestrel-express)`) from top-level windows (`(kestrel-express, kestrel-express)`). Therefore, happy-path receipts return directly via `window.opener` `postMessage`, while `UnknownOutcome` reconciliation links to the courier's **top-level origin page** (`courier_contact?client_order_id=...`) where storage is unpartitioned.
* **Private Context (`sly_data`):** Deny-by-default across origins, bound to destination network identity, and scrubbed by `redactSlyData` in remote traces.

### 5.2 Distributed Execution & Concurrency Model
* **Single-Tab Event Loop:** Artifacts are distributed across three origins, but execution runs inside one browser tab (with Web Worker coded-tool sandboxing kept closed in MVP). Async `fetch` and iframe reads execute concurrently without blocking UI rendering.
* **Hard Runtime Budgets (`engine.js` `_makeCtx`):** Max `4` peer calls/message, `1` call per unique peer (`L6`), `24` total agent calls, `90 s` turn deadline (checked at call start), depth `5` with fail-closed cycle detection, `12` default steps/agent, and `180 s` (`3-min`) write-window timeout.
* **Optimistic Concurrency Control (Local Writes):** `website_checkout_demo_order` requires a matching `cart_version` integer, rejecting stale or racing checkouts with `STALE_CART_VERSION`.
* **Two-Turn Concurrency Discipline:** Folding coverage into `get_delivery_quote` (Turn 1) and triggering `request_delivery` on CRUSE selection (Turn 2) eliminates `L6` duplicate-partner skips.

---

## 6. Service Discovery & Peer Communication (Focus Area 6)

* **Decentralized Static Discovery:** Peers are addressed by network URL (`https://<origin>/<network_name>`), resolved via CORS GET of `agent-manifest.json`, verified by exact `name` match, and loaded with their resolved `.network.json` and `links.json`.
* **Fail-Closed Per-Hop Policy:** `little-oven` sets `peer_policy: "closed"` and allowlists only the two courier origins in `allowed_peers` (`_assertAllowedPeer`, `L7`, `L10`).
* **Consent Card `140`-Char Discipline:** Because consent cards preview only the first `140` characters of a peer request, `little_oven_host` sends compact `< 120`-character plain-text summaries so 100% of the request is visible before approval.
* **Optional External Discovery:** Static listing in **NANDA Index** is optional; `/.well-known/agent-card.json` (A2A 1.0) is gated behind a build flag pending Discussion #54 (and is not consumed by the reference `nsDeploy` loader).

---

## 7. Deployment, Header Parity & Operational Complexity (Focus Area 10)

* **Hosting Topology (`$0/mo`, Zero Server Ops):** Deployed across two distinct CDN providers—**GitHub Pages** (`little-oven`), **Cloudflare Pages** (`kestrel-express`), and a **second GitHub Pages org** (`pelicar-deliveries`)—proving operational independence without containers, databases, or server-side IAM.
* **Production Header Contract (Mirroring `serve_site.mjs`):**

| Artifact Path | Required Production Headers | Distributed Purpose |
| :--- | :--- | :--- |
| `/agent-manifest.json`, `/*.network.json`, `/links.json`, `/.well-known/*` | `Access-Control-Allow-Origin: *`<br>`Content-Type: application/json; charset=utf-8` | Enables cross-origin CORS GET by peer browser runtimes (MVP Profile §3.2). |
| `/bridge/index.html` | **No** `X-Frame-Options: DENY`; `Content-Security-Policy: frame-ancestors https://<little-oven-origin> ...` | Permits authorized caller origins to mount the read-only bridge iframe. |
| `/bridge/write-window.html` | Standard HTTPS; `Cross-Origin-Opener-Policy: unsafe-none` | Preserves `window.opener` handle so reference-only `order_receipt` posts back cleanly. |

* **Local Multi-Origin Development Caveat (`C7`):** Loopback hosts share BYOK cookies across local sites; local dev runs on three distinct hostnames (`127.0.0.1`, `127.0.0.2`, `127.0.0.3`) with low-limit dev keys.
* **CI Operational Guardrails:** Every push runs `build_network.mjs --check`, Node linking (`L1–L11`), site unit tests, adversarial suites, and `L8` byte-integrity checks on deployed `runtime/` copies; a nightly GitHub Actions smoke job verifies live HTTPS/CORS across all 3 origins.

---

## 8. Trade-Offs & Unresolved Risks

### Accepted Trade-Offs
* **Static Multi-Origin over Backend Microservices:** Gains `$0` hosting, zero server attack surface, and strict MVP Profile 0.2 conformance; accepts tab-scoped state and excludes durable/background tasks and payment rails.
* **Single Front Agent on `little-oven`:** Eliminates wasted LLM hops because `SKILL.md` confirms every agent in a network sees all `website_*` tools; accepts a slightly richer host system prompt.
* **Byte-Identical Deployed `runtime/` (`L8`) + Separate `/patches/` PR:** Protects Stage One automated integrity checks; accepts that live origins rely on fast-failing CDNs until upstream merges the `AbortController` patch.

### Unresolved Risks
1. **Organizer Clarifications Pending (Discussions #54 & #44):** Official ruling on 0.2 vs. 0.3 checks, extra metadata files (`/.well-known/agent-card.json`), official validator release, and `link_slots` validation parity remains open.
2. **Unexecuted Headless Chrome Suite (`C1–C11`):** Live cross-origin write windows, PII isolation assertions, and real browser third-party storage partitioning behavior must be verified in Layer 3 testing.
3. **Default Model Latency (`alibaba/qwen3.8-flash`):** Unbenchmarked latency on `pelicar-deliveries`' specialist delegation could pressure the `90 s` deadline; cap at 2 agents if rehearsal measurements show slow turns.

---

## 9. Component-Level Verification Commands

```bash
# 1. Validate all three static agent bundles (zero warnings/errors)
node scripts/build_network.mjs --site sites/little-oven --check
node scripts/build_network.mjs --site sites/kestrel-express --check
node scripts/build_network.mjs --site sites/pelicar-deliveries --check

# 2. Verify partner reachability & allowed_peers policy
node scripts/check_partner.mjs --caller sites/little-oven --partner https://kestrel-express.pages.dev
node scripts/check_partner.mjs --caller sites/little-oven --partner https://pelicar-deliveries.github.io

# 3. Run all keyless Node unit, linking (L1-L11), and adversarial test suites
node --test tests/linking/linking.test.mjs
node --test tests/sites/*.test.mjs
node --test tests/adversarial/*.test.mjs

# 4. Run live cross-host headless Chrome matrix (C1-C11 across 3 distinct hostnames)
node tests/linking/chrome/run_linking_check.mjs --origins sites/manifest-origins.json
```

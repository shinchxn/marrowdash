# System Architecture: MarrowDash (Open Agentic Web Reference)

**File Path:** `architecture/SYSTEM_ARCHITECTURE.md`  
**Conformance Baseline:** Open Agentic Web MVP Profile 0.2 (repository tag `0.1.0`, commit `e4a8727`, 6 Nov 2026), maintained 0.3-compatible  
**Official Repository:** `github.com/cognizant-ai-labs/agentic-web` (verified at HEAD `d67755e`)  
**Reference Runtime:** `skills/agentify-website/runtime/` (edited Apache-2.0 copy of `nsdeploy` at commit `53a787c`)  
**Submission Window:** 11 November 2026 (20:00 PT) – 11 January 2027 (08:00 PT) on `cognizant-agenticweb.devpost.com`

---

## 1. Architectural Goals & Decision Drivers

MarrowDash establishes a reference architecture for cross-site order-and-delivery coordination on the Open Agentic Web. Every architectural decision is anchored by five evidence-backed drivers from the challenge rules and repository forensic analysis:

1. **Stage One Conformance (Pass/Fail Gate):** The system must strictly conform to the pinned **MVP Profile 0.2** specification (commit `e4a8727` / tag `0.1.0`), publishing static, data-only JSON agent networks that execute in a standard web browser with no required server-side agent runtime.
2. **Stage Two Judging Alignment:** Equally weighted across **Technological Implementation** (effective reuse of the spec and runtime), **Design** (a coherent product experience using CRUSE structured forms, dialogs, and receipts rather than chat-only output), **Potential Impact** (reusable schemas, adversarial fixtures, and upstreamable patches), and **Quality of the Idea**.
3. **Competitive Differentiation:** Roughly twenty live community sites in `docs/agentic_websites.md` already cover directories/trust checkers (Agent Atlas), manifest signing (NandaSeal), conformance/egress auditing (AegisWeave, ScopeGate), adversarial probing (Agent Crash Test), and DAG workflow composers (MeshWeave). MarrowDash targets the unshipped flagship commerce gap described in the repository README—multi-provider restaurant-to-delivery coordination—where the shipped pizza example stops at simulated delivery and marks its public MCP facade unavailable.
4. **Maximal Reuse Over Protocol Invention:** Direct execution of the repository's Node suites (105 passing tests, 0 failures across linking, guesthouse, and pizza examples) proves that the protocol, browser runtime, consent cards, budgets, and cross-origin bridge transport already exist and work. Engineering effort focuses on composition, contracts, UX, and targeted hardening.
5. **Schedule Reality:** Sized cleanly for completion, live verification, and demo rehearsal well ahead of the 11 January 2027 (08:00 PT) deadline.

---

## 2. Architecture Style & Governing Principles

### 2.1 Locked Style: Purely Static, Browser-Executed, Multi-Origin Federated Architecture
The system adopts the Open Agentic Web MVP Profile's core architectural simplification: **everything that interoperates is a static file, and everything that executes runs inside the visitor's browser tab.**

* **Declarative, Data-Only Publication:** Each website publishes static HTTPS files (`agent-manifest.json`, fully resolved `*.network.json` compiled from Neuro SAN HOCON, `links.json`, and optional `bridge/` assets) with CORS headers and zero embedded credentials, local file paths, or undeclared executable code.
* **Fetch-and-Run-Locally Composition:** There is no remote agent execution in MVP Profile 0.2. When a caller site invokes a peer network, the visitor's browser runtime obtains explicit consent, downloads the peer's static manifest and network JSON over CORS GET, and executes the peer's agent network locally inside the caller's tab using the visitor's active LLM router.
* **Origin-Isolated Bridge Actions:** Cross-origin data reads run inside an origin-isolated iframe hosted on the peer's domain (`effect: read`, gated by explicit `callerOrigins`). Cross-origin irreversible writes open a peer-owned browser window (`3-minute` limit) where the visitor types personal details directly on the peer's origin and returns a reference-only receipt.
* **Pluggable Inference (BYOK):** The visitor's browser holds credentials origin-scoped and sends them only to the selected LLM router (hosted Otari default or OpenRouter BYOK); site hosts neither pay for inference nor see visitor keys.

### 2.2 Reconciliation of Conflicting Research Proposals
One corpus report (*Architecting the Interoperable Agentic Web*, which explicitly noted it lacked direct access to `cognizant-ai-labs/agentic-web` source code) proposed a **Hybrid Browser-Backend Model** adding an ephemeral Python/FastAPI worker, PostgreSQL/Redis, and OAuth 2.1 OBO delegation. That architecture is **rejected for MVP** because direct inspection and test execution of the official repository proved that:
* MVP Profile 0.2 (§1 & §3.2) explicitly requires no application server or server-side agent runtime for conformance.
* The shipped `nsdeploy` browser runtime and cross-origin bridge transport (`action-transport.js`) already implement consented cross-origin reads and PII-safe partner write windows natively.

---

## 3. System Boundaries

### Inside the System Boundary (MVP Scope)
* **Three Independently Hosted Static Agentic Websites:** `little-oven` (restaurant caller), `kestrel-express` (Courier A, minimal single-agent peer), and `pelicar-deliveries` (Courier B, specialist multi-agent peer).
* **Copied Browser Runtime (`runtime/`):** Reused from `skills/agentify-website/runtime/` across all three origins for validation, orchestration, consent cards, budget enforcement, CRUSE rendering, BYOK/OAuth2+PKCE, `sly_data` redaction, trace bus, and bridge transport.
* **Order-Envelope Contract & Community Toolkit:** Five JSON Schemas (`quote.request`, `quote.offer`, `order.request`, `order.receipt`, `order.status`), instruction templates, adversarial peer test fixtures (injection peer, lying-quote peer, hung peer), and the timeout/cancel hardening patch proposed upstream as a PR.
* **Verification & Submission Infrastructure:** Automated Node linking/site/adversarial suites, headless Chrome cross-host verification (`C1–C11`), archived MVP Profile §6 conformance outputs, nightly cross-origin CORS smoke checks, screenshots, description, Otari disclosure/feedback, and a `< 2-minute` human-narrated YouTube browser demo.

### Outside the System Boundary (Explicit MVP Exclusions)
* **No Application Server or Central Database:** No Python/FastAPI backend worker, server-side A2A orchestrator, or persistent multi-user order database (orders live in page/bridge memory for the demo).
* **No Payments or Settlement Rails:** Payments, escrow, wallets, and x402 settlement are excluded.
* **No Durable, Background, or Scheduled Tasks:** Execution is strictly tab-scoped per MVP Profile §1.1.
* **No Coded-Tool Bundles or Runtime Manifest Signing:** Origins ship zero coded-tool bundles (keeping the Web Worker sandbox unexercised and closed); runtime manifest signature verification (e.g., NandaSeal) is out of MVP scope.
* **No Custom Registry, Analytics Dashboard, Mobile Layout, or Multi-Language Support:** Saturated community categories and non-MVP polish are excluded.

---

## 4. Actors & Roles

| Actor | Type | Responsibilities & Trust Posture |
| :--- | :--- | :--- |
| **Visitor (Customer / Reviewer / Judge)** | Human | Browses menu and chats on `little-oven`; configures BYOK or uses hosted Otari/OpenRouter; explicitly approves or declines cross-origin consent cards; selects a courier via CRUSE; enters personal contact details directly inside the chosen courier's write window. |
| **Restaurant Publisher (`little-oven`)** | Caller Site Owner | Hosts the restaurant UI, local `website_*` menu/cart/checkout actions, static agent bundle, publisher-owned `links.json` peer bindings, and fail-closed `allowed_peers` policy. |
| **Independent Courier Publishers (`kestrel-express`, `pelicar-deliveries`, Third Parties)** | Peer Site Owners | Host independent static HTTPS origins exposing the shared order-envelope bridge reads (`coverage`, `quote`, `status`) and bridge write (`request_delivery`) under distinct internal agent topologies and pricing models. Treated as **untrusted inputs** by the caller runtime. |
| **LLM Router (`api.otari.ai` / OpenRouter)** | External Service | Sole external endpoint receiving visitor API keys (BYOK) or serving publisher-funded default inference (`alibaba/qwen3.8-flash` default on hosted Otari). |
| **Community Ecosystem & Registries (Optional)** | External Peers | Optional NANDA Index listing for external discoverability, plus unaffiliated community websites from `docs/agentic_websites.md` used to verify third-party interoperability. |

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
*(Enforces MVP Profile §3.1: once a write begins, unknown outcomes are never reported as success and never autonomously repeated.)*

---

## 6. Major Subsystems & Data Contracts

### 6.1 Subsystem Responsibilities & Reuse Matrix

| Subsystem | Origin / Location | Core Responsibilities | Build vs. Reuse |
| :--- | :--- | :--- | :--- |
| **1. Restaurant Subsystem (`little-oven`)** | Static Origin 1 (GitHub Pages) | Grounded menu/cart UI; local `website_*` actions (`get_restaurant_state`, `add_to_cart`, `set_cart`, `checkout_demo_order` with `cart_version` check and confirmation dialog); delivery sub-flow calling both couriers; CRUSE quote comparison; write-window launch; receipt & status display. | **Adapt** `examples/pizza_restaurant_agentified`. |
| **2. Courier A Subsystem (`kestrel-express`)** | Static Origin 2 (Cloudflare Pages) | Minimal single-agent network exposing shared bridge reads (`get_delivery_coverage`, `get_delivery_quote`, `get_delivery_status`) and shared bridge write (`request_delivery`) with its own styled confirmation window and bridge-window order ledger. | **Build new**, modeled on `examples/guesthouse_agentified`. |
| **3. Courier B Subsystem (`pelicar-deliveries`)** | Static Origin 3 (Separate GitHub Pages org) | Specialist multi-agent network (dispatch delegating to coverage and pricing specialists) exposing the exact same bridge actions with an independent pricing model—proving heterogeneous internal designs interoperate under one contract. | **Build new**. |
| **4. Browser Runtime Subsystem (`runtime/`)** | Copied into all 3 origins | Network validation gate, ReAct agent loop, budget enforcement, consent cards, CRUSE renderer, BYOK & OAuth2+PKCE (`otari-connect.js`, `openrouter-connect.js`), `sly_data` redaction, trace bus, and bridge transport (`action-transport.js`). | **Reuse byte-for-byte** from `skills/agentify-website/runtime/`. |
| **5. Order-Envelope Toolkit & Hardening Patch** | `/schemas`, `/tests/adversarial`, `/patches` | Five JSON Schemas, `partner_rules` instruction templates, adversarial peer fixtures (injection, lying-quote, hung peer), `< 1-hour` courier onboarding guide, and `AbortController` timeout/cancel patch proposed upstream as a PR. | **Build new** (targets Potential Impact). |
| **6. Build, CI & Verification Subsystem** | GitHub Actions + Node 22+ scripts | Runs `build_network.mjs --check`, `check_partner.mjs`, Node linking (`L1–L11`), site, and adversarial suites, `L8` byte-integrity checks, headless Chrome (`C1–C11`), and nightly cross-origin CORS smoke tests. | **Reuse & extend** `skills/agentify-website/scripts/` and `tests/linking/`. |

### 6.2 Shared Order-Envelope Contract (5 JSON Schemas)
The five schemas ride inside existing runtime-validated bridge action arguments and structured CRUSE outputs—introducing zero new transport protocols:

1. **`quote.request` (No PII):** `{ pickup, dropoff, ready_at (ISO-8601), window (ISO-8601), items: [{ name, qty }], notes (no PII) }`
2. **`quote.offer`:** `{ courier (network URL), currency (ISO-4217), price_minor (int), eta_minutes (int), window (ISO-8601), valid_until (ISO-8601), constraints: [string] }`
3. **`order.request` (No PII):** `{ quote_ref, pickup, dropoff_zone (no street address), contact_mode: "visitor-types-in-window", items }`
4. **`order.receipt` (Reference-Only, No PII):** `{ order_ref, status: "confirmed" | "declined" | "cancelled", accepted_window (ISO-8601), courier_contact (courier-owned URL) }`
5. **`order.status`:** `{ order_ref, state: "confirmed" | "in_transit" | "delivered" | "not_found", as_of (ISO-8601) }`

* **Grounded Pricing Guardrail:** Restaurant instructions forbid fabricating or altering courier prices or ETAs; every displayed figure must come verbatim from a `quote.offer` bridge read.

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

* **Deliberately Distinct Providers:** Deploying across GitHub Pages and Cloudflare Pages proves true cross-origin operational independence.
* **Header & Framing Parity:** Production static host headers must mirror `scripts/serve_site.mjs`—returning CORS headers on public JSON artifacts (`agent-manifest.json`, `*.network.json`, `links.json`, `.well-known/*`) and permitting authorized framing on `bridge/` pages.
* **Local Multi-Origin Development Caveat:** Because BYOK profiles mirror into a shared cookie on loopback hosts (`linking.md`, case `C7`), local multi-site testing uses three distinct loopback hostnames and low-limit keys.

---

## 8. Security Architecture, Execution Budgets & Observability

### 8.1 Seven Enforced Security Boundaries (Testable Invariants)
1. **Consent-First:** Zero HTTP traffic reaches any peer origin before explicit visitor approval on the consent card; declining sends nothing (`L1`, `C1`).
2. **Fail-Closed Origin Policy:** `peer_policy` defaults to closed with per-hop `allowed_peers` enforcement (`L7`, `L10`).
3. **Credential Isolation:** Visitor API keys remain browser-confined and attach only to requests to the selected LLM router—never in peer headers, URLs, prompts, or traces (`L1`, `L3`, `C3`).
4. **PII & Private-Context Isolation:** `sly_data` is deny-by-default across origins and scrubbed via `redactSlyData` in traces; zero visitor PII enters bridge arguments or model prompts (`C10`, `C11`).
5. **Runtime-Owned Confirmation:** External agent text can never authorize a write; only visitor interaction with the CRUSE card and courier write window binds proposal ID, origin, arguments, and receipt (`submitActions`).
6. **Accurate Outcome Reporting & No Silent Failure:** Declines, refusals, over-budget skips, and unknown outcomes surface visibly in chat and trace; unknown write outcomes are never reported as success and never auto-retried (Spec §3.1).
7. **Closed Code Sandbox:** Zero coded-tool bundles ship in MVP so arbitrary peer code execution remains disabled by construction.

### 8.2 Hard Runtime Budgets (`engine.js` `_makeCtx`)
* **Peer Calls:** Max `4` partner calls per message; max `1` call per unique partner (`L6`).
* **Agent & Step Limits:** Max `24` total agent calls; `12` default steps per agent; nesting depth `5`; cycle detection fails closed.
* **Timeouts & Economics:** `90 s` elapsed turn deadline (checked at call start); `3-minute` shared write-window timeout; observed partner call cost ≈ `2,500` tokens.

### 8.3 Observability
The runtime trace bus (`trace.js`) and Agents Panel (`ui.js`) provide observable execution—recording contacted origins, consent decisions, tool calls (with redacted `sly_data`), HTTP status codes on provider errors, and receipts without ever logging API keys or visitor PII. Nightly GitHub Actions smoke tests verify live HTTPS/CORS reachability across all three origins.

---

## 9. Architecture Decision Records (Preserved)

| ADR | Preserved Decision | Rationale & Accepted Trade-Offs |
| :--- | :--- | :--- |
| **ADR-001** | **Purely Static Multi-Origin Browser Execution** (rejects Hybrid FastAPI/DB backend). | Strictly honors MVP Profile 0.2 §3.2; removes server-side security/infra surface; verified by 105 passing repo tests. *Trade-off:* Tab-scoped state only; no durable order DB or background tasks in MVP. |
| **ADR-002** | **5-Schema Order-Envelope Contract over Native Bridge Actions + CRUSE.** | Zero transport protocol invention; runtime-validated JSON Schemas; PII stays inside courier write windows; `< 1-hour` third-party onboarding. *Trade-off:* Convention-based versioning without runtime schema negotiation. |
| **ADR-003** | **Reuse `skills/agentify-website/runtime/` Byte-for-Byte + Targeted Timeout/Cancel Hardening.** | Preserves Stage One conformance (`L8` byte parity) while addressing the documented `remote.js` no-timeout hang risk via an upstreamable PR (local patch documented if applied). |
| **ADR-004** | **Standards Adoption:** MVP Profile 0.2, Neuro SAN HOCON/JSON, JSON Schema, MCP client, OAuth 2.0 + PKCE (Otari/OpenRouter); optional static A2A Agent Card & NANDA Index; monitor WebMCP; exclude x402. | Maximizes real-world interoperability without taking dependencies on unstandardized drafts or non-MVP payment rails. |

---

## 10. Assumptions, Constraints & Unresolved Questions

### Assumptions & Known Runtime Constraints
* **Pinned Specification Assumption:** Tag `0.1.0` (commit `e4a8727`, 2026-11-12 03:57:53 UTC, MVP Profile 0.2) governs per DevPost cutoff rules, while outputs remain 0.3-compatible because the 0.2→0.3 diff is editorial-only.
* **Known Runtime Sharp Edges (`linking.md` & `SKILL.md`):**
  1. `remote.js` sets no fetch timeout on partner manifest/network fetches, and the `90 s` deadline is checked only at call start.
  2. Caller-page write actions run without a runtime-owned visitor-first dialog (mitigated by site-owned confirmation dialogs).
  3. Consent cards display only the first `140` characters of a peer request while sending the full payload.
  4. Every agent in a network sees every `website_*` tool of that network.

### Unresolved Questions (Tracked for Verification Before Release)
1. **Organizer Spec & Validator Clarifications (Discussion #54):** Whether Stage One validates strictly against 0.2 vs. 0.3, whether extra metadata files (e.g., `/.well-known/agent-card.json`) are ignored or rejected, and whether an official submission conformance script will ship remain unanswered.
2. **Runtime `link_slots` Validation Discrepancy (Discussion #44):** Differing `link_slots` handling between runtime validation entry points remains unconfirmed.
3. **Headless Chrome Cross-Origin Write Execution (`C1–C11`):** The 11-case headless Chrome suite (including live cross-origin bridge writes, PII isolation, and third-party storage behavior) was documented in the repository but not executed in the Phase 1 forensic environment.
4. **Private-Context Destination Scoping Tests:** `redactSlyData` is confirmed in traces, but destination-network-identity scoping for `sly_data` lacks dedicated automated tests.
5. **Default Model Latency & Cost Benchmarks:** Multi-site tool-calling reliability and latency on the default hosted Otari model (`alibaba/qwen3.8-flash`) have not yet been empirically measured.

---

## 11. Verification Architecture (4-Layer Interoperability Proof)

1. **Layer 1 — Stage One Profile Checks (`/docs/conformance/`):** Scripted execution of all seven MVP Profile §6 checks against the three live HTTPS origins, plus `build_network.mjs --check` and `check_partner.mjs` outputs archived as evidence.
2. **Layer 2 — Node Linking & Adversarial Harness:** Borrowed `tests/linking/linking.test.mjs` (`L1–L11`), site action suites, and new adversarial fixtures (prompt-injection peer, lying-quote peer, hung peer, and non-retrying `UnknownOutcome` reconciliation).
3. **Layer 3 — Live Cross-Host Browser:** Headless Chrome assertions (`C1–C11` subset) across three distinct hostnames verifying iframe reads, write-window PII isolation ("no model request held a typed detail"), and zero key leakage.
4. **Layer 4 — Unaffiliated External Peer:** Live cross-origin read call involving at least one external community website from `docs/agentic_websites.md`.

---

## 12. Primary Evidence Sources Register

* **Challenge Rules & Official Repo:** DevPost Rules & Overview (`cognizant-agenticweb.devpost.com`, sections 1, 2, 4, 6, 8); `cognizant-ai-labs/agentic-web` at tag `0.1.0` (`e4a8727`) and HEAD (`d67755e`); `docs/worldwide_agentic_web_mvp_spec.md`; `skills/agentify-website/SKILL.md`; `references/linking.md`; `runtime/engine.js` and `runtime/README.md`; executed Node suites (`tests/linking/linking.test.mjs`, `examples/guesthouse_agentified`, `examples/pizza_restaurant_agentified`, `build_network.mjs --check`); `docs/agentic_websites.md`.
* **External Standards:** MCP Spec `2025-11-25` (and `2026-07-28` RC); A2A Protocol `1.0` (Linux Foundation); WebMCP Chrome 146 preview (monitor-only); `nsdeploy` (`53a787c`); Neuro SAN HOCON Reference; Mozilla Otari; NANDA Index.
* **Research Reports Reconciled:** Phase 1 Forensic Analysis & ADR (`Open_Agentic_Web_Challenge_Forensic_Analysis_and_ADR`), Executive Summary (`Executive Summary.pdf`), and Forensic Blueprint (`Architecting the Interoperable Agentic Web`, whose backend worker proposal was rejected against executed repository evidence).
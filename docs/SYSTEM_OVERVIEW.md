# System Overview: MarrowDash (Open Agentic Web Reference)

**File Path:** `architecture/SYSTEM_OVERVIEW.md`  
**Conformance Baseline:** Open Agentic Web MVP Profile 0.2 (repository tag `0.1.0`, commit `e4a8727`, 6 Nov 2026), maintained 0.3-compatible  
**Official Repository:** `github.com/cognizant-ai-labs/agentic-web` (inspected at HEAD `d67755e`; release `0.2.1`)  
**Challenge Submission Window:** 11 November 2026 (20:00 PT) – 11 January 2027 (08:00 PT)

---

## 1. Executive Summary & Problem Statement

Today's websites are built for human visual navigation and implicit business logic, leaving autonomous AI agents facing fragmented APIs, undocumented endpoints, and inconsistent data formats[cite: 1, 3]. Without open standards, personal AI agents remain confined to closed platforms[cite: 5]. The **Open Agentic Web Challenge** addresses this interoperability gap by requiring public websites to publish declarative, data-only JSON agent networks that execute directly in a standard web browser using user-controlled LLM keys (BYOK)[cite: 1, 2, 3, 4, 5].

Forensic inspection of the official `cognizant-ai-labs/agentic-web` repository established three foundational facts:
* **The protocol and runtime layers already exist and are test-verified:** The repository ships a working 30-file browser runtime (an edited Apache-2.0 copy of `nsdeploy` at commit `53a787c`), an agentification skill with build/serve/partner-check tooling, and four worked examples. Executing the repository's test suites in Node v24.22.3 passed **105 automated tests with 0 failures** (63 linking tests, 34 guesthouse tests, 8 pizza tests), plus a clean `build_network.mjs --check` run on the guesthouse bundle.
* **Infrastructure categories are already occupied:** Roughly twenty live community agentic websites already exist in `docs/agentic_websites.md`, covering directories/trust checkers (Agent Atlas), manifest signing (NandaSeal), conformance/egress auditing (AegisWeave, ScopeGate), adversarial probing (Agent Crash Test), and DAG workflow composition (MeshWeave).
* **The flagship commerce coordination journey remains unshipped:** Although the repository's README pitches a restaurant-to-delivery ordering scenario, the shipped pizza example stops at simulated delivery and marks its public MCP order facade unavailable (`agent-mcp.json`).

**MarrowDash** is the locked architectural solution to this gap: a purely static, browser-executed, multi-origin order-and-delivery coordination reference consisting of one restaurant agentic website (`little-oven`), two independently hosted courier agentic websites (`kestrel-express` and `pelicar-deliveries`), a shared five-schema order-envelope contract over existing bridge actions, a structured CRUSE quote-comparison UX, an unknown-outcome status reconciliation pattern required by MVP Profile §3.1, and a reusable community toolkit.

---

## 2. Project Classification & Goals

### Classification & Decision Drivers
* **System Classification:** Hackathon MVP + Reusable Community Toolkit (not a multi-tenant SaaS).
* **Conformance Gate (Stage One):** Pass/fail compliance with the pinned **MVP Profile 0.2** specification (`e4a8727` / tag `0.1.0`).
* **Judging Alignment (Stage Two):** Equally weighted across **Technological Implementation** (effective reuse of the spec/runtime), **Design** (coherent product UX via CRUSE forms, dialogs, and receipts rather than chat-only output), **Potential Impact** (shared schemas, adversarial fixtures, and upstream PRs), and **Quality of the Idea**.
* **Schedule Reality:** Sized for completion well ahead of the 11 January 2027 (08:00 PT) deadline (~48 days from 24 Nov 2026).

### Primary Goals
1. **Pass Stage One Conformance:** Publish valid `agent-manifest.json`, resolved `*.network.json`, `links.json`, and browser runtime bundles across three independent HTTPS origins with CORS headers[cite: 1, 2, 4, 5].
2. **Prove End-to-End Multi-Origin Interoperability:** Execute a complete browser-only transaction—menu/cart grounding, consented cross-origin quote reads from two independent couriers, CRUSE side-by-side comparison, PII-safe order placement in the chosen courier's write window, reference-only receipt return, and post-order status verification.
3. **Implement Spec §3.1 Outcome Accuracy:** Treat unknown write outcomes honestly—never reporting unknown outcomes as success and never autonomously repeating a write, reconciling instead via read-only status checks.
4. **Harden Documented Runtime Gaps:** Address the lack of partner-fetch timeouts/turn cancellation (isolated as a patch + upstream PR) and mitigate caller-page write-dialog deviations with site-owned confirmation dialogs.
5. **Deliver Community Impact:** Publish the five order-envelope JSON Schemas, instruction templates, and adversarial peer test fixtures so any third-party courier can join the contract.

---

## 3. System Boundaries

### Inside the System Boundary (MVP Scope)
* **Three Static Agentic Websites:** `little-oven` (restaurant caller), `kestrel-express` (minimal single-agent courier), and `pelicar-deliveries` (specialist multi-agent courier).
* **Browser Runtime (`runtime/`):** Copied verbatim from `skills/agentify-website/runtime/` for execution, validation, consent cards, budgets, CRUSE rendering, BYOK/OAuth2+PKCE, and bridge transport.
* **Order-Envelope Contract & Toolkit:** Five JSON Schemas (`quote.request`, `quote.offer`, `order.request`, `order.receipt`, `order.status`), instruction templates, adversarial peer fixtures, and the timeout/cancel patch.
* **Verification & Submission Artifacts:** Automated Node linking/site/adversarial suites, headless Chrome cross-host checks (`C1–C11`), archived MVP Profile §6 conformance outputs, nightly CORS smoke tests, screenshots, description, Otari disclosure/feedback, and a < 2-minute demo video.

### Outside the System Boundary (Explicit MVP Exclusions)
* **No Application Server or Central Database:** No Python/FastAPI backend worker, server-side agent runtime, or persistent database (explicitly not required by MVP Profile 0.2 §1 & §3.2).
* **No Payments or Settlement Rails:** Payments, escrow, wallets, and x402 settlement are excluded.
* **No Durable, Background, or Scheduled Tasks:** Execution is strictly tab-scoped per MVP Profile §1.1.
* **No Coded-Tool Bundles or Runtime Manifest Signing:** Origins ship zero coded-tool bundles (keeping the Web Worker sandbox closed); runtime signature verification (e.g., NandaSeal) is out of MVP scope.
* **No Custom Registry, Analytics, Mobile Layout, or Multi-Language Support:** Saturated community categories and non-MVP extras are excluded.

---

## 4. Actors & Roles

| Actor | Type | Responsibilities & Interactions |
| :--- | :--- | :--- |
| **Visitor (Customer / Reviewer / Judge)** | Human | Interacts with the restaurant UI and CRUSE forms; configures BYOK or uses hosted Otari/OpenRouter; explicitly approves or declines cross-origin consent cards; enters personal contact details directly inside the chosen courier's write window. |
| **Restaurant Publisher (`little-oven`)** | Site Owner | Hosts the caller website, static agent bundle, local `website_*` menu/cart/checkout actions, `links.json` peer bindings, and fail-closed `allowed_peers` policy. |
| **Independent Courier Publishers (`kestrel-express`, `pelicar-deliveries`, Third Parties)** | Peer Site Owners | Host independent static HTTPS origins exposing the shared order-envelope bridge reads (`coverage`, `quote`, `status`) and bridge write (`request_delivery`) with distinct internal agent networks and pricing models. |
| **LLM Router (Hosted Otari / OpenRouter)** | External Service | Sole credentialed external endpoint receiving visitor API keys (BYOK) or serving publisher-funded default inference; executes model turns for the browser runtime. |
| **Community Ecosystem & Registries (Optional)** | External Peers | Optional NANDA Index listing for discovery, plus unaffiliated community agentic websites from `docs/agentic_websites.md` used for external-peer interoperability verification[cite: 2, 4]. |

---

## 5. Architecture Style & Governing Principles

### Locked Style: Purely Static, Browser-Executed, Multi-Origin Federated Architecture
* **Static Publication, Browser Execution:** Everything that interoperates is a static HTTPS file (`agent-manifest.json`, resolved `*.network.json`, `links.json`, and `bridge/` assets); all agent execution runs inside the visitor's browser tab.
* **Fetch-and-Run-Locally Composition:** There is no remote agent execution in MVP Profile 0.2[cite: 2, 4]. After visitor consent, the caller's runtime fetches a peer's manifest and network JSON over CORS GET and executes the peer's network locally inside the caller's tab on the caller's active LLM router.
* **Origin-Isolated Bridge Actions:** Cross-site reads run inside an origin-isolated iframe on the peer's domain (gated by `callerOrigins`), while cross-site writes open a peer-owned browser window (`3-minute` limit) where the visitor enters personal details and returns a reference-only receipt[cite: 2, 4].
* **Declarative, Data-Only Networks:** Agent networks are authored in Neuro SAN HOCON and published as fully resolved JSON with zero local file paths, environment variables, or undeclared peer code[cite: 2, 3, 4, 5].

### Reconciliation of Conflicting Proposals
One research report (`Architecting the Interoperable Agentic Web`, which lacked direct access to the official repository's source code) proposed a **Hybrid Browser-Backend Model** adding an ephemeral Python/FastAPI worker, PostgreSQL, and OAuth 2.1 OBO delegation. That proposal is **rejected for MVP** because direct inspection and execution of `cognizant-ai-labs/agentic-web` proved that MVP Profile 0.2 mandates static, browser-executed conformance without server-side agent orchestration, and the shipped runtime + bridge transport already solves cross-origin reads and PII-safe writes natively[cite: 2, 4, 5].

---

## 6. Major Subsystems & Component Responsibilities

| Subsystem | Origin / Location | Core Responsibilities | Build vs. Reuse |
| :--- | :--- | :--- | :--- |
| **1. Restaurant Site (`little-oven`)** | Static Origin 1 (GitHub Pages)[cite: 2, 4] | Menu grounding, cart and demo checkout `website_*` actions (with `cart_version` and confirmation dialog), requesting quotes from two courier peers, rendering CRUSE comparison cards, invoking the chosen courier's write window, and displaying receipts/status[cite: 2, 4]. | **Adapt** `examples/pizza_restaurant_agentified`[cite: 2, 4]. |
| **2. Courier A (`kestrel-express`)** | Static Origin 2 (Cloudflare Pages)[cite: 2, 4] | Minimal single-agent network exposing shared bridge reads (`get_delivery_coverage`, `get_delivery_quote`, `get_delivery_status`) and shared bridge write (`request_delivery`) with its own styled confirmation window and bridge-window order ledger[cite: 2, 4]. | **Build new**, modeled on `examples/guesthouse_agentified`[cite: 2, 4]. |
| **3. Courier B (`pelicar-deliveries`)** | Static Origin 3 (Separate GitHub Pages org)[cite: 2, 4] | Specialist multi-agent network (dispatch delegating to coverage and pricing agents) implementing the exact same bridge contract with an independent pricing model[cite: 2, 4]. | **Build new** to prove independent internal designs under one contract[cite: 2, 4]. |
| **4. Browser Runtime (`runtime/`)** | Copied into all 3 origins[cite: 2, 4] | Network validation gate, ReAct agent loop, composition budgets, consent cards, CRUSE rendering, BYOK/OAuth2+PKCE (`otari-connect.js`, `openrouter-connect.js`), `sly_data` redaction, trace bus, and bridge transport[cite: 2, 4]. | **Reuse byte-for-byte** from `skills/agentify-website/runtime/`[cite: 2, 4]. |
| **5. Order-Envelope Toolkit & Hardening Patch** | Public Repo (`/schemas`, `/tests/adversarial`, `/patches`)[cite: 2, 4] | Five JSON Schemas, instruction templates, adversarial peer fixtures (injection, lying-quote, hung peer), and the `AbortController` timeout/cancel patch proposed upstream as a PR[cite: 2, 4]. | **Build new** (targets Potential Impact)[cite: 2, 4]. |
| **6. Build, CI & Verification Harness** | GitHub Actions + Node 22+ scripts[cite: 2, 4] | Runs `build_network.mjs --check`, `check_partner.mjs`, Node linking (`L1–L11`), site, and adversarial suites, `L8` byte-integrity checks, headless Chrome (`C1–C11`), and nightly cross-origin CORS smoke tests[cite: 2, 4]. | **Reuse & extend** `skills/agentify-website/scripts/` and `tests/linking/`[cite: 2, 4]. |

---

## 7. Deployment Model

* **Three Independent Static HTTPS Origins:** Deployed across deliberately different static hosting providers—**GitHub Pages** (`little-oven`), **Cloudflare Pages** (`kestrel-express`), and a separate **GitHub Pages** org/account (`pelicar-deliveries`)—to prove operational independence[cite: 2, 4].
* **Header & CORS Parity:** All public JSON files (`agent-manifest.json`, `*.network.json`, `links.json`, `.well-known/*`) are served over HTTPS with CORS headers, and bridge pages allow framing for authorized caller origins (mirroring `scripts/serve_site.mjs`)[cite: 2, 4].
* **Client-Side Credential Storage:** BYOK profiles live in origin-scoped browser storage (`byok.js`); the LLM router (`api.otari.ai` or OpenRouter) is the sole external credentialed endpoint[cite: 2, 4].
* **Local Multi-Site Testing Rule:** Because loopback hosts mirror BYOK profiles into a shared cookie (`linking.md`, case `C7`), local development runs on three distinct loopback hostnames with low-limit dev keys[cite: 2, 4].
* **Optional Stretch (Not MVP):** A small read-only MCP facade for menu reads by external agents and optional NANDA Index listing[cite: 2, 4].

---

## 8. End-to-End System Structure

### System Context Diagram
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
# Component Design: MarrowDash (Open Agentic Web Reference)

**File Path:** `architecture/COMPONENT_DESIGN.md`  
**Architecture Style:** Static Multi-Origin Federated + Lightweight Hexagonal (Ports & Adapters) + Strategic DDD Bounded Contexts  
**Conformance Baseline:** Open Agentic Web MVP Profile 0.2 (tag `0.1.0`, commit `e4a8727`), maintained 0.3-compatible  
**Companion Documents:** `architecture/AGENT_ARCHITECTURE.md`, `architecture/SYSTEM_ARCHITECTURE.md`, `architecture/ARCHITECTURE_DECISIONS.md`

---

## 1. Component Architecture & Hexagonal Boundaries

Each of the three static origins is designed as an autonomous **Bounded Context** structured internally with **Lightweight Hexagonal Architecture (Ports & Adapters)**:
* **Domain Core (Pure ES Modules):** Zero DOM, `window`, `fetch`, or runtime dependencies. Contains deterministic cart/menu rules, zone coverage, pricing calculations, quote expiry checks, and schema validation. Directly executable in Node (`node --test`) without a browser or LLM key.
* **Ports (Contracts):** The five Order-Envelope JSON Schemas (Published Language), local `website_*` action signatures, and the `nsdeploy` bridge/manifest interfaces.
* **Adapters (Thin Glue):** DOM/dialog bindings (`restaurant-actions.js`), cross-origin bridge iframe/window handlers (`bridge/`), page boot scripts (`site.js`), and Node test harnesses (`tests/`).

```mermaid
flowchart LR
  subgraph Site["Single Static Origin (e.g., kestrel-express)"]
    direction TB
    RT["Copied runtime/<br>(nsdeploy engine, runner, ui)"]
    AD_BR["Adapter: bridge/bridge-actions.js<br>(iframe read transport)"]
    AD_WW["Adapter: bridge/write-window.js<br>(top-level popup + localStorage)"]
    CORE["Domain Core: domain/pricing-domain.js<br>(Pure JS: zones, rates, schema checks)"]
    SCH["Ports: /schemas/*.schema.json<br>(5 Order-Envelope Contracts)"]

    RT <--> AD_BR
    RT <--> AD_WW
    AD_BR --> CORE
    AD_WW --> CORE
    CORE -. validates against .-> SCH
  end
```

---

## 2. Repository & Package Structure

```text
marrowdash/
├── schemas/                           # Component 5: Published Order-Envelope Toolkit
│   ├── quote.request.schema.json
│   ├── quote.offer.schema.json
│   ├── order.request.schema.json
│   ├── order.receipt.schema.json
│   └── order.status.schema.json
├── sites/
│   ├── little-oven/                   # Component 1: Restaurant Caller (GitHub Pages)
│   │   ├── index.html                 # Menu UI, Cart UI, Review Dialog, #agent-chat mount
│   │   ├── site.js                    # Boots runtime, injects live grounded state
│   │   ├── domain/restaurant-domain.js# Pure menu, cart, cart_version, price-grounding logic
│   │   ├── restaurant-actions.js      # Thin website_* adapter + focus-guarded review dialog
│   │   ├── agent-manifest.json        # front_man, peer_policy: closed, allowed_peers, actions
│   │   ├── little_oven.hocon          # Authoring source (1 front agent: little_oven_host)
│   │   ├── little_oven.network.json   # Compiled, fully resolved data-only JSON
│   │   ├── links.json                 # Publisher-owned courier peer URLs & consent labels
│   │   ├── runtime/                   # Component 4: Byte-identical nsdeploy runtime copy
│   │   └── .well-known/               # nsdeploy.json / nsdeploy-agent.json
│   ├── kestrel-express/               # Component 2: Courier A (Cloudflare Pages, 1 agent)
│   │   ├── index.html                 # Courier info + top-level status page (?client_order_id=)
│   │   ├── domain/kestrel-domain.js   # Pure flat-rate + per-item pricing & zone rules
│   │   ├── agent-manifest.json
│   │   ├── kestrel.hocon / kestrel.network.json
│   │   ├── links.json
│   │   ├── bridge/
│   │   │   ├── index.html             # Origin-isolated iframe (callerOrigins allowlisted)
│   │   │   ├── bridge-actions.js      # Adapter for get_delivery_quote & get_delivery_status
│   │   │   └── write-window.html / write-window.js  # Confirmation UI + localStorage ledger
│   │   ├── _headers                   # Cloudflare Pages CORS + framing headers
│   │   └── runtime/                   # Byte-identical runtime copy
│   └── pelicar-deliveries/            # Component 3: Courier B (2nd GitHub Pages, multi-agent)
│       ├── index.html                 # Courier info + top-level status page (?client_order_id=)
│       ├── domain/pelicar-domain.js   # Pure distance/surge pricing & zone rules
│       ├── agent-manifest.json
│       ├── pelicar.hocon / pelicar.network.json
│       ├── links.json
│       ├── bridge/                    # Identical 4-action contract, independent styling/ledger
│       └── runtime/                   # Byte-identical runtime copy
├── patches/
│   └── runtime-timeout-cancel.patch   # Component 6: Upstreamable PR (remote.js/action-transport.js/ui.js)
├── scripts/                           # Reused build_network.mjs, serve_site.mjs, check_partner.mjs
├── tests/
│   ├── linking/                       # Component 7: Borrowed L1-L11 + Chrome C1-C11 runner
│   ├── sites/                         # Domain & action unit tests (keyless Node)
│   └── adversarial/                   # injection-peer, lying-quote, hung-peer, unknown-outcome
└── docs/
    ├── conformance/                   # Archived MVP Profile §6 check logs
    └── courier-onboarding.md          # < 1-hour onboarding guide for third-party couriers
```

---

## 3. Detailed Component Specifications

### 3.1 Component 1: Restaurant Caller (`sites/little-oven/`)
Adapted from `examples/pizza_restaurant_agentified`.

| Module | Hexagonal Role | Responsibilities | Key Exports / Interfaces |
| :--- | :--- | :--- | :--- |
| `domain/restaurant-domain.js` | Domain Core | Holds canonical menu catalog (integer minor-unit prices), cart mutations, `cart_version` increment/validation, and `client_order_id` UUID generation. | `getMenu()`, `applyCartUpdate(state, itemId, qty)`, `validateCheckout(state, expectedVersion)` |
| `restaurant-actions.js` | Action Adapter | Exposes `website_*` tools declared in `agent-manifest.json`; validates JSON args; syncs cart DOM; renders focus-guarded review dialog for irreversible local checkout. | `website_get_restaurant_state()`, `website_add_to_cart({ item_id, qty })`, `website_set_cart({ items })`, `website_checkout_demo_order({ cart_version, fulfillment_type })` |
| `site.js` | Runtime Boot Adapter | Calls `boot()` from `./runtime/`, mounts `#agent-chat`, registers `restaurant-actions.js`, and injects live grounded state (menu, cart, `cart_version`, active order refs) per turn. | Page entrypoint (`<script type="module">`) |
| `little_oven.hocon` → `.network.json` | Declarative Agent Spec | Defines `little_oven_host` with grounding rules (never invent prices, `< 120`-char peer requests, Turn 1 quotes / Turn 2 booking, CRUSE comparison, honest `UnknownOutcome` handling). | Compiled by `build_network.mjs --check` |
| `agent-manifest.json` & `links.json` | Policy & Binding Ports | Declares `front_man: "little_oven_host"`, `peer_policy: "closed"`, explicit `allowed_peers`, consent labels, and `actions.agentTools`. | Static CORS JSON |

### 3.2 Component 2: Courier A — Minimal Peer (`sites/kestrel-express/`)
Modeled on `examples/guesthouse_agentified` (write-capable bridge template). Hosted on **Cloudflare Pages**.

| Module | Hexagonal Role | Responsibilities | Key Exports / Interfaces |
| :--- | :--- | :--- | :--- |
| `domain/kestrel-domain.js` | Domain Core | Deterministic zone map (`Zone-A`, `Zone-B`, etc.), flat-rate + per-item minor-unit pricing, 15-minute quote TTL, `order_request` price-match verification (`expected_price_minor`), and order status transitions. | `computeQuote(req, nowMs)`, `verifyOrderRequest(req, quote)`, `lookupOrder(store, refOrClientId)` |
| `bridge/bridge-actions.js` | Read Bridge Adapter | Runs inside `bridge/index.html` iframe; enforces `callerOrigins` allowlist; executes read-only `get_delivery_quote` (with coverage check folded in) and `get_delivery_status`. | `get_delivery_quote(quote_request)`, `get_delivery_status({ order_ref?, client_order_id? })` |
| `bridge/write-window.html` + `.js` | Write Bridge Adapter | Opens as top-level courier window (`3-min` timeout); displays `pickup`, `dropoff_zone`, `items`, and `expected_price_minor`; lets visitor type street address/phone directly; writes confirmed order to courier `localStorage` keyed by both `order_ref` and `client_order_id`; returns reference-only `order_receipt` (zero PII). | `request_delivery(order_request)` → `order_receipt`; `cancel_delivery({ order_ref })` |
| `index.html` | Top-Level Status UI | Branded courier landing page + `?client_order_id=...` status lookup reading unpartitioned courier `localStorage` for `UnknownOutcome` reconciliation. | Browser URL entrypoint |
| `kestrel.network.json` | Declarative Agent Spec | Single ReAct agent (`kestrel_dispatch`) wired to Kestrel's bridge actions. | Compiled by `build_network.mjs --check` |

### 3.3 Component 3: Courier B — Specialist Peer (`sites/pelicar-deliveries/`)
Hosted on a **separate GitHub Pages organization/account**. Implements the **exact same external bridge contract** as Component 2 with two deliberate internal differences:
1. **Multi-Agent Internal Topology (`pelicar.network.json`):** `pelicar_dispatch` (Front Man / Supervisor) delegates zone validation to `coverage_specialist` and dynamic surge/distance tariff calculation to `pricing_specialist`.
2. **Independent Domain Logic (`domain/pelicar-domain.js`):** Different zone definitions, item-weight/distance surcharge model, and distinct constraints (e.g., `["insulated-bag", "max-10-items"]`), ensuring CRUSE comparison cards display genuinely distinct, live quotes.

### 3.4 Component 4: Copied Browser Runtime (`sites/*/runtime/`)
Reused **100% byte-for-byte** from `skills/agentify-website/runtime/` (`nsdeploy` commit `53a787c`, 30 files) so `L8` byte-integrity checks pass verbatim on all deployed origins.

| Runtime Sub-Module | Core Responsibility |
| :--- | :--- |
| `engine.js` (29.8 KB) | Network load, `_compile()` validation gate, `_makeCtx()` budgets (`4/1/24/90 s/12 steps`), `_assertAllowedPeer`, `resolveRemote` (exact name + cycle check), `requestConsent`, `rememberActionPresentation`, `submitActions`, `isPublisherFundedRouter`. |
| `runner.js` (31.5 KB) | ReAct agent loop, tool dispatch, `website_*` invocation, `websiteToolRefusal`. |
| `actions.js` / `action-transport.js` | Action registry, read/write effect enforcement, cross-origin bridge iframe transport (`callerOrigins`), shared write-window transport (`3-min` timeout, dialog focus management). |
| `ui.js` / `cruse.js` / `cruse-render.js` | Chat widget, provider/BYOK settings panel, consent cards, CRUSE structured forms/cards, Agents Panel. |
| `byok.js` / `web-crypto.js` / `otari-connect.js` / `openrouter-connect.js` | Origin-scoped BYOK storage, OAuth 2.0 + PKCE sign-in flows, region-aware Otari gateway (`otk_v1_eu_`). |
| `llm.js` / `model.js` / `provider-error.js` | OpenAI-compatible client, streaming, publisher-funded no-key behavior, Gemini thought-signature retention. |
| `kernel.js` / `hocon.js` / `remote.js` | HOCON parser, `validateNetwork`, `redactSlyData`, `RemoteRegistry` depth (`5`) & cycle control. |
| `trace.js` / `execution-stream.js` / `turn-control.js` | Append-only observable trace bus (zero secrets), streamed turn events, status line. |
| `sandbox.js` / `sandbox-worker.js` | Web Worker coded-tool isolation (remains **unexercised/closed** in MVP). |

### 3.5 Component 5: Order-Envelope Contract Toolkit (`/schemas/`)
All agent tool parameter schemas strictly adhere to Neuro SAN's flat **`type: "object"` + `properties` + `required`** JSON Schema subset (avoiding `anyOf`, `$ref`, or `additionalProperties` inside HOCON `parameters`).

| Schema File | Direction | Required Fields (v2 Reconciled) | Zero-PII / Safety Constraint |
| :--- | :--- | :--- | :--- |
| `quote.request.schema.json` | Caller → Courier (`read`) | `pickup`, `dropoff`, `ready_at`, `window`, `items[]` | `dropoff` is zone-only; `notes` max 120 chars, no PII. |
| `quote.offer.schema.json` | Courier → Caller (`read`) | `quote_ref`, `courier`, `currency`, `price_minor`, `eta_minutes`, `window`, `valid_until`, `constraints[]` | Integer minor units (`price_minor >= 0`); ISO-4217 currency. |
| `order.request.schema.json` | Caller → Courier (`write`) | `client_order_id`, `quote_ref`, `expected_price_minor`, `currency`, `pickup`, `dropoff_zone`, `contact_mode` (`"visitor-types-in-window"`), `items[]` | Zero street address, name, email, or phone; binds expected price for bait-and-switch detection. |
| `order.receipt.schema.json` | Courier → Caller (`write`) | `order_ref`, `client_order_id`, `status` (`confirmed\|declined\|cancelled`), `accepted_window`, `courier_contact` | Reference-only; zero visitor PII crosses back to caller or LLM. |
| `order.status.schema.json` | Courier → Caller (`read`) | `order_ref` (or `client_order_id`), `state` (`confirmed\|in_transit\|delivered\|not_found`), `as_of` | Read-only status snapshot; supports `UnknownOutcome` reconciliation. |

### 3.6 Component 6: Isolated Timeout & Turn-Cancel Hardening Patch (`/patches/`)
Maintained as a clean, upstreamable PR against `cognizant-ai-labs/agentic-web` (without breaking `L8` byte-parity on deployed origins until merged):
* **`remote.js`:** Wraps `fetchManifest` and `fetchText` with an `8 s` `AbortController` linked to the active turn's `AbortSignal`.
* **`action-transport.js`:** Applies a `10 s` `AbortSignal` timeout to cross-origin bridge iframe reads (matching `C8`'s 10-second bridge wait).
* **`llm.js` & `ui.js`:** Propagates the turn `AbortSignal` to in-flight LLM router `fetch` calls and exposes a visible **"Cancel turn"** button in the chat header.

### 3.7 Component 7: Build, Verification & Adversarial Test Harness (`/scripts/`, `/tests/`)
* **Reused Scripts:** `build_network.mjs --check` (HOCON → JSON + structural/manifest/bridge/partner lint), `serve_site.mjs` (CORS-correcting local multi-origin server), `check_partner.mjs` (partner preflight reachability).
* **Borrowed Linking & Browser Suites:** `tests/linking/linking.test.mjs` (`L1–L11`) and `tests/linking/chrome/run_linking_check.mjs` (`C1–C11`).
* **New Adversarial Fixtures (`tests/adversarial/`):**
  * `injection-peer.test.mjs` — Peer instructions try to trigger unauthorized checkout or exfiltrate state; verifies 0 unauthorized writes.
  * `lying-quote.test.mjs` — Peer changes price between `quote_offer` and write window; verifies `expected_price_minor` mismatch detection.
  * `hung-peer.test.mjs` — Mock peer stalls manifest/bridge response; verifies `/patches/` `AbortController` aborts cleanly without freezing the turn.
  * `unknown-outcome.test.mjs` — Write window closes without returning `order_receipt`; verifies `UnknownOutcome` state, 0 autonomous retries, and `courier_contact?client_order_id=...` reconciliation.

---

## 4. Static Hosting & Header Configuration Contract

Every origin must replicate `scripts/serve_site.mjs` headers in production CDN configuration:

| Artifact Path | Required HTTP Headers | Purpose |
| :--- | :--- | :--- |
| `/agent-manifest.json`, `/*.network.json`, `/links.json`, `/.well-known/*` | `Access-Control-Allow-Origin: *`<br>`Content-Type: application/json; charset=utf-8` | Enables cross-origin CORS GET by peer browser runtimes (MVP Profile §3.2). |
| `/bridge/index.html` | **Must NOT send** `X-Frame-Options: DENY`; set `Content-Security-Policy: frame-ancestors https://<little-oven-origin> ...` (or `*` for open contract reads) | Allows authorized caller origins to mount the origin-isolated read bridge iframe. |
| `/bridge/write-window.html` | Standard HTTPS; `Cross-Origin-Opener-Policy: unsafe-none` (allows `window.opener` `postMessage` receipt return) | Ensures reference-only `order_receipt` reliably posts back to the caller tab. |

---

## 5. Component-Level Verification Commands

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
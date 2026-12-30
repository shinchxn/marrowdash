# Implementation Roadmap: MarrowDash (Open Agentic Web Reference)

**File Path:** `architecture/IMPLEMENTATION_ROADMAP.md`  
**Planning Baseline:** 25 November 2026 → **Submission Deadline: 11 January 2027 (08:00 PT / 16:00 UTC)** (47 calendar days; includes a 3-day pre-deadline freeze buffer)  
**Conformance Target:** Open Agentic Web MVP Profile 0.2 (tag `0.1.0`, commit `e4a8727`), maintained 0.3-compatible  
**Approved Architecture Constraints:**
* Purely static, browser-executed, 3-origin federated system (`little-oven` on GitHub Pages, `kestrel-express` on Cloudflare Pages, `pelicar-deliveries` on a 2nd GitHub Pages org) — **zero backend servers, databases, payment rails, or coded-tool bundles** (`ADR-001`).
* **100% byte-identical deployed `runtime/`** (`skills/agentify-website/runtime/`, `nsdeploy` `53a787c`, `L8` green); turn-level `AbortController` timeout/cancel hardening isolated in `/patches/runtime-timeout-cancel.patch` + upstream PR (`ADR-003`).
* **Minimal heterogeneous topologies:** 1-agent caller (`little_oven_host`), 1-agent Courier A (`kestrel_dispatch`), 2-agent Courier B (`pelicar_dispatch` → `zone_pricing_specialist`) (`ADR-007`).
* **4 canonical bridge actions** (`get_delivery_quote` with coverage folded in, `request_delivery`, `get_delivery_status`, `cancel_delivery`) over **5 Order-Envelope JSON Schemas** (`/schemas/v1/`, including `client_order_id`, `expected_price_minor`, `currency`, and `additionalProperties: false` on `order.receipt`) (`ADR-002`, `ADR-005`, `ADR-006`).
* **Two-turn `L6`-safe flow**, `< 120`-char peer request summaries, and **0 autonomous write retries** on `UnknownOutcome` reconciled via top-level `courier_contact?client_order_id=...` (`ADR-005`, `ADR-006`).

**Status:** Planning Artifact Only — No Implementation Started.

---

## 1. Implementation Phases (47-Day Schedule)

| Phase | Target Window | Focus | Exit Milestone |
| :--- | :--- | :--- | :--- |
| **Phase 0: Foundation, Contracts & CI** | Days 1–5 (Nov 25 – Nov 29) | Lock hosting URLs (`OQ-008`), vendor byte-identical `runtime/` & `scripts/`, freeze `/schemas/v1/`, bootstrap CI (`build --check`, `L8`, `node --test`). | **M1** — Contract & CI Baseline Green |
| **Phase 1: Restaurant Caller (`little-oven`)** | Days 6–12 (Nov 30 – Dec 6) | Pure restaurant domain core, `website_*` adapters (`cart_version` + site-owned checkout dialog), UI/CRUSE layout, 1-agent `little_oven.hocon` → `.network.json`. | **M2** — Local Restaurant Agentified & Tested |
| **Phase 2: Independent Couriers & Contract Parity** | Days 13–20 (Dec 7 – Dec 14) | Build `kestrel-express` (1-agent) and `pelicar-deliveries` (2-agent) in parallel, bridge iframes, top-level write/status pages, and pass `CT-01`–`CT-10` on both. | **M3** — 3-Origin Local Interop & Contract Parity |
| **Phase 3: Hardening Patch, Adversarial Suite & Toolkit** | Days 21–28 (Dec 15 – Dec 22) | Build `/patches/runtime-timeout-cancel.patch` + upstream PR, adversarial test suite (`injection`, `lying-quote`, `hung-peer`, `unknown-outcome`, `sly_data`), and `< 1-hr` courier onboarding toolkit. | **M4** — Security & Resilience Hardened (`SG-1`) |
| **Phase 4: Multi-Origin Deployment, Chrome Matrix & Benchmarks** | Days 29–37 (Dec 23 – Dec 31) | Deploy 3 live HTTPS origins with header parity, run Chrome `C1–C11` & storage-partitioning proof, run `N = 10` Otari/BYOK benchmarks, verify external community peer, archive `/docs/conformance/`. | **M5** — Live Interop, Benchmarks & Stage One Certified (`SG-2`, `CG-1`) |
| **Phase 5: Demo Production, Freeze & Submission** | Days 38–45 (Jan 1 – Jan 8, 2027) | Rehearse twice live (Otari + judge BYOK), record `< 120 s` YouTube video, capture screenshots, finalize DevPost text + Otari feedback, submit with 3-day buffer before Jan 11. | **M6** — Submission Complete (`CG-2`) |

---

## 2. Component Ownership Matrix

Assigning explicit ownership prevents drift across the three independent origins and shared toolkit (single-developer or small-team role mapping):

| Component / Subsystem | Primary Owner Role | Owned Paths | Key Responsibility |
| :--- | :--- | :--- | :--- |
| **Foundation, Runtime & CI** | Platform / DevOps Lead | `runtime/`, `scripts/`, `.github/workflows/`, `patches/` | Maintain `L8` byte-identical `runtime/`, `build_network.mjs --check`, nightly CORS smoke job, and upstream timeout/cancel PR. |
| **Order-Envelope Toolkit** | Contract / Protocol Architect | `schemas/v1/`, `tests/contracts/`, `docs/courier-onboarding.md` | Own 5 Draft 2020-12 JSON Schemas, flat HOCON schema alignment, `CT-01`–`CT-10` golden fixtures, and `< 1-hr` onboarding guide. |
| **Origin 1: `little-oven`** | Caller Frontend / Agent Engineer | `sites/little-oven/` | Own menu/cart domain core, `restaurant-actions.js` (`cart_version` + checkout dialog), CRUSE quote-comparison UX, `little_oven.hocon`, `links.json`, `allowed_peers`. |
| **Origin 2: `kestrel-express`** | Courier A Engineer | `sites/kestrel-express/` | Own flat-rate domain core, 1-agent `kestrel.hocon`, bridge iframe, top-level write window, `index.html?client_order_id=`, Cloudflare `_headers`. |
| **Origin 3: `pelicar-deliveries`** | Courier B Engineer | `sites/pelicar-deliveries/` | Own dynamic/distance domain core, 2-agent `pelicar.hocon`, identical 4-action bridge + write/status pages, 2nd GitHub Pages config. |
| **Security, QA & Conformance** | QA / Security Engineer | `tests/linking/`, `tests/adversarial/`, `tests/perf/`, `docs/conformance/` | Own `L1–L11`, Chrome `C1–C11`, adversarial fixtures, `N = 10` Otari/BYOK benchmarks, external peer test, and MVP Profile §6 archive. |
| **Demo & Submission** | Product / Demo Producer | `docs/UX_AND_DEMO_SCRIPT.md`, DevPost assets | Own `< 120 s` storyboard, live rehearsals, video recording (0 visible keys), screenshots, description, and Otari disclosure. |

---

## 3. Task Dependency Graph, Parallelizable Work & Critical Path

```mermaid
flowchart LR
  T001["T-001<br>Scaffold & Runtime"] --> T002["T-002<br>v1 Schemas & Fixtures"]
  T001 --> T003["T-003<br>CI & L8 Gate"]
  T002 --> T004["T-004<br>Restaurant Domain"]
  T004 --> T005["T-005<br>Restaurant Actions & UI"]
  T005 --> T006["T-006<br>little_oven HOCON"]

  T002 --> T007["T-007<br>Kestrel Express (Origin 2)"]
  T002 --> T008["T-008<br>Pelicar Deliveries (Origin 3)"]

  T006 --> T009["T-009<br>Contracts & 3-Host Local"]
  T007 --> T009
  T008 --> T009

  T003 --> T010["T-010<br>Timeout/Cancel Patch PR"]
  T009 --> T011["T-011<br>Adversarial Suite"]
  T010 --> T011
  T009 --> T012["T-012<br>Community Toolkit Docs"]

  T009 --> T013["T-013<br>3-Origin Live Deploy"]
  T011 --> T014["T-014<br>Chrome C1-C11 & Storage"]
  T013 --> T014
  T013 --> T015["T-015<br>N=10 Perf Benchmark"]
  T013 --> T016["T-016<br>Ext Peer & §6 Archive"]

  T014 --> T017["T-017<br>UX Script & Rehearsals"]
  T015 --> T017
  T016 --> T017
  T012 --> T018["T-018<br>Video & DevPost Submit"]
  T017 --> T018
```

### 3.1 Critical-Path Tasks (Zero Slack — Protect Schedule Aggressively)
**`T-001` → `T-002` → `T-004` → `T-005` → `T-006` → `T-009` → `T-013` → `T-014` / `T-015` → `T-017` → `T-018`**
* **Highest Schedule Risks on Critical Path:**
  1. `T-014` (Chrome `C1–C11` + third-party storage partitioning verification across real origins, `OQ-004`/`OQ-005`).
  2. `T-015` (`N = 10` latency/reliability tuning on hosted Otari `alibaba/qwen3.8-flash` under the `90 s` budget, `OQ-007`).
  3. `T-013` (multi-provider CORS / `frame-ancestors` / `COOP` header parity across GitHub Pages and Cloudflare Pages).

### 3.2 Parallelizable Work Tracks
* **Track A (After `T-001`):** `T-003` (CI & `L8` pipeline) runs in parallel with `T-002` (v1 schemas).
* **Track B (After `T-002`):** `T-004`–`T-006` (`little-oven`), `T-007` (`kestrel-express`), and `T-008` (`pelicar-deliveries`) can be built completely in parallel once `/schemas/v1/` is frozen.
* **Track C (After `T-003` / `T-009`):** `T-010` (`/patches/` timeout/cancel PR) and `T-012` (Community Toolkit docs) run in parallel with `T-013` (live deployment).
* **Track D (After `T-013`):** `T-014` (Chrome matrix), `T-015` (`N = 10` benchmarks), and `T-016` (External community peer + §6 conformance archive) run in parallel.

---

## 4. Ordered Development Tasks (`T-001` – `T-018`)

### Phase 0 — Foundation, Contracts & CI

#### `T-001` — Repository Scaffold, Origin Lock & Vendored Runtime
* **Objective:** Establish the MarrowDash workspace with locked target origin URLs (`OQ-008`) and byte-identical copies of the official reference runtime and tooling (`ADR-003`).
* **Description:** Clone/pin `cognizant-ai-labs/agentic-web` at HEAD `d67755e` (and tag `0.1.0` / `e4a8727` spec reference). Create the canonical folder layout (`schemas/v1/`, `sites/little-oven/`, `sites/kestrel-express/`, `sites/pelicar-deliveries/`, `patches/`, `scripts/`, `tests/`, `docs/conformance/`). Copy `skills/agentify-website/runtime/` verbatim into all three site directories and copy `build_network.mjs`, `serve_site.mjs`, `check_partner.mjs`, and `tests/linking/`. Record the three final HTTPS production origins.
* **Relevant Architecture Documents:** `SYSTEM_OVERVIEW.md`, `SYSTEM_ARCHITECTURE.md`, `COMPONENT_DESIGN.md` §3.3, `ARCHITECTURE_DECISIONS.md` (`ADR-001`, `ADR-003`), `OPEN_QUESTIONS.md` (`OQ-008`).
* **Dependencies:** None (Start task).
* **Expected Deliverables:** Initialized repo structure; 3 byte-identical `runtime/` directories; vendored `scripts/` and `tests/linking/`; `sites/manifest-origins.json` recording dev (`127.0.0.1`–`127.0.0.3`) and production HTTPS origins.
* **Acceptance Criteria:** SHA-256 hashes of every file in all three `runtime/` copies match upstream `skills/agentify-website/runtime/` (`nsdeploy` `53a787c`) 100%; baseline repo tests still execute cleanly on Node v22+/v24+.
* **Required Tests:** Baseline `node --test tests/linking/linking.test.mjs` (`L1–L11`); `L8` byte-integrity verification script.
* **Completion Definition:** Repo scaffold merged to `main`, origin URLs documented, and baseline linking suite passes with `0` failures.

#### `T-002` — Canonical Order-Envelope Schemas (`/schemas/v1/`) & Golden Fixtures
* **Objective:** Freeze the five Draft 2020-12 JSON Schemas and shared consumer-provider golden fixtures (`ADR-002`, `ADR-005`).
* **Description:** Author `quote.request.schema.json`, `quote.offer.schema.json`, `order.request.schema.json` (with `client_order_id`, `expected_price_minor`, `currency`, `contact_mode: "visitor-types-in-window"`), `order.receipt.schema.json` (`additionalProperties: false`), and `order.status.schema.json`. Define matching Neuro SAN flat-object `parameters` snippets (no `anyOf`/`$ref`/`additionalProperties` inside HOCON `parameters`). Create golden valid, v1.1 additive, and invalid/malicious test fixtures in `tests/fixtures/`.
* **Relevant Architecture Documents:** `DATA_AND_CONTRACT_DESIGN.md` §§1–6, `INTEROPERABILITY_DESIGN.md` §4.3, `ARCHITECTURE_DECISIONS.md` (`ADR-002`, `ADR-005`, `ADR-006`).
* **Dependencies:** `T-001`.
* **Expected Deliverables:** 5 versioned schemas in `schemas/v1/`; flat HOCON parameter templates; `tests/fixtures/order-envelope-fixtures.json`.
* **Acceptance Criteria:** All 5 schemas validate cleanly as Draft 2020-12; `order.receipt` rejects any extra PII key; `quote.offer` accepts additive v1.1 fields (Tolerant Reader); all HOCON parameter templates pass flat-object validation.
* **Required Tests:** Schema meta-validation and fixture unit tests (`tests/contracts/schema-validation.test.mjs`).
* **Completion Definition:** Schemas and golden fixtures committed and passing automated schema validation in Node.

#### `T-003` — Automated CI Pipeline & Quality Gates
* **Objective:** Automate build validation, `L8` byte-integrity, keyless Node testing, and secret scanning on every push (`OQ-012`).
* **Description:** Create GitHub Actions workflow `.github/workflows/ci.yml` executing: (1) `build_network.mjs --check` across all three bundles (enabled as sites land), (2) `L8` SHA-256 byte-integrity check on all three deployed `runtime/` copies, (3) `node --test` for linking, site, contract, and adversarial suites, and (4) regex/secret scan ensuring zero API keys or Otari tokens exist in tracked files.
* **Relevant Architecture Documents:** `SYSTEM_ARCHITECTURE.md` §5–7, `TESTING_AND_VALIDATION.md` §2, `SECURITY_THREAT_MODEL.md` (`T-09`, `T-15`), `OPEN_QUESTIONS.md` (`OQ-012`).
* **Dependencies:** `T-001`.
* **Expected Deliverables:** `.github/workflows/ci.yml`; `scripts/check_runtime_integrity.mjs`; `scripts/check_no_secrets.mjs`.
* **Acceptance Criteria:** CI runs automatically on push/PR; fails loudly if any file in `runtime/` diverges by 1 byte or if a synthetic test key is introduced.
* **Required Tests:** Deliberate negative dry-run verifying `check_runtime_integrity.mjs` and `check_no_secrets.mjs` exit non-zero on tamper/secret, then pass cleanly.
* **Completion Definition:** Green CI badge on `main` branch.

---

### Phase 1 — Restaurant Caller Site (`little-oven`)

#### `T-004` — Pure Restaurant Domain Module (`little-oven/domain/restaurant-domain.js`)
* **Objective:** Implement deterministic, DOM-free menu, cart, `cart_version`, `client_order_id`, and PII-guardrail logic (`ADR-004`).
* **Description:** Author `sites/little-oven/domain/restaurant-domain.js` using Lightweight Hexagonal structure: menu catalog (integer minor units + dietary tags), `addToCart` / `setCart` (validating item IDs & qty `1..20`, incrementing `cart_version`), `validateCheckout` (enforcing `cart_version` match → `STALE_CART_VERSION`), `generateClientOrderId` (UUID v4), `validateQuoteOffer` (verifying HTTPS origin match, non-negative `price_minor`, `valid_until > now`), and PII regex guardrail (`PII_NOT_ALLOWED`).
* **Relevant Architecture Documents:** `COMPONENT_DESIGN.md` §§3.2–3.3, `DATA_AND_CONTRACT_DESIGN.md` §§3–5, `FAILURE_AND_RECOVERY.md` §1, `ARCHITECTURE_DECISIONS.md` (`ADR-004`).
* **Dependencies:** `T-002`.
* **Expected Deliverables:** `sites/little-oven/domain/restaurant-domain.js`; `tests/sites/little-oven.unit.test.mjs`.
* **Acceptance Criteria:** Zero DOM/`window`/`fetch` imports; returns standardized Result envelopes (`{ ok, error, message, retryable }`); rejects unknown items, stale `cart_version`, negative prices, `javascript:` URIs, and PII patterns.
* **Required Tests:** Keyless Node unit suite (`tests/sites/little-oven.unit.test.mjs`) achieving `>= 90%` branch coverage (`CT-09`, `CT-10`).
* **Completion Definition:** All unit tests pass in CI with `0` failures and `>= 90%` branch coverage.

#### `T-005` — Restaurant Actions Adapter, Site-Owned Checkout Dialog & UI (`little-oven`)
* **Objective:** Build the `little-oven` product UI, `website_*` tool adapter, site-owned confirmation dialog, session circuit breaker, and CRUSE quote-comparison presentation.
* **Description:** Adapt `examples/pizza_restaurant_agentified` into `sites/little-oven/index.html`, `site.js`, and `restaurant-actions.js`. Expose the 4 `website_*` tools (`website_get_restaurant_state`, `website_add_to_cart`, `website_set_cart`, `website_checkout_demo_order`). Implement a focus-guarded, site-owned confirmation dialog for local checkout (mitigating `SKILL.md` caller-page write deviation, `T-11`). Render all untrusted strings strictly via `textContent` (never `innerHTML`, `T-04`/`T-05`). Add `UnknownOutcome` banner displaying `client_order_id` and `courier_contact?client_order_id=...` link, plus lightweight session peer-failure tracking (`FAILURE_AND_RECOVERY.md` §4.2).
* **Relevant Architecture Documents:** `COMPONENT_DESIGN.md` §§3–4, `AGENT_ARCHITECTURE.md` §§5–6, `SECURITY_THREAT_MODEL.md` (`T-04`, `T-05`, `T-11`), `FAILURE_AND_RECOVERY.md` §§4.2–4.3, `REQUIREMENTS_SPECIFICATION.md` (`FR-003`, `FR-006`, `FR-007`, `FR-009`, `NFR-011`).
* **Dependencies:** `T-004`.
* **Expected Deliverables:** `sites/little-oven/index.html`, `sites/little-oven/site.js`, `sites/little-oven/restaurant-actions.js`, `sites/little-oven/styles.css`.
* **Acceptance Criteria:** Menu and cart render cleanly without an API key (keyless first-run check); stray `Enter` key cannot accidentally confirm checkout dialog; XSS payloads in quote constraints render as inert text; `site.js` injects compact live state per turn.
* **Required Tests:** Adapter & dialog unit tests (`tests/sites/little-oven-actions.test.mjs`); keyless browser boot console check (`0` JS errors).
* **Completion Definition:** Local restaurant UI and all 4 `website_*` actions pass unit tests and keyless browser smoke check.

#### `T-006` — Restaurant Agent Network (`little_oven.hocon`), Manifest & Peer Bindings
* **Objective:** Author and compile `little-oven`'s single-agent network (`ADR-007`), fail-closed `allowed_peers`, and consent-labeled `links.json`.
* **Description:** Author `little_oven.hocon` with 1 front agent (`little_oven_host`) following strict instruction guardrails: (a) ground all menu/price answers in `website_get_restaurant_state`, (b) format every peer inquiry as `< 120`-char compact plain text (`D7`), (c) fold Turn 1 quoting into 1 call per courier and separate Turn 2 booking via CRUSE (`D5`), (d) render `quote_offer` prices/ETAs verbatim (non-fabrication rule), and (e) obey Spec §3.1 (0 retries on `UnknownOutcome`). Author `agent-manifest.json` (`peer_policy: "closed"`, explicit `allowed_peers`) and `links.json` (human-readable consent labels). Compile via `build_network.mjs` to `little_oven.network.json`.
* **Relevant Architecture Documents:** `AGENT_ARCHITECTURE.md` §§2–3, `INTEROPERABILITY_DESIGN.md` §§3–4, `ARCHITECTURE_DECISIONS.md` (`ADR-006`, `ADR-007`, `ADR-008`).
* **Dependencies:** `T-005`.
* **Expected Deliverables:** `sites/little-oven/little_oven.hocon`, `little_oven.network.json`, `agent-manifest.json`, `links.json`, `.well-known/nsdeploy*.json`.
* **Acceptance Criteria:** `build_network.mjs --site sites/little-oven --check` exits `0` with zero warnings; zero local file paths, env vars, or `TODO` markers in resolved JSON; `/.well-known/agent-card.json` omitted by default (`ADR-008`).
* **Required Tests:** `build_network.mjs --check`; scripted-model Turn 1 / Turn 2 prompt-discipline test verifying `< 120`-char peer request format.
* **Completion Definition:** `little-oven` bundle passes `build --check` and CI is green.

---

### Phase 2 — Independent Courier Origins & Contract Parity

#### `T-007` — Courier A (`kestrel-express`, Origin 2, 1-Agent Minimal Peer)
* **Objective:** Build the independently hosted minimal single-agent courier site modeled on `examples/guesthouse_agentified` (`ADR-001`, `ADR-007`).
* **Description:** Implement `sites/kestrel-express/domain/kestrel-domain.js` (deterministic zone serviceability + flat-rate + per-item integer pricing, `valid_until` expiry, `expected_price_minor` assertion, `client_order_id` deduplication). Author 1-agent `kestrel.hocon` (`kestrel_dispatch`) → `kestrel.network.json`, `agent-manifest.json`, and `links.json`. Build `bridge/index.html` + `bridge/bridge-actions.js` (read-only iframe with explicit `callerOrigins`), `bridge/write-window.html/.js` (styled confirmation window where visitor types contact details, asserts `expected_price_minor`, stores order in top-level `localStorage` with "Clear Demo Orders" button, returns reference-only `order_receipt`), top-level `index.html` supporting `?client_order_id=...` reconciliation lookup, and Cloudflare Pages `_headers` (CORS + `frame-ancestors` + `COOP: unsafe-none`).
* **Relevant Architecture Documents:** `COMPONENT_DESIGN.md` §§3–4, `DATA_AND_CONTRACT_DESIGN.md` §§2–5, `FAILURE_AND_RECOVERY.md` §3, `SECURITY_THREAT_MODEL.md` (`T-02`, `T-08`, `T-13`, `T-14`).
* **Dependencies:** `T-002` *(parallelizable with `T-004`–`T-006` and `T-008`)*.
* **Expected Deliverables:** Complete `sites/kestrel-express/` bundle + `tests/sites/kestrel.unit.test.mjs`.
* **Acceptance Criteria:** `build_network.mjs --site sites/kestrel-express --check` passes cleanly; `order_receipt` contains 0 PII; duplicate `client_order_id` returns existing `order_ref`; `PRICE_MISMATCH` blocks Confirm; `?client_order_id=` displays stored order status in top-level tab.
* **Required Tests:** Keyless unit tests (`>= 90%` domain branch coverage) + `build_network.mjs --check`.
* **Completion Definition:** `kestrel-express` passes all unit, schema, and build validation checks.

#### `T-008` — Courier B (`pelicar-deliveries`, Origin 3, 2-Agent Specialist Peer)
* **Objective:** Build the second independently hosted courier site using a 2-agent supervisor-specialist topology (`ADR-007`) under the exact same 4-action contract.
* **Description:** Implement `sites/pelicar-deliveries/domain/pelicar-domain.js` with an independent distance/surge pricing model and distinct zone constraints. Author 2-agent `pelicar.hocon` (`pelicar_dispatch` supervisor → `zone_pricing_specialist`) → `pelicar.network.json`, `agent-manifest.json`, and `links.json`. Build identical 4-action `bridge/` read iframe, distinct branded `bridge/write-window.html/.js` (top-level `localStorage` ledger + `client_order_id` dedup + `expected_price_minor` check), and top-level `index.html?client_order_id=...` status lookup page.
* **Relevant Architecture Documents:** `AGENT_ARCHITECTURE.md` §2.1, `COMPONENT_DESIGN.md` §§3–4, `ARCHITECTURE_DECISIONS.md` (`ADR-007`), `PERFORMANCE_AND_COST.md` §1.
* **Dependencies:** `T-002` *(parallelizable with `T-004`–`T-007`)*.
* **Expected Deliverables:** Complete `sites/pelicar-deliveries/` bundle + `tests/sites/pelicar.unit.test.mjs`.
* **Acceptance Criteria:** `build_network.mjs --site sites/pelicar-deliveries --check` passes cleanly; `pelicar-deliveries` produces distinct valid prices/ETAs from `kestrel-express` on identical `quote.request` inputs while conforming 100% to `/schemas/v1/`.
* **Required Tests:** Keyless unit tests (`>= 90%` domain branch coverage) + `build_network.mjs --check`.
* **Completion Definition:** `pelicar-deliveries` passes all unit, schema, and build validation checks.

#### `T-009` — Consumer-Driven Contract Suite (`CT-01`–`CT-10`) & Local 3-Host Integration
* **Objective:** Prove all three independent bundles interoperate end-to-end over the canonical v1 contracts on three distinct local loopback hostnames (`127.0.0.1`–`127.0.0.3`).
* **Description:** Implement `tests/contracts/order-envelope.contract.test.mjs` running `CT-01` through `CT-10` against both `kestrel-express` and `pelicar-deliveries` adapters. Wire the borrowed `tests/linking/` scripted-model harness to drive `little-oven` ↔ `kestrel-express` + `pelicar-deliveries` across `127.0.0.1:8080`, `127.0.0.2:8081`, and `127.0.0.3:8082` via `serve_site.mjs`, verifying happy path, consent decline (`L3`), `L6` two-turn budget compliance, and `check_partner.mjs` preflight.
* **Relevant Architecture Documents:** `DATA_AND_CONTRACT_DESIGN.md` §9, `TESTING_AND_VALIDATION.md` §§2–3, `INTEROPERABILITY_DESIGN.md` §9.
* **Dependencies:** `T-006`, `T-007`, `T-008`.
* **Expected Deliverables:** `tests/contracts/order-envelope.contract.test.mjs`; `tests/linking/marrowdash-journey.test.mjs`; `scripts/dev_all.mjs` (3-hostname local launcher).
* **Acceptance Criteria:** `CT-01`–`CT-10` pass identically on both couriers; scripted 3-origin journey passes Turn 1 (2 quotes + CRUSE + 1 decline variant) and Turn 2 (write + receipt + status); `check_partner.mjs` exits `0` for both couriers.
* **Required Tests:** `node --test tests/contracts/*.test.mjs tests/linking/*.test.mjs`; `check_partner.mjs` against local origins.
* **Completion Definition:** **Milestone M3** achieved — all local contract and linking tests pass in CI with `0` failures.

---

### Phase 3 — Resilience Hardening, Adversarial Suite & Community Toolkit

#### `T-010` — Isolated Timeout & Turn-Cancel Hardening Patch + Upstream PR (`ADR-003`)
* **Objective:** Solve the documented `remote.js` / bridge / in-flight LLM hang defect (`T-03`, `D4`) without breaking `L8` byte-integrity on deployed sites.
* **Description:** On a clean branch of `cognizant-ai-labs/agentic-web`, implement a turn-level `AbortController` propagating an `AbortSignal` across `remote.js` (`8 s` manifest/network fetch timeout), `action-transport.js` (`10 s` bridge read timeout), and `llm.js` (in-flight router fetch abort), wired to a visible **"Cancel turn"** button in `ui.js`. Export the clean diff to `patches/runtime-timeout-cancel.patch`, write a test script applying the patch in a temp build dir for CI verification, and open an upstream PR to `cognizant-ai-labs/agentic-web`.
* **Relevant Architecture Documents:** `ARCHITECTURE_DECISIONS.md` (`ADR-003`), `FAILURE_AND_RECOVERY.md` §2.5, `SECURITY_THREAT_MODEL.md` (`T-03`).
* **Dependencies:** `T-003` *(parallelizable with Phase 1/2)*.
* **Expected Deliverables:** `patches/runtime-timeout-cancel.patch`; `patches/README.md`; upstream GitHub Pull Request URL.
* **Acceptance Criteria:** Patch applies cleanly to `nsdeploy` `53a787c`; deployed `sites/*/runtime/` remains 100% unmodified (`L8` green); hung manifest or bridge read aborts cleanly within `8 s` / `10 s` or immediately on Cancel without freezing the UI.
* **Required Tests:** `tests/adversarial/hung-peer.test.mjs` executed against the patched temp runtime.
* **Completion Definition:** Patch passes hung-peer tests in CI and upstream PR is submitted.

#### `T-011` — Adversarial Peer & Security Test Suite (`tests/adversarial/`)
* **Objective:** Verify defense-in-depth against untrusted peers, prompt injection, bait-and-switch pricing, `UnknownOutcome` retries, and cross-origin `sly_data` leakage (`T-03`–`T-13`, `OQ-006`).
* **Description:** Build keyless scripted-model adversarial fixtures in `tests/adversarial/`:
  1. `injection-peer.test.mjs`: Peer injects checkout/exfiltration commands in instructions and `constraints` → assert `0` unauthorized writes.
  2. `lying-quote.test.mjs`: Courier attempts price tampering between `quote_offer` (`799`) and write window (`1999`) → assert `PRICE_MISMATCH` / CRUSE discrepancy display.
  3. `hung-peer.test.mjs`: Peer accepts TCP/bridge and never replies → assert clean abort under `/patches/` without UI freeze.
  4. `unknown-outcome.test.mjs`: Write window drops before receipt → assert `engine.js` submission key stays consumed, `0` autonomous retries, and `courier_contact?client_order_id=...` surfaced.
  5. `sly-data-scoping.test.mjs`: Assert zero `sly_data` leakage across origins and recursive redaction on nested errors (`OQ-006`).
* **Relevant Architecture Documents:** `SECURITY_THREAT_MODEL.md` §§2–4, `FAILURE_AND_RECOVERY.md` §§3, 5.3, `TESTING_AND_VALIDATION.md` §3, `OPEN_QUESTIONS.md` (`OQ-006`).
* **Dependencies:** `T-009`, `T-010`.
* **Expected Deliverables:** 5 adversarial test suites in `tests/adversarial/` wired into `.github/workflows/ci.yml`.
* **Acceptance Criteria:** All 5 adversarial suites pass deterministically with `0` failures and `0` live API keys.
* **Required Tests:** `node --test tests/adversarial/*.test.mjs`.
* **Completion Definition:** **Security Gate SG-1** passed and CI green.

#### `T-012` — MarrowDash Community Toolkit & `< 1-Hour` Courier Onboarding Docs
* **Objective:** Package the Order-Envelope schemas, instruction templates, and adversarial fixtures as a reusable community toolkit directly targeting the Stage Two **Potential Impact** criterion (`FR-015`, `AC-007`).
* **Description:** Write `docs/courier-onboarding.md` (step-by-step `< 1-hour` guide showing how any third-party static courier joins MarrowDash by copying the 4 bridge actions and running `CT-01`–`CT-10`). Publish clean `schemas/v1/README.md`, reusable `partner_rules` HOCON instruction templates, and root `README.md` linking architecture, conformance, and toolkit artifacts.
* **Relevant Architecture Documents:** `SYSTEM_OVERVIEW.md` §2, `DATA_AND_CONTRACT_DESIGN.md` §7, `REQUIREMENTS_SPECIFICATION.md` (`FR-015`, `AC-007`).
* **Dependencies:** `T-009` *(parallelizable with `T-011` and `T-013`)*.
* **Expected Deliverables:** `docs/courier-onboarding.md`, `schemas/v1/README.md`, `templates/courier-partner.hocon`, updated root `README.md`.
* **Acceptance Criteria:** Following `docs/courier-onboarding.md` verbatim from scratch validates a sample courier bundle with `build_network.mjs --check` and `CT-01`–`CT-10` in `< 1 hour`.
* **Required Tests:** Dry-run walkthrough of onboarding steps against `templates/courier-partner.hocon`.
* **Completion Definition:** Toolkit documentation reviewed, accurate, and committed to `main`.

---

### Phase 4 — Multi-Origin Deployment, Browser Matrix & Benchmarks

#### `T-013` — Production 3-Origin Static Deployment & Nightly CORS Smoke CI
* **Objective:** Deploy all three static HTTPS origins across distinct hosting providers with verified header parity (`serve_site.mjs` → CDN configs) and automated nightly monitoring (`FR-001`, `NFR-010`).
* **Description:** Deploy `little-oven` to GitHub Pages (Org 1), `kestrel-express` to Cloudflare Pages (with `_headers`), and `pelicar-deliveries` to a second GitHub Pages org/account. Update production URLs in `links.json`, `allowed_peers`, `callerOrigins`, and CSP `frame-ancestors`. Run `check_partner.mjs` against all live HTTPS URLs. Add `.github/workflows/nightly-smoke.yml` to fetch all public JSON and bridge endpoints cross-origin nightly.
* **Relevant Architecture Documents:** `SYSTEM_ARCHITECTURE.md` §6, `COMPONENT_DESIGN.md` §7, `FAILURE_AND_RECOVERY.md` §5.5, `SECURITY_THREAT_MODEL.md` (`T-02`, `T-15`).
* **Dependencies:** `T-009`.
* **Expected Deliverables:** 3 live HTTPS URLs; `.github/workflows/nightly-smoke.yml`; archived `check_partner.mjs` logs in `docs/conformance/`.
* **Acceptance Criteria:** All public JSON files return `200 OK` + `Access-Control-Allow-Origin: *` over HTTPS; `bridge/index.html` allows framing from `little-oven`; `write-window.html` serves `COOP: unsafe-none`; `check_partner.mjs` exits `0` for both couriers.
* **Required Tests:** Live `check_partner.mjs` + manual trigger of `nightly-smoke.yml` passing 100%.
* **Completion Definition:** All 3 live origins reachable, verified, and monitored nightly.

#### `T-014` — Live Cross-Host Browser Matrix (`C1–C11`) & Storage Partitioning Proof
* **Objective:** Execute the unverified Layer 3 Headless Chrome / Playwright cross-origin test suite (`OQ-004`, `OQ-005`) proving PII isolation, key isolation, and partition-safe `UnknownOutcome` reconciliation in a real browser.
* **Description:** Configure Playwright / Headless Chrome (fresh `browser.newContext()` per test, `1280x720`, user-facing locators, zero arbitrary sleeps, synthetic test data & fake key only) to execute `C1–C11` equivalents across three distinct hostnames (`127.0.0.1`–`127.0.0.3` and live HTTPS origins): verify real iframe reads (`C9`), top-level partner write windows (`C10`/`C11`: `"no model request held a typed detail"`), zero `Authorization` headers/cookies to peers (`C1`/`C3`), `C8` missing-bridge fallback, and third-party storage partitioning behavior between `write-window.html`, `bridge/index.html`, and top-level `courier_contact?client_order_id=...`.
* **Relevant Architecture Documents:** `TESTING_AND_VALIDATION.md` §§2.2, 3, `SECURITY_THREAT_MODEL.md` (`T-08`, `T-09`, `T-14`), `OPEN_QUESTIONS.md` (`OQ-004`, `OQ-005`).
* **Dependencies:** `T-011`, `T-013`.
* **Expected Deliverables:** `tests/browser/cross-origin.spec.mjs`; archived pass report (zero secret leakage in traces) in `docs/conformance/chrome-matrix-report.md`.
* **Acceptance Criteria:** All `C1–C11` assertions pass; fake test API key appears `0` times in any peer request or trace; typed PII appears `0` times in any model request or `order_receipt`; top-level `courier_contact?client_order_id=...` confirms orders cleanly despite browser storage partitioning.
* **Required Tests:** Full Playwright / Headless Chrome run across 3 distinct origins.
* **Completion Definition:** **Security Gate SG-2** passed and Chrome report archived.

#### `T-015` — Multi-Run Performance & Reliability Benchmark (`N = 10`, `OQ-007`)
* **Objective:** Replace unmeasured latency and token estimates with verified multi-run (`N = 10`) percentile data on hosted Otari (`alibaba/qwen3.8-flash`) and OpenRouter BYOK (`NFR-009`).
* **Description:** Implement `tests/perf/benchmark.mjs` measuring `t_manifest_fetch_ms`, `t_bridge_read_ms`, `t_llm_call_ms`, Turn 1/Turn 2 compute latency (excl. human pause), actual token totals, JS heap (`< 100 MB`), and clean tool-calling completion rate across `N = 10` consecutive runs on (a) hosted Otari `alibaba/qwen3.8-flash` and (b) OpenRouter flash-tier BYOK. If Turn 1 compute `p95 > 40 s` or completion rate `< 90%`, refine HOCON prompts/grounding until gates pass.
* **Relevant Architecture Documents:** `PERFORMANCE_AND_COST.md` §§2, 3, 12, `ARCHITECTURE_DECISIONS.md` (`ADR-007`), `OPEN_QUESTIONS.md` (`OQ-007`).
* **Dependencies:** `T-013` *(parallelizable with `T-014` and `T-016`)*.
* **Expected Deliverables:** `tests/perf/benchmark.mjs`; `docs/conformance/performance-benchmark.md` (reporting p50/p95/max, token totals, and success rate).
* **Acceptance Criteria:** Turn 1 compute `p95 <= 40 s` (`max < 60 s`, safe under `90 s` budget); Turns 1–2 total tokens `p95 <= 15,000`; cold fetch + bridge read `p95 <= 1,000 ms`; `>= 90%` clean completion across `N = 10` trials; `< 100 MB` JS heap with `0` leaked iframes.
* **Required Tests:** `N = 10` benchmark execution on both Otari and OpenRouter.
* **Completion Definition:** All five release performance gates pass and empirical table is archived.

#### `T-016` — External Community Peer Verification & MVP Profile §6 Conformance Pack
* **Objective:** Complete Layer 4 external-peer interoperability (`OQ-010`) and archive scripted outputs for all 7 MVP Profile 0.2 Section 6 checks (`AC-001`, `AC-007`).
* **Description:** Select one live unaffiliated site from `docs/agentic_websites.md` (`OQ-010`) and execute a consented cross-origin read call, logging the verified interaction. Execute all 7 MVP Profile §6 interoperability checks against the three live HTTPS origins (2+ agent network over HTTPS+CORS, default Otari + BYOK runs, grounded site/bridge reads, exact-name consented peer load, key isolation, `sly_data` redaction, fail-closed invalid/over-budget/denied peers). Check GitHub Discussions #54 and #44 one final time (`OQ-001`, `OQ-002`). Optionally register the 3 origins in NANDA Index.
* **Relevant Architecture Documents:** `INTEROPERABILITY_DESIGN.md` §9, `REQUIREMENTS_SPECIFICATION.md` (`AC-001`, `AC-007`), `OPEN_QUESTIONS.md` (`OQ-001`, `OQ-002`, `OQ-010`).
* **Dependencies:** `T-013` *(parallelizable with `T-014` and `T-015`)*.
* **Expected Deliverables:** `docs/conformance/mvp-profile-0.2-checks.md`, `docs/conformance/external-peer-log.md`, `docs/conformance/check-partner-outputs.txt`.
* **Acceptance Criteria:** All 7 MVP Profile §6 checks pass with timestamped live-origin outputs; at least 1 unaffiliated community site interoperates cleanly.
* **Required Tests:** Scripted §6 conformance check run + live external-peer read test.
* **Completion Definition:** **Conformance Gate CG-1** passed and `/docs/conformance/` pack complete.

---

### Phase 5 — Final Demonstration Readiness & Submission

#### `T-017` — Demo Storyboard (`UX_AND_DEMO_SCRIPT.md`) & Live Dual-Provider Rehearsals
* **Objective:** Script and rehearse the `< 120 s` 8-beat browser demo (`OQ-011`) end-to-end twice across the live origins before recording (`AC-002`, `AC-008`).
* **Description:** Author `docs/UX_AND_DEMO_SCRIPT.md` timing every beat under `115 s`: (1) keyless first-run & Otari settings check, (2) menu Q&A + cart update, (3) delivery quote request + consent card **Allow** (Kestrel) + consent card **Decline** (Pelicar, showing 0 traffic) or both Allow → CRUSE side-by-side comparison, (4) visitor selection → courier write window PII entry → reference-only `order_ref` receipt, (5) read-only status check + brief callout of `UnknownOutcome` reconciliation & toolkit. Rehearse live end-to-end twice: once on default hosted Otari (`alibaba/qwen3.8-flash`) and once on a judge-simulation OpenRouter BYOK key. Decide `OQ-009` (optional publisher-funded router).
* **Relevant Architecture Documents:** `REQUIREMENTS_SPECIFICATION.md` (`FR-005`, `AC-002`, `AC-008`), `OPEN_QUESTIONS.md` (`OQ-009`, `OQ-011`), `SECURITY_THREAT_MODEL.md` (`T-09`).
* **Dependencies:** `T-014`, `T-015`, `T-016`.
* **Expected Deliverables:** `docs/UX_AND_DEMO_SCRIPT.md`; rehearsal timing log (`< 115 s`).
* **Acceptance Criteria:** Both live rehearsals complete smoothly under `115 s` with zero uncaught errors, zero fabricated prices, and zero credentials exposed in the browser viewport.
* **Required Tests:** 2 timed live end-to-end rehearsals (Otari + OpenRouter BYOK).
* **Completion Definition:** Rehearsal sign-off complete; code freeze declared on `main` (target: Jan 5, 2027).

#### `T-018` — Video Production, Submission Package & DevPost Submission
* **Objective:** Produce the public `< 2-minute` human-narrated YouTube demo video, capture screenshots, complete DevPost submission fields, and submit before the 11 January 2027 (08:00 PT) deadline (`FR-005`, `AC-008`).
* **Description:** Record clean `1080p` browser footage following `docs/UX_AND_DEMO_SCRIPT.md` with human (non-AI) narration, auditing every frame to guarantee zero API keys, tokens, or real personal details appear on screen. Upload as a public YouTube video (`< 120 s`). Capture high-res screenshots of key states (menu/chat, consent card, CRUSE quote card, courier write window, receipt + trace panel). Draft DevPost description, live URLs, GitHub repo link, and Mozilla Otari account email + 1–2 sentence feedback. Submit on `cognizant-agenticweb.devpost.com` by Jan 8, 2027 (3-day safety buffer).
* **Relevant Architecture Documents:** `REQUIREMENTS_SPECIFICATION.md` (`FR-005`, `CON-002`, `AC-008`), `SECURITY_THREAT_MODEL.md` §4 (Gate 5).
* **Dependencies:** `T-012`, `T-017`.
* **Expected Deliverables:** Public YouTube URL (`< 120 s`); 5 key-state screenshots; DevPost submission text + Otari feedback; final nightly smoke check green.
* **Acceptance Criteria:** Video duration `<= 119 s`, public, human-narrated, 0 visible credentials; all DevPost required fields populated; all 3 live URLs verified reachable immediately prior to submit.
* **Required Tests:** Final frame-by-frame credential audit; live click-through of every submitted URL in an incognito browser.
* **Completion Definition:** **Milestone M6 / Conformance Gate CG-2** — Confirmed DevPost submission receipt with `nightly-smoke.yml` green through judging (11–18 Jan 2027).

---

## 5. Milestones & Testing Checkpoints

### 5.1 Major Milestones
| Milestone | Target Date | Triggering Tasks | Exit Criteria |
| :--- | :--- | :--- | :--- |
| **M1 — Foundation & Contracts Frozen** | Nov 29, 2026 | `T-001`, `T-002`, `T-003` | 3 byte-identical `runtime/` copies, 5 v1 schemas passing meta-validation, CI + `L8` gate green. |
| **M2 — Restaurant Caller Complete** | Dec 6, 2026 | `T-004`, `T-005`, `T-006` | `little-oven` passes `build --check`, `>= 90%` domain unit coverage, and keyless browser check. |
| **M3 — 3-Origin Local Interop** | Dec 14, 2026 | `T-007`, `T-008`, `T-009` | Both couriers pass `CT-01`–`CT-10`; full 2-turn journey passes locally on `127.0.0.1`–`127.0.0.3`. |
| **M4 — Hardening & Toolkit Complete** | Dec 22, 2026 | `T-010`, `T-011`, `T-012` | Upstream timeout/cancel PR opened; all 5 adversarial suites green; `< 1-hr` toolkit docs published. |
| **M5 — Live Certified & Benchmarked** | Dec 31, 2026 | `T-013`, `T-014`, `T-015`, `T-016` | 3 live HTTPS origins deployed; Chrome `C1–C11`, `N = 10` benchmarks, external peer, and §6 archive green. |
| **M6 — Submitted & Judging-Ready** | Jan 8, 2027 | `T-017`, `T-018` | `< 120 s` video published; DevPost submitted 3 days ahead of Jan 11 08:00 PT deadline. |

### 5.2 Testing Checkpoints
* **`CP-1` (End of Phase 0):** Baseline `tests/linking/linking.test.mjs` (63 tests, `0` fail), schema meta-validation, and `L8` integrity script green.
* **`CP-2` (End of Phase 1):** `little-oven` domain & adapter unit tests (`>= 90%` branch coverage), `build_network.mjs --check`, and keyless UI boot check green.
* **`CP-3` (End of Phase 2):** Consumer-driven contract suite (`CT-01`–`CT-10`) passing identically on `kestrel-express` and `pelicar-deliveries`, plus scripted 3-origin journey & `check_partner.mjs` green.
* **`CP-4` (End of Phase 3):** Full adversarial suite (`injection`, `lying-quote`, `hung-peer` against `/patches/`, `unknown-outcome`, `sly_data`) passing with `0` failures in CI.
* **`CP-5` (End of Phase 4):** Live Chrome `C1–C11` + storage partitioning report, `N = 10` performance benchmark gates (`p95 <= 40 s`, `>= 90%` completion), external community peer read, and nightly CORS smoke job green.

---

## 6. Security Validation Gates (`SG`) & Competition Conformance Gates (`CG`)

### 6.1 Security Validation Gates (Mandatory Before Advancing)
* **`SG-1` — Pre-Deployment Security Gate (End of Phase 3):**
  * [ ] `0` unauthorized local or cross-origin writes in `injection-peer.test.mjs` (`T-05`, `T-11`).
  * [ ] `order.receipt` rejects any extra PII key (`CT-03`, `T-08`); `sly_data` cross-origin negative test passes (`OQ-006`).
  * [ ] `UnknownOutcome` executes `0` autonomous write retries (`CT-08`, `T-12`); duplicate `client_order_id` deduplicates (`CT-07`); stale `cart_version` rejects (`CT-10`).
  * [ ] `PRICE_MISMATCH` blocks dishonest/drifted quotes (`CT-06`, `T-13`); hung peer aborts cleanly under `/patches/` (`T-03`).
  * [ ] Zero coded-tool bundles published in any manifest (`T-04`); `0` secrets in repository (`T-09`).
* **`SG-2` — Live Cross-Origin Browser Security Gate (End of Phase 4):**
  * [ ] Headless Chrome `C1`/`C3` confirms `0` `Authorization` headers or BYOK cookies sent to peer origins and `0` HTTP requests on consent decline (`T-01`, `T-09`).
  * [ ] Headless Chrome `C10`/`C11` confirms `"no model request held a typed detail"` and reference-only receipts (`T-08`).
  * [ ] Browser third-party storage partitioning tested and top-level `courier_contact?client_order_id=...` lookup verified (`T-14`).
  * [ ] Production CDN headers verified (`Access-Control-Allow-Origin: *` on JSON, CSP `frame-ancestors` on `bridge/index.html`, `COOP: unsafe-none` on `write-window.html`, `T-02`).
* **`SG-3` — Pre-Submission Demo Hygiene Gate (End of Phase 5):**
  * [ ] Frame-by-frame review of YouTube video and all screenshots confirms `0` visible API keys, Otari tokens, or real personal PII (`T-09`).

### 6.2 Competition Conformance Gates (Stage One Pass/Fail Protection)
* **`CG-1` — Technical Stage One Conformance Gate (End of Phase 4):**
  * [ ] All 3 origins serve valid `agent-manifest.json`, resolved data-only `*.network.json`, and `links.json` over HTTPS with CORS (`FR-001`, `CON-004`).
  * [ ] Deployed `runtime/` passes `L8` 100% byte-integrity against `skills/agentify-website/runtime/` (`ADR-003`).
  * [ ] All 7 MVP Profile 0.2 Section 6 checks executed against live HTTPS origins and archived in `/docs/conformance/` (`AC-001`).
  * [ ] `/.well-known/agent-card.json` remains gated off unless Discussion #54 explicitly approves extra files (`ADR-008`, `OQ-001`).
* **`CG-2` — Final DevPost Submission Gate (Jan 8, 2027):**
  * [ ] Public YouTube video `< 120 s` (live browser footage, human-narrated, happy path + 1 decline + 1 keyless start) (`FR-005`, `CON-002`).
  * [ ] Screenshots, feature description, live HTTPS URLs, Apache-2.0 attribution, and Mozilla Otari email + 1–2 sentence feedback complete (`FR-005`, `CON-007`).

---

## 7. Deployment Preparation & Final Demonstration Readiness

### 7.1 Deployment Preparation Checklist (`T-013`)
* [ ] Three distinct static origins provisioned: GitHub Pages Org 1 (`little-oven`), Cloudflare Pages (`kestrel-express`), GitHub Pages Org 2 (`pelicar-deliveries`).
* [ ] Production origin URLs synchronized across `little-oven/agent-manifest.json` (`allowed_peers`), `little-oven/links.json`, courier `bridge/` (`callerOrigins`), and CSP `frame-ancestors`.
* [ ] `serve_site.mjs` header parity verified on live CDNs (`Access-Control-Allow-Origin: *` on JSON; no `X-Frame-Options: DENY` on `bridge/index.html`; `COOP: unsafe-none` on `write-window.html`).
* [ ] `.github/workflows/nightly-smoke.yml` enabled and confirmed alerting on failure through the judging window (11–18 Jan 2027).

### 7.2 Final Demonstration Readiness Checklist (`T-017`–`T-018`)
* [ ] Clean incognito browser profile prepared (1280×720 or 1080p, notifications off, bookmarks bar hidden, zero saved autofill PII).
* [ ] Rehearsed `< 115 s` 8-beat walkthrough verified twice live: (1) hosted Otari `alibaba/qwen3.8-flash` and (2) judge-simulation OpenRouter BYOK key.
* [ ] Video explicitly demonstrates: keyless first-run UI, Turn 1 consent Allow + Decline (0 traffic), CRUSE side-by-side quote comparison, Turn 2 courier write window PII entry + reference-only `order_ref` receipt, and read-only status check.
* [ ] Emergency fallback documented: if one courier CDN or external peer experiences an outage during judging, `little-oven` degrades gracefully to the healthy courier and publisher-owned `links.json` can disable an offline peer without touching `runtime/`.
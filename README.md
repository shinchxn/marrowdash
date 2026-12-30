# MarrowDash — Multi-Origin Agentic Order & Delivery Reference

**MarrowDash** is a purely static, browser-executed, 3-origin agentic commerce protocol and interactive crash-test lab conforming to **Open Agentic Web MVP Profile 0.2** (tag `0.1.0`, commit `e4a8727`; maintained 0.3-compatible). A visitor's browser connects an independent restaurant concierge (**Little Oven Pizza**) to two unaffiliated courier origins (**Kestrel Express** and **Pelicar Deliveries**) to compare live delivery quotes, guard against spend-cap and price-tampering attacks, collect shipping details strictly inside the chosen courier's top-level window, and reconcile `UnknownOutcome` writes via `client_order_id`—with **zero backend servers, zero databases, zero payment rails, and zero coded-tool bundles**.

- **Demo Video (`< 2 min`):** `[INSERT PUBLIC YOUTUBE URL]`
- **Repository:** https://github.com/shinchxn/marrowdash
- **License:** Apache-2.0 ([LICENSE](LICENSE))

## Live Production Origins (Cloudflare Pages)

| Origin | Role | Topology | Live Site | Discovery & Network Artifacts |
| :--- | :--- | :--- | :--- | :--- |
| **Little Oven Pizza** | Restaurant Caller (`sites/little-oven`) | 2 agents (`little_oven_host` + `quote_auditor`) + 4 `website_*` tools | https://marrowdash-little-oven.pages.dev | [manifest](https://marrowdash-little-oven.pages.dev/agent-manifest.json) · [network](https://marrowdash-little-oven.pages.dev/little_oven.network.json) · [links](https://marrowdash-little-oven.pages.dev/links.json) |
| **Kestrel Express** | Courier A — Flat-Rate (`sites/kestrel-express`) | 2 agents (`kestrel_dispatch` + `tariff_calculator`) + 4 canonical bridge actions | https://marrowdash-kestrel-express.pages.dev | [manifest](https://marrowdash-kestrel-express.pages.dev/agent-manifest.json) · [network](https://marrowdash-kestrel-express.pages.dev/kestrel.network.json) · [links](https://marrowdash-kestrel-express.pages.dev/links.json) |
| **Pelicar Deliveries** | Courier B — Zone-Tiered (`sites/pelicar-deliveries`) | 2 agents (`pelicar_dispatch` + `zone_pricing_specialist`) + 4 canonical bridge actions | https://marrowdash-pelicar-deliveries.pages.dev | [manifest](https://marrowdash-pelicar-deliveries.pages.dev/agent-manifest.json) · [network](https://marrowdash-pelicar-deliveries.pages.dev/pelicar.network.json) · [links](https://marrowdash-pelicar-deliveries.pages.dev/links.json) |

---

## Try It in 30 Seconds

### 1. Zero-Key Judge Path (No API Key Required)
1. Open https://marrowdash-little-oven.pages.dev/.
2. Expand **Keyless Courier Protocol & Crash Test Lab** (`#protocol-crash-lab`).
3. On **Live Origin & Schema Probe**, click **Run live origin & schema probe** to verify HTTP `200`, `Access-Control-Allow-Origin: *`, and 2-agent Draft 2020-12 topologies across all 3 live `*.pages.dev` origins (plus optional unaffiliated community peers).
4. Switch to **Adversarial Crash Test** and click all three deterministic in-memory scenarios:
   - **Lying Quote (+$12 tamper)** -> blocked with `PRICE_MISMATCH`
   - **PII Leak / `sly_data` Attempt** -> blocked & redacted (`PII_NOT_ALLOWED`)
   - **Write-Window Drop (`UnknownOutcome`)** -> `0` automatic retries, emits `?client_order_id=...` reconciliation receipt

### 2. Full Live AI Path (BYOK)
1. Open **⚙ AI model settings** on https://marrowdash-little-oven.pages.dev/ and choose either:
   - **Connect with Otari** (`https://api.otari.ai/api/v1`, model `alibaba/qwen3.8-flash`), or
   - **Connect with OpenRouter** / paste an `sk-or-` key (presets: `nvidia/nemotron-3.5-lightning:free`, `z-ai/glm-5.3:free`, `google/gemma-4-26b-a4b-it:free`, `google/gemini-2.5-flash-lite`; click **Verify connection** to confirm `< 2 s` live reachability).
2. Send sample prompts in chat:
   - *"Add two Margherita pizzas to my cart"*
   - *"Get delivery quotes for my cart to Zone-B"*
3. Approve the `< 120`-char zero-PII consent cards for Kestrel Express and Pelicar Deliveries, compare quotes in the CRUSE card (flagged against your `#lo-spend-cap`), select a courier, click **Open \<Courier\>**, enter recipient details exclusively inside the courier's own top-level window, and verify the confirmed order in the courier's live ledger (`?client_order_id=...`).

---

## Architecture & Order-Envelope Lifecycle

### 3-Origin Federated Browser Topology
```mermaid
flowchart LR
  subgraph Browser["Visitor's Browser Tab (Zero Backend)"]
    UI["Little Oven UI + CRUSE + Spend-Cap Guard"]
    Engine["Static Agent Runtime (L8 Byte-Identical)"]
    LLM["BYOK LLM Router (Otari / OpenRouter / Gemini)"]
    UI --> Engine
    Engine -->|"Authorization: Bearer <BYOK> (Caller Only)"| LLM
    Engine -->|"Consent Card -> Hidden Iframe Read (Zero Auth/PII)"| KB["Kestrel Bridge (/bridge/action-bridge)"]
    Engine -->|"Consent Card -> Hidden Iframe Read (Zero Auth/PII)"| PB["Pelicar Bridge (/bridge/action-bridge)"]
  end
  KB -->|"Confirms in Top-Level Popup (Recipient PII Isolated)"| KW["marrowdash-kestrel-express.pages.dev"]
  PB -->|"Confirms in Top-Level Popup (Recipient PII Isolated)"| PW["marrowdash-pelicar-deliveries.pages.dev"]
```

### Order-Envelope State Machine & Spec §3.1 `UnknownOutcome` Reconciliation
```mermaid
stateDiagram-v2
  [*] --> QuoteRequested: Turn 1 (<120 chars, 0 PII)
  QuoteRequested --> Quoted: quote_offer (quote_ref, price_minor, valid_until)
  Quoted --> Accepted: Visitor selects courier in CRUSE + passes spend cap
  Accepted --> Confirming: request_delivery opens courier top-level window
  Confirming --> Confirmed: Courier confirms -> reference-only order_receipt
  Confirming --> UnknownOutcome: Popup closed / bridge timeout (0 auto-retries)
  UnknownOutcome --> Reconciled: Top-level ?client_order_id= lookup / get_delivery_status
  Confirmed --> [*]
  Reconciled --> [*]
```

---

## Core Innovation vs. Baseline

Built on the open-source [`cognizant-ai-labs/agentic-web`](https://github.com/cognizant-ai-labs/agentic-web) / `nsdeploy` runtime (Apache-2.0, `53a787c`), MarrowDash contributes five protocol and safety extensions:

| Area | Baseline (`nsdeploy` / `agentify-website`) | MarrowDash Extension |
| :--- | :--- | :--- |
| **Multi-Provider Commerce** | Single-site assistant or 1-to-1 link | 3-origin marketplace (`little-oven` <-> `kestrel-express` + `pelicar-deliveries`) with side-by-side CRUSE comparison |
| **Domain Contract** | Unstructured natural-language tool replies | 5 Draft 2020-12 JSON Schemas in [schemas/v1/](schemas/v1/README.md) (`quote.request`, `quote.offer`, `order.request`, `order.receipt`, `order.status`) |
| **Write Failure Safety** | Generic error text on bridge drop | Spec §3.1 `UnknownOutcome` state: `0` blind write retries, persistent `client_order_id`, exportable reconciliation receipt, top-level `?client_order_id=` lookup |
| **Guardrails & Judge UX** | Requires live LLM key to verify | Keyless Crash Test Lab (`#protocol-crash-lab`), `#lo-spend-cap` guard, `validateQuoteArguments()` tamper check, and client-side `:free` 429/timeout failover |
| **Upstream Hardening & QA** | No `AbortController` patch or adversarial suite | Isolated [patches/runtime-timeout-cancel.patch](patches/runtime-timeout-cancel.patch) + 5 adversarial test suites ([tests/adversarial/](tests/adversarial/hung-peer.test.mjs)) |

---

## Security & Privacy Invariants

- **Consent-First & Zero-Traffic Before Approval (`L3`):** Declining a peer consent card sends `0` HTTP requests and `0` bytes to that peer origin (`C1`–`C3`, `L3 / PC-02`).
- **Fail-Closed `allowed_peers`:** Unlisted peer URLs and undeclared `links.json` targets fail closed (`Check 7`).
- **Strict BYOK Key Isolation (`C7`):** API keys stay in the browser tab and are sent only to the visitor's selected LLM provider; `0` `Authorization` headers or BYOK cookies ever reach courier origins (`Check 5`).
- **Zero-PII Top-Level Write Windows (`C10` / `C11`):** Street addresses, recipient names, and phone numbers are entered only inside the courier's top-level window and remain absent from LLM prompts and Little Oven receipts (`Check 6`).
- **Optimistic Concurrency & Price Integrity:** `cart_version` prevents stale cart checkouts (`CT-10`), `expected_price_minor` + `validateQuoteOffer()` block bait-and-switch quotes (`CT-06`), and `#lo-spend-cap` requires explicit confirmation before opening over-cap write windows.
- **Closed Coded-Tool Sandbox:** All 3 sites ship `coded_tools=none` (`runtime/sandbox-worker.js` locked via `connect-src 'none'`).

---

## Testing, Conformance & Verification Results

All checks below ran live against the repository and deployed Cloudflare Pages URLs:

| Gate | Command | Verified Result |
| :--- | :--- | :--- |
| **Network Build Check** | `node scripts/build_network.mjs sites/<site>/<net>.hocon --manifest sites/<site>/agent-manifest.json --check` | **PASS** (`0` errors, `0` warnings across all 3 sites) |
| **L8 Runtime Byte-Integrity** | `node scripts/check_runtime_integrity.mjs` | **PASS** (`37 files x 4 copies byte-identical`) |
| **Secret Scan** | `node scripts/check_no_secrets.mjs` | **PASS** (`647 files scanned, 0 secrets found`) |
| **Unit, Contract & Adversarial Suite** | `npm test` | **PASS** (`54/54` tests passed, `0` failures) |
| **Cross-Origin Headless Chrome Matrix** | `node tests/browser/cross-origin.spec.mjs --skip-write-docs` | **PASS** (`E2E-02`, `L3 / PC-02`, `C1-C3/C7/C9`, `C10/C11`, `SP-01/SP-02`, `C8`) |
| **Live Partner Preflight** | `node scripts/check_partner.mjs https://marrowdash-kestrel-express.pages.dev/kestrel --origin https://marrowdash-little-oven.pages.dev` (and Pelicar) | **PASS** (`200 OK` across manifests, networks, bridges) |
| **Live MVP Profile §6 Suite** | `node scripts/run_conformance_checks.mjs` | **PASS** (`7/7` checks green against live `*.pages.dev`) |

Archived conformance evidence and benchmarks live in [docs/conformance/mvp-profile-0.2-checks.md](docs/conformance/mvp-profile-0.2-checks.md), [docs/conformance/chrome-matrix-report.md](docs/conformance/chrome-matrix-report.md), [docs/conformance/check-partner-outputs.txt](docs/conformance/check-partner-outputs.txt), and [docs/benchmarks/BENCHMARK_REPORT.md](docs/benchmarks/BENCHMARK_REPORT.md).

---

## Local Quickstart & Origin Switching

```bash
npm install
# Serve all 3 origins on distinct loopback hostnames (prevents C7 BYOK cookie bleed)
node scripts/dev_all.mjs
```

Switch all 3 sites cleanly between local dev (`127.0.0.1:8080`, `localhost:8081`, `[::1]:8082`) and production `https://*.pages.dev`:

```bash
node scripts/configure_origins.mjs \
  --little-oven https://marrowdash-little-oven.pages.dev \
  --kestrel https://marrowdash-kestrel-express.pages.dev \
  --pelicar https://marrowdash-pelicar-deliveries.pages.dev
```

---

## Community Toolkit & Repository Map

```text
marrowdash/
├── sites/
│   ├── little-oven/            # Origin 1: Restaurant caller UI, HOCON, Crash Test Lab, L8 runtime/
│   ├── kestrel-express/        # Origin 2: Flat-rate courier UI, bridge/, live ledger, L8 runtime/
│   └── pelicar-deliveries/     # Origin 3: Zone-tiered courier UI, bridge/, live ledger, L8 runtime/
├── schemas/v1/                 # 5 Draft 2020-12 Order-Envelope JSON Schemas + validator.mjs
├── patches/                    # Isolated upstream AbortController timeout/cancel patch
├── tests/
│   ├── adversarial/            # Prompt-injection, lying-quote, hung-peer, sly_data, UnknownOutcome
│   ├── browser/                # Headless Chrome 3-origin cross-origin.spec.mjs
│   ├── contracts/              # Order-Envelope & production-readiness contract tests
│   └── sites/                  # Domain, UI, spend-cap, Crash Lab & safety-net unit tests
├── docs/
│   ├── courier-onboarding.md   # < 1-hour guide to onboard a new static courier
│   ├── conformance/            # Archived §6 check logs, Chrome matrix & partner outputs
│   └── submission/             # DevPost submission package & < 110 s demo script
└── scripts/                    # build_network.mjs, configure_origins.mjs, check_partner.mjs, run_conformance_checks.mjs
```

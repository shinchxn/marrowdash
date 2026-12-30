# MarrowDash — Stage One + Stage Two Submission Package

**Target Standard:** Open Agentic Web MVP Profile 0.2 (`tag 0.1.0`, commit `e4a8727`)  
**Status:** Local verification passing (`npm test` all green, Chrome CDP matrix `PASS`, Conformance Checks `1–7 PASS`, `L8` byte-identical, `0` secrets) · Public Cloudflare Pages (`*.pages.dev`) deployment & live narrated video ready to execute

---

## 1. Requirement ↔ Evidence Traceability Matrix

| Requirement / DevPost Criterion | Verification Evidence in Repo | Status |
| :--- | :--- | :---: |
| **2+ Agent Network + CORS Discovery** | All 3 sites compile 2-agent internal HOCON networks (`little_oven_host` + `quote_auditor`, `kestrel_dispatch` + `tariff_calculator`, `pelicar_dispatch` + `zone_pricing_specialist`); `ACAO: *`, `coded_tools: none` | ✅ |
| **Clean Default + BYOK Override (`alibaba/qwen3.8-flash`)** | `llm_router` defaults to `https://api.otari.ai/api/v1` + `alibaba/qwen3.8-flash`; `AssistantMount.resolveProviderPair()` syncs router + model across Otari, OpenRouter (`openrouter/free`), Google, Groq, Anthropic, OpenAI with zero `127.0.0.1:8787` in shipped `.js` bundles | ✅ |
| **Keyless First-Run + Protocol Crash Test Drawer** | `sites/little-oven/` hosts zero-auto-fetch `#protocol-crash-lab` drawer (Live Origin & Schema Probe + Lying Quote/PII Leak/`UnknownOutcome` interactive dry-runs); Chrome `E2E-02 PASS` with 0 console errors & 0 requests on load | ✅ |
| **Visitor Key Isolation (`L3` / `C1–C3` / `C7`)** | `tests/browser/cross-origin.spec.mjs`: `C1-C3/C7/C9 PASS`, `L3/PC-02 PASS` (0 requests on Decline, 0 Auth headers or BYOK cookies sent to peers) | ✅ |
| **`< 120`-char Peer Inquiries + `sly_data` / PII Isolation** | `tests/sites/little-oven-actions.test.mjs`, `tests/adversarial/sly-data-scoping.test.mjs`, Chrome `C10/C11 PASS`; `little_oven.hocon` compacts both Turn 1 and Turn 2 requests `< 120` chars | ✅ |
| **Spend-Cap Guard + `validateQuoteOffer` Boundary** | `sites/little-oven/index.html` (`#lo-spend-cap`), `sites/little-oven/site.js` (`AssistantMount.review` enforces `validateQuoteOffer` + Trusted-Types-safe spend-cap dialog before popup), `tests/adversarial/lying-quote.test.mjs` | ✅ |
| **`UnknownOutcome` Non-Retry + Receipt Export** | `sites/little-oven/site.js` handles `action_receipts` (`unknown` + `cancelled`), persists `active_delivery` in `sessionStorage`, exports `{ client_order_id, quote_ref, expected_price_minor, courier_contact }` JSON (`#delivery-banner-copy` / `#delivery-banner-download`) | ✅ |
| **Storage Partitioning Mitigation + Cancel State** | `bridge-actions.js` annotates partitioned iframe `not_found` with top-level `reconcile_url`; `SP-01/SP-02 PASS` in Chrome; `cancelDelivery` sets `status` & `state` = `"cancelled"`, `order.status.schema.json` includes `"cancelled"`, persisted `seq` | ✅ |
| **Cloudflare Pages Static HTTPS Switch + `_headers`** | `scripts/configure_origins.mjs` (staged atomic build-before-commit), `_headers` across all 3 sites (incl. `/agent-mcp.json`, `/runtime/sandbox-worker.js` CSP, dynamic `frame-ancestors`), `tests/contracts/production-readiness.test.mjs PASS` | ✅ |
| **L8 Runtime Byte-Integrity & Isolated Patching** | `scripts/check_runtime_integrity.mjs` (`37 files x 4 copies byte-identical`), `patches/runtime-timeout-cancel.patch` + `patches/README.md` (`ADR-003`), tested cleanly via `tests/adversarial/hung-peer.test.mjs` | ✅ |
| **Zero Secrets Leak** | `scripts/check_no_secrets.mjs` (`0 secrets found`) | ✅ |
| **Order-Envelope Toolkit & Onboarding (`< 1 hour`)** | `schemas/v1/*.schema.json`, `tests/fixtures/order-envelope-fixtures.json`, `docs/courier-onboarding.md` | ✅ |
| **Community Registry & Interop** | `docs/agentic_websites.md` entry drafted (`little-oven`, `kestrel-express`, `pelicar-deliveries`) + RungLab/NandaSeal community probe preset in Crash Test Lab | ✅ |
| **Live Public HTTPS Deploy + `E2E-03` + Video** | Deploy 3 `*.pages.dev` Cloudflare Pages origins, verify `check_partner.mjs` / `run_conformance_checks.mjs`, capture live `N=10` Otari/OpenRouter metrics & record `<= 110 s` YouTube video | ⏳ Deploy/Record |

---

## 2. Stage Two Judge Scoring Alignment (DevPost Text Description)

### Project Overview — **MarrowDash**
MarrowDash demonstrates multi-origin agentic food ordering and last-mile courier dispatch using **three completely static websites** and **zero backend servers or payment rails**:
- **Little Oven Pizza** (caller): static menu, optimistic `cart_version` cart management, visitor Delivery Spend Cap Guard, CRUSE comparison card, and `UnknownOutcome` reconciliation banner.
- **Kestrel Express** & **Pelicar Deliveries** (couriers): independent origins exporting read/write capabilities over cross-origin Action Bridges and schemas (`schemas/v1/` Draft 2020-12), keeping street address, recipient name, and phone number strictly inside each courier's own top-level origin window.

### Judge Highlights
1. **Technological Implementation:** Strictly adheres to Open Agentic Web MVP Profile 0.2 — `L8` 100% byte-identical runtime across all 4 copies, `closed` peer allowlist, `< 120`-char consented Turn 1/2 inquiries, zero `coded_tools`, idempotent `client_order_id` write dedup, and isolated `AbortController` hardening patch (`patches/runtime-timeout-cancel.patch`).
2. **Design & User Safety:** Visitor Spend Cap (`#lo-spend-cap`) warns before any over-cap quote reaches a courier popup; confirmation dialogs focus headings (`tabIndex = -1`) to prevent accidental Enter submits; PII never touches LLM prompts or restaurant logs (`C10/C11`).
3. **Ecosystem & Potential Impact:** Ships a reusable **Order-Envelope Toolkit** (`schemas/v1/` + adversarial test suite + `< 1 hour` `docs/courier-onboarding.md`) so any static courier site can plug into any caller site interoperably.

### Otari Submission Feedback (Required 1–2 Sentences)
> *MarrowDash uses Hosted Otari (`alibaba/qwen3.8-flash`) cleanly as our zero-proxy default across three static origins with fast tool-calling latency; clearer error codes distinguishing unsupported tool schemas vs. rate limits directly on the router response make browser-side BYOK UX even smoother.*

---

## 3. Human-Narrated Demo Video Script (`<= 110 s`)

| Timestamp | Visual on Screen | Spoken Narration & Secret-Safety Check |
| ---: | :--- | :--- |
| **0:00–0:20** | Live `https://little-oven.pages.dev` (`Keyless First-Run`); expand **Keyless Courier Protocol & Crash Test Lab**; click **1. Lying Quote (+$12 tamper)** + show `#lo-spend-cap` set to `$10.00` | "This is MarrowDash—three static Cloudflare Pages origins coordinating food delivery with zero backend server. Without entering any API key, any judge can open our Crash Test Lab and see a `+$12` price-tamper quote blocked with `PRICE_MISMATCH`, while our Spend-Cap Guard caps delivery fees at \$10 before any popup opens." |
| **0:20–0:32** | Click **Live Origin & Schema Probe** (`Include unaffiliated community peer: agentic.runglab.dev`), show all 4 origins HTTP 200 + `ACAO: *` | "On click, it verifies live CORS headers, 2-agent manifests, and Draft 2020-12 schemas across `little-oven`, `kestrel-express`, `pelicar-deliveries`, and an independent community peer." |
| **0:32–0:44** | Open **AI model settings**, connect Otari (`alibaba/qwen3.8-flash` — key masked off-screen, `#ns-key` `type="password"`), add 2 Margheritas to cart | "Connecting an Otari key stays strictly in browser storage—never in URLs or peer requests. I add two Margheritas and ask for delivery quotes." *(Confirm key input stays masked.)* |
| **0:44–0:58** | Consent cards show `< 120`-char Zone-B inquiry (`no PII`); click **Allow** on both; CRUSE card compares Kestrel (`$7.99`) vs Pelicar (`$6.50`) | "Each courier consent card shows a compact `< 120`-character zone-only request with zero street address or phone number. Both courier bridges quote inside sandboxed frames." |
| **0:58–1:18** | Select Kestrel -> top-level `https://kestrel-express.pages.dev` popup opens -> enter synthetic details -> submits `KES-8821` -> Little Oven banner shows `Confirmed` + Reconciliation Export | "Choosing Kestrel opens Kestrel's own origin window so name, street address, and phone never cross back to Little Oven or the LLM. Little Oven displays the `client_order_id` link and downloadable reconciliation receipt." |
| **1:18–1:32** | Click **3. Write-Window Drop (`UnknownOutcome`)** in Crash Test Lab + click top-level `?client_order_id=...` link | "If a courier popup ever drops mid-flight, MarrowDash refuses blind duplicate retries (`UnknownOutcome`) and links directly to the courier's top-level unpartitioned ledger." |
| **1:32–1:46** | Brief terminal overlay showing `check_runtime_integrity.mjs` (`L8 PASS`), `check_no_secrets.mjs` (`0 secrets`), and `npm test` (`53/53 PASS`) | "All runtime copies stay 100% byte-identical, zero secrets ship in any bundle, and our full contract, adversarial, and headless Chrome suite passes. Ready for the Open Agentic Web." |

### Pre-Recording Secret-Masking Checklist
- [ ] Run `node scripts/check_no_secrets.mjs` -> verify `0 secrets found`.
- [ ] Verify `#ns-key` is `type="password"` (never show plaintext key on screen or in DevTools Network headers).
- [ ] Hide DevTools Application/Storage tabs and clear shell history before recording terminal verification clips.
- [ ] Confirm video total duration `<= 110 s` before uploading unlisted/public YouTube link.

---

## 4. Production Deployment & Post-Deploy Verification Commands

```bash
# 1. Switch all 3 origins atomically to deployed Cloudflare Pages / static HTTPS hosts
node scripts/configure_origins.mjs \
  --little-oven https://<your-little-oven-host> \
  --kestrel https://<your-kestrel-express-host> \
  --pelicar https://<your-pelicar-deliveries-host>

# 2. Verify build, runtime integrity, secrets, and full test suite on HTTPS config
node scripts/build_network.mjs sites/little-oven/little_oven.hocon --check
node scripts/build_network.mjs sites/kestrel-express/kestrel.hocon --check
node scripts/build_network.mjs sites/pelicar-deliveries/pelicar.hocon --check
node scripts/check_runtime_integrity.mjs
node scripts/check_no_secrets.mjs
npm test

# 3. Verify live HTTPS partner discovery and full MVP Profile §6 conformance
node scripts/check_partner.mjs https://<your-kestrel-express-host>/kestrel --origin https://<your-little-oven-host>
node scripts/check_partner.mjs https://<your-pelicar-deliveries-host>/pelicar --origin https://<your-little-oven-host>
LITTLE_OVEN_URL=https://<your-little-oven-host> KESTREL_URL=https://<your-kestrel-express-host> PELICAR_URL=https://<your-pelicar-deliveries-host> \
  node scripts/run_conformance_checks.mjs
```

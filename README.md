# MarrowDash — Multi-Origin Agentic Order & Delivery Reference

**Conformance Target:** Open Agentic Web MVP Profile 0.2 (tag `0.1.0`, commit `e4a8727`), maintained 0.3-compatible.

MarrowDash is a **purely static, browser-executed, 3-origin federated reference** for multi-provider restaurant-to-delivery coordination. All agent networks compile to data-only `.network.json` files and execute locally inside the visitor's browser tab with **zero backend servers, zero databases, zero payment rails, and zero coded-tool bundles**.

## Live Production Origins (Cloudflare Pages)

| Origin | Role | Topology | Live URL | Local Dev Origin |
| :--- | :--- | :--- | :--- | :--- |
| [sites/little-oven/](sites/little-oven/index.html) | Restaurant Caller | 2 agents (`little_oven_host` + `quote_auditor`) + 4 `website_*` tools | https://marrowdash-little-oven.pages.dev | `http://127.0.0.1:8080` |
| [sites/kestrel-express/](sites/kestrel-express/index.html) | Courier A (Flat-Rate) | 2 agents (`kestrel_dispatch` + `tariff_calculator`) + 4 canonical bridge actions | https://marrowdash-kestrel-express.pages.dev | `http://localhost:8081` |
| [sites/pelicar-deliveries/](sites/pelicar-deliveries/index.html) | Courier B (Zone-Tiered) | 2 agents (`pelicar_dispatch` + `zone_pricing_specialist`) + identical 4 bridge actions | https://marrowdash-pelicar-deliveries.pages.dev | `http://[::1]:8082` |

## Key Engineering Highlights

- **Byte-Identical Runtime (`L8`):** All deployed `sites/*/runtime/` folders remain 100% byte-identical (`37` files × `4` copies) to `cognizant-ai-labs/agentic-web/skills/agentify-website/runtime/`.
- **Keyless Protocol & Crash Test Lab:** Built-in zero-API-key drawer on Little Oven ([sites/little-oven/index.html](sites/little-oven/index.html)) with click-triggered live origin/CORS/schema probes (`agent-manifest.json`, `*.network.json`, `links.json`, optional unaffiliated community peers) and in-memory adversarial dry-runs (Lying Quote `+$12`, PII/`sly_data` leak containment, and `UnknownOutcome` non-retry).
- **Visitor Spend-Cap Guard & CRUSE Comparison:** Visitor-configurable delivery fee cap (`#lo-spend-cap`) flagged in CRUSE and enforced at `AssistantMount.review()`, plus structured chat cards and CRUSE comparison boxes.
- **PII-Isolated Top-Level Write Windows & Live Courier Ledgers:** Shipping name, street address, and phone number are entered strictly inside Kestrel's or Pelicar's own top-level popup window—never sent to the LLM or Little Oven. Confirmed deliveries populate each courier's live browser ledger (`#recent-orders`) and reconcile across storage partitioning via `?client_order_id=...`.
- **Client-Side BYOK & Inference Resilience (`sites/*/site.js`):**
  - Supports **Connect with Otari** (`api.otari.ai` OAuth PKCE), **Connect with OpenRouter** (`nvidia/nemotron-3.5-lightning:free`, `z-ai/glm-5.3:free`, `google/gemma-4-26b-a4b-it:free`, `google/gemini-2.5-flash-lite`), **Google AI Studio**, **Groq**, **OpenAI**, and **Anthropic** directly from the browser.
  - Includes a **Verify connection** preflight ping, OpenRouter `:free` `429`/timeout failover with `250 ms` request pacing and reasoning-token suppression, duplicate-tool/post-CRUSE loop breakers, and automatic `render_cruse` / `website_request_delivery` schema normalization.
- **Order-Envelope Toolkit (`/schemas/v1/`) & Isolated Patch:** 5 Draft 2020-12 JSON Schemas ([schemas/v1/README.md](schemas/v1/README.md)), `< 1-hour` [Courier Onboarding Guide](docs/courier-onboarding.md), and isolated timeout/cancel patch ([patches/runtime-timeout-cancel.patch](patches/runtime-timeout-cancel.patch)).

## Quickstart

### Local 3-Hostname Dev
```bash
npm install
# Serve all 3 origins on distinct loopback hostnames (prevents C7 BYOK cookie bleed)
node scripts/dev_all.mjs
```

### Switch Origins (`dev` <-> `https://*.pages.dev`)
```bash
node scripts/configure_origins.mjs \
  --little-oven https://marrowdash-little-oven.pages.dev \
  --kestrel https://marrowdash-kestrel-express.pages.dev \
  --pelicar https://marrowdash-pelicar-deliveries.pages.dev
```

## Verification Suites

```bash
node scripts/check_runtime_integrity.mjs
node scripts/check_no_secrets.mjs
node scripts/build_network.mjs sites/little-oven/little_oven.hocon --manifest sites/little-oven/agent-manifest.json --check
node scripts/build_network.mjs sites/kestrel-express/kestrel.hocon --manifest sites/kestrel-express/agent-manifest.json --check
node scripts/build_network.mjs sites/pelicar-deliveries/pelicar.hocon --manifest sites/pelicar-deliveries/agent-manifest.json --check
npm test
node tests/browser/cross-origin.spec.mjs --skip-write-docs
node scripts/run_conformance_checks.mjs
```

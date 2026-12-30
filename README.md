# MarrowDash — Multi-Origin Agentic Order & Delivery Reference

**Conformance Target:** Open Agentic Web MVP Profile 0.2 (tag `0.1.0`, commit `e4a8727`), maintained 0.3-compatible.

MarrowDash is a **purely static, browser-executed, 3-origin federated reference** for multi-provider restaurant-to-delivery coordination. All agent networks compile to data-only `.network.json` files and execute locally inside the visitor's browser tab with zero backend servers, zero databases, zero payment rails, and zero coded-tool bundles.

## Three Independent Static Origins

| Origin | Role | Topology | Local Dev Origin |
| :--- | :--- | :--- | :--- |
| [sites/little-oven/](file:///d:/projects/marrowdash/sites/little-oven/index.html) | Restaurant Caller | 1 front agent (`little_oven_host`) + 4 `website_*` tools | `http://127.0.0.1:8080` |
| [sites/kestrel-express/](file:///d:/projects/marrowdash/sites/kestrel-express/index.html) | Courier A (Flat-Rate) | 1 front agent (`kestrel_dispatch`) + 4 canonical bridge actions | `http://localhost:8081` |
| [sites/pelicar-deliveries/](file:///d:/projects/marrowdash/sites/pelicar-deliveries/index.html) | Courier B (Zone-Tiered) | 2 agents (`pelicar_dispatch` -> `zone_pricing_specialist`) + identical 4 bridge actions | `http://[::1]:8082` |

## Key Engineering Highlights
- **Byte-Identical Runtime (`L8`):** All deployed `sites/*/runtime/` folders are 100% byte-identical to `cognizant-ai-labs/agentic-web/skills/agentify-website/runtime/` (`nsdeploy` `53a787c`).
- **Isolated Timeout & Turn-Cancel Hardening:** [patches/runtime-timeout-cancel.patch](file:///d:/projects/marrowdash/patches/runtime-timeout-cancel.patch) implements turn-level `AbortController` propagation (`8 s` manifest fetch, `10 s` bridge read, LLM fetch abort, UI **Cancel turn** button) without mutating deployed `runtime/`.
- **Order-Envelope Toolkit (`/schemas/v1/`):** 5 Draft 2020-12 JSON Schemas ([schemas/v1/README.md](file:///d:/projects/marrowdash/schemas/v1/README.md)) + `< 1-hour` [Courier Onboarding Guide](file:///d:/projects/marrowdash/docs/courier-onboarding.md).
- **Spec §3.1 Write Safety & PII Containment:** Caller-generated `client_order_id` + `expected_price_minor` prevent bait-and-switch pricing and duplicate bookings; `UnknownOutcome` executes **0 autonomous retries** and reconciles via top-level `courier_contact?client_order_id=...`.

## Quickstart (Local 3-Hostname Dev)
```bash
# Serve all 3 origins on distinct loopback hostnames (prevents C7 BYOK cookie bleed)
node scripts/dev_all.mjs
```

## Verification Suites
```bash
node scripts/check_runtime_integrity.mjs
node scripts/check_no_secrets.mjs
node scripts/build_network.mjs sites/little-oven/little_oven.hocon --manifest sites/little-oven/agent-manifest.json --check
node scripts/build_network.mjs sites/kestrel-express/kestrel.hocon --manifest sites/kestrel-express/agent-manifest.json --check
node scripts/build_network.mjs sites/pelicar-deliveries/pelicar.hocon --manifest sites/pelicar-deliveries/agent-manifest.json --check
node --test "tests/contracts/*.test.mjs" "tests/sites/*.test.mjs" "tests/adversarial/*.test.mjs" tests/linking/marrowdash-journey.test.mjs
```


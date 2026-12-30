# MVP Profile 0.2 Section 6 Conformance Pack

**Mode:** Live HTTPS Origins
**Generated:** 2026-12-26T07:06:56.239Z

| Check | Requirement | Result | Measured Evidence |
| :--- | :--- | :---: | :--- |
| **Check 1** | 2+ Agent Network + CORS Discovery | **PASS** | littleOven: HTTP 200, ACAO=*, agents=3, coded_tools=none; kestrel: HTTP 200, ACAO=*, agents=3, coded_tools=none; pelicar: HTTP 200, ACAO=*, agents=3, coded_tools=none |
| **Check 2** | Default Otari & BYOK Router Config | **PASS** | default=https://api.otari.ai/api/v1, mock=false, byok=https://api.otari.ai/api/v1 |
| **Check 3** | Grounded Capabilities & Partner Bridge Preflight | **PASS** | check_partner.mjs passed for both kestrel & pelicar; bridge/action-bridge.html omits X-Frame-Options: DENY |
| **Check 4** | Consented Cross-Origin Load (Exact Network Names) | **PASS** | consentPrompts=3, maxLen=39 chars |
| **Check 5** | Visitor Key Isolation | **PASS** | peerRequests=18, authHeadersToPeers=0, fakeKeyInRouterTraces=0 |
| **Check 6** | Private-Context (sly_data) Absence & Receipt PII Blocking | **PASS** | sly_data redacted and absent from peer/router payloads; order.receipt strictly reference-only |
| **Check 7** | Fail-Closed Invalid Network, L6 Over-Budget & Denied Origin | **PASS** | manifestAllowsPeer rejected unlisted origin; resolveRemote rejected wrong_name; 2nd Kestrel call in Turn 1 skipped (L6) |

## Live Production & External Peer Status

- **Local 3-origin checks (1–7):** Executed and verified directly against real `serve_site.mjs` HTTP servers and `Engine`.
- **Live HTTPS deployment checks (`T-013` / `T-016`):** Run `node scripts/run_conformance_checks.mjs` with `LITTLE_OVEN_URL`, `KESTREL_URL`, and `PELICAR_URL` set after publishing to GitHub Pages and Cloudflare Pages.
- **Unaffiliated External Community Peer (`E2E-03`):** Pending deployment and outbound network run against a live community site from `docs/agentic_websites.md`.

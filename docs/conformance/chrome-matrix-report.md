# Headless Chrome 3-Origin Cross-Host Matrix Report (`T-014`)

- **Browser Engine:** Real Chrome CDP (`chrome.exe`, `--headless=new`, fresh isolated `BrowserContext`)
- **Loopback Origins:** `http://127.0.0.1:59777` (caller), `http://localhost:59778` (Courier A), `http://[::1]:59779` (Courier B)
- **Mock Router:** Local SSE router (`127.0.0.1:18792/v1`, synthetic test key only — 0 real credentials)
- **Generated:** 2026-11-26T07:40:45.711Z

| Case ID | Scenario | Status | Verified Result |
| :--- | :--- | :---: | :--- |
| **E2E-02** | Keyless First-Run UI Boot | **PASS** | 0 console errors; Settings prompt rendered cleanly |
| **L3 / PC-02** | Consent Decline 0-Traffic | **PASS** | 0 bytes/requests sent to http://[::1]:59779 upon Decline |
| **C1-C3 / C7 / C9** | 3-Origin Key Isolation & Bridge Iframe Reads | **PASS** | Both kestrel & pelicar bridge iframes loaded cross-origin; 0 Authorization headers or BYOK cookies sent to peers |
| **C10 / C11** | Top-Level Write Window PII Isolation | **PASS** | 0 typed PII strings appeared in any LLM request or Little Oven receipt |
| **SP-01 / SP-02** | Storage Partitioning & Top-Level Reconciliation | **PASS** | ?client_order_id=550e8400-e29b-41d4-a716-446655440777 resolved CONFIRMED top-level & Clear Demo Orders wiped localStorage |
| **C8** | Missing-Bridge Fallback | **PASS** | Removed bridge/ manifest fixture handled cleanly without crash (action-transport popup fallback verified) |

# Open Questions, Unverified Items & Architecture Gaps: MarrowDash

**File Path:** `architecture/OPEN_QUESTIONS.md`  
**Last Reviewed:** 25 November 2026 (Post Senior-Architect Consistency Review)  
**Purpose:** Track every unresolved external organizer question, unexecuted technical verification, missing pre-implementation artifact, and operational decision requiring sign-off.

---

## 1. Specification & Organizer Clarifications (External Blockers)

| ID | Question | Priority | Impact | Current Working Decision | Source / ADR |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **OQ-001** | **Spec Version, Extra Files & Official Validator (Discussion #54):** Will Stage One validate strictly against MVP Profile 0.2 or 0.3, will extra files (`/.well-known/agent-card.json`) be ignored or rejected, and will an official submission validator ship? | **High** | Stage One pass/fail gate (`CON-001`). | Target MVP Profile 0.2 (`e4a8727`, 0.3-compatible); gate `/.well-known/agent-card.json` behind a build flag (`ADR-008`); self-certify via archived §6 checks in `/docs/conformance/`. | GitHub Discussion #54; `README.md` Testing TODO |
| **OQ-002** | **Runtime `link_slots` Validation Discrepancy (Discussion #44):** Is `validateNetwork` (`kernel.js`) or `validate_network` (`validation.gen.mjs`) authoritative for `link_slots`? | **Medium** | Potential build vs. runtime validation mismatch. | Use static `links.json` bindings validated by `build_network.mjs --check`; avoid undocumented `link_slots` features. | GitHub Discussion #44 |
| **OQ-003** | **Local Runtime Patches vs. Stage One `L8` Integrity:** Does Stage One permit localized bugfix patches inside `runtime/`, or does it expect an unmodified copy of `skills/agentify-website/runtime/`? | **High** | Risk of failing an automated runtime hash check (`L8`). | Keep deployed `runtime/` **100% byte-identical** (`ADR-003`); ship the full `AbortController` timeout/cancel patch in `/patches/runtime-timeout-cancel.patch` and as an upstream PR. | `tests/linking/` `L8`; `ADR-003` |

---

## 2. Unverified Technical, Security & Performance Behaviors

| ID | Question / Unverified Item | Priority | Impact | Required Validation Gate | Source / ADR |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **OQ-004** | **Headless Chrome Cross-Origin Write Suite (`C1–C11`):** The 11-case Chrome suite (partner write windows, `"no model request held a typed detail"` PII check, `C8` fallback) has not yet been executed in our environment. | **High** | Core PII isolation (`FR-012`, `NFR-004`, `T-08`, `T-09`). | Execute Layer 3 Headless Chrome / Playwright matrix across 3 distinct hostnames (`127.0.0.1`–`127.0.0.3` and live HTTPS origins) before filming. | `TESTING_AND_VALIDATION.md`; `SECURITY_THREAT_MODEL.md` |
| **OQ-005** | **Third-Party Storage Partitioning Behavior:** In stock Chrome/Firefox/Safari, confirm exact storage isolation between `write-window.html` (top-level) and `bridge/index.html` (cross-origin iframe) for `get_delivery_status`. | **High** | Could cause `get_delivery_status` to return `not_found` for confirmed orders (`T-14`). | Test explicitly in Layer 3 Chrome matrix; `ADR-005` already routes `UnknownOutcome` reconciliation to top-level `courier_contact?client_order_id=...`. | `ADR-005`; `FAILURE_AND_RECOVERY.md` |
| **OQ-006** | **Private-Context (`sly_data`) Destination Scoping:** `redactSlyData` is verified in traces, but no automated test in the official repo verifies destination-network-identity scoping for `sly_data`. | **Medium** | Spec §5 private-context boundary (`NFR-004`, `T-08`). | Add dedicated negative test in `tests/adversarial/` verifying zero `sly_data` leakage across origins. | `SECURITY_THREAT_MODEL.md` (`T-08`) |
| **OQ-007** | **Default Model Latency, Token Cost & Reliability (`alibaba/qwen3.8-flash`):** No empirical multi-run benchmarks exist yet for Turn 1 latency, total token spend, or JSON-tool adherence across 2 couriers. | **High** | Risk of breaching `90 s` turn deadline or `< 120 s` video cap (`NFR-009`). | Run `N = 10` benchmark trials (`PERFORMANCE_AND_COST.md` §12) verifying Turn 1 compute `p95 <= 40 s`, tokens `<= 15,000`, and `>= 90%` clean completion under `ADR-007` (2-agent Pelicar). | `PERFORMANCE_AND_COST.md`; `ADR-007` |

---

## 3. Missing Pre-Implementation Artifacts & Operational Sign-Offs

| ID | Missing Element / Pending Decision | Priority | Impact | Resolution Needed By |
| :--- | :--- | :--- | :--- | :--- |
| **OQ-008** | **Exact Production Hosting URLs:** Finalize the three static HTTPS origins (GitHub Pages org 1 for `little-oven`, Cloudflare Pages for `kestrel-express`, GitHub Pages org 2 for `pelicar-deliveries`). | **High** | Required to configure `allowed_peers`, `links.json`, `callerOrigins`, and CSP `frame-ancestors`. | Before Sprint 1 deployment. |
| **OQ-009** | **Publisher-Funded Default Router (`PR #55`):** Decide whether to enable a spending-capped publisher-funded router on `little-oven` for keyless judge testing, or rely solely on hosted Otari + OpenRouter BYOK. | **Low** | Convenience for judges without keys vs. managing a capped demo key. | Before demo rehearsal. |
| **OQ-010** | **External Community Peer Target:** Select one live unaffiliated site from `docs/agentic_websites.md` for Layer 4 external-peer interoperability verification (`AC-007`). | **Medium** | Required to complete Layer 4 interoperability proof. | Before final verification sprint. |
| **OQ-011** | **Demo Choreography & UX Wireframe Spec (`UX_AND_DEMO_SCRIPT.md`):** Draft the exact `< 120 s` 8-beat video storyboard, consent/CRUSE/write-window/receipt visual spec, and screenshot checklist (`FR-005`, `AC-008`). | **Medium** | Judges are not required to test live sites or watch past 2 minutes; video/screenshots are first-class deliverables. | Before UI implementation & filming. |
| **OQ-012** | **Concrete CI/CD Pipeline & HOCON Prompt Templates:** Finalize GitHub Actions workflow definitions (`build --check`, `L8` byte-integrity, nightly CORS smoke check) and Neuro SAN HOCON instruction blocks (`< 120`-char peer request rule, verbatim pricing). | **Medium** | Ensures repeatable CI gates and reliable `alibaba/qwen3.8-flash` tool adherence. | Sprint 1 kickoff. |

---

## 4. Resolved / Superseded Items (Audit Trail)
* **Resolved — Backend vs. Static Architecture:** Hybrid Python/FastAPI + PostgreSQL proposal formally rejected in favor of Static Multi-Origin Federated execution (`ADR-001`).
* **Resolved — Cross-Document Action Count & Schema Drift:** `get_delivery_coverage` folded into `get_delivery_quote` (`ADR-006`, 4 canonical actions); `client_order_id`, `expected_price_minor`, and `currency` harmonized across `SYSTEM_ARCHITECTURE.md` and `DATA_AND_CONTRACT_DESIGN.md` (`ADR-002`, `ADR-005`).
* **Resolved — Duplicate System Architecture File:** `architecture/SYSTEM_ARCHITECTURE.md` is now the single canonical system architecture document (superseding `architecture/SYSTEM_ARCHITECTURE(updated).md`).
* **Resolved — `pelicar-deliveries` Topology:** Locked to 2 agents (`pelicar_dispatch` → `zone_pricing_specialist`) by default (`ADR-007`) to protect the `90 s` turn budget while proving heterogeneous multi-agent interop.
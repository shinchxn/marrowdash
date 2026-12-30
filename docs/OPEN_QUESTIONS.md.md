# Open Questions & Unverified Items: MarrowDash

**File Path:** `architecture/OPEN_QUESTIONS.md`  
**Last Updated:** 24 November 2026  

---

## 1. Specification & Organizer Clarifications (External Blockers)

| ID | Question | Priority | Impact | Current Working Assumption | Source Traceability |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **OQ-001** | **Spec Version & Extra Files (Discussion #54):** Will Stage One validate strictly against MVP Profile 0.2 or 0.3, will extra metadata files (such as `/.well-known/agent-card.json`) be ignored or rejected, and will an official submission validator ship before the deadline?[cite: 1, 3, 4] | **High** | Stage One pass/fail conformance gate[cite: 1, 3]. | Target MVP Profile 0.2 (`e4a8727`) with 0.3-compatible outputs; gate `/.well-known/agent-card.json` behind a build flag; self-certify via archived §6 checks[cite: 1, 3, 4]. | GitHub Discussion #54; `README.md` Testing TODO[cite: 1, 3, 4, 6] |
| **OQ-002** | **Runtime `link_slots` Validation Discrepancy (Discussion #44):** Which validation entry point (`validateNetwork` in `kernel.js` vs. generated validation function) is authoritative for `link_slots`?[cite: 4] | **Medium** | Potential build vs. runtime validation mismatch if `link_slots` are used[cite: 4]. | Use static `links.json` bindings validated by `build_network.mjs --check` and avoid undocumented `link_slots` edge cases[cite: 1, 3, 4]. | GitHub Discussion #44[cite: 4] |
| **OQ-003** | **Local Runtime Patches vs. Stage One `L8` Integrity:** Does Stage One permit localized bugfix patches inside `runtime/` (e.g., `remote.js` fetch timeout), or does it expect an unmodified copy of `skills/agentify-website/runtime/`?[cite: 1, 3] | **High** | Risk of failing an automated runtime hash/integrity check (`L8`)[cite: 1, 3]. | Keep deployed `runtime/` 100% byte-identical on live origins; ship the `AbortController` timeout/cancel patch in `/patches/` and as an upstream PR[cite: 1, 3]. | `tests/linking/` `L8`; ADR §10.8, §19.4[cite: 1, 3] |

---

## 2. Unverified Technical & Browser Behaviors

| ID | Question | Priority | Impact | Current Working Assumption / Resolution Path | Source Traceability |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **OQ-004** | **Headless Chrome Cross-Origin Write Execution (`C1–C11`):** The 11-case headless Chrome suite (including `C10`/`C11` partner write windows and PII isolation) was not executed in the Phase 1 environment[cite: 1, 3]. Do all assertions pass across our 3 distinct origins? | **High** | Core PII isolation and bridge-write reliability (`FR-012`, `NFR-004`)[cite: 1, 3]. | Run `tests/linking/chrome/run_linking_check.mjs` in a Chrome-enabled CI/dev environment during Layer 3 verification[cite: 1, 3]. | Forensic Analysis §6, §8.1[cite: 1, 3] |
| **OQ-005** | **Third-Party Storage Partitioning on `get_delivery_status`:** In stock Chrome/Firefox/Safari, does third-party storage partitioning prevent a courier's cross-origin bridge iframe from reading orders written in the courier's top-level write window? | **High** | Could cause `get_delivery_status` to return `not_found` for confirmed orders or break `UnknownOutcome` reconciliation. | Test explicitly in Chrome `C10`/`C11`; pass caller-generated `client_order_id` in `order_request` and reconcile `UnknownOutcome` via the courier's top-level `courier_contact?client_order_id=...` page. | Doubt-cycle analysis (`D1`, `D2`) + MVP Profile §3.1[cite: 1, 3] |
| **OQ-006** | **Private-Context (`sly_data`) Destination Scoping:** `redactSlyData` is confirmed in traces, but no automated test in the repository verifies destination-network-identity scoping for `sly_data`[cite: 1, 3]. | **Medium** | Spec §5 private-context boundary (`NFR-004`)[cite: 1, 3]. | Add a dedicated negative test in `tests/adversarial/` verifying zero `sly_data` leakage across origins[cite: 1, 3]. | Forensic Analysis §8.3; MVP Profile §5[cite: 1, 3] |
| **OQ-007** | **Default Model Latency & Tool-Calling Reliability (`alibaba/qwen3.8-flash`):** What is the actual end-to-end latency, token cost, and JSON-tool adherence of the default hosted Otari model across a 2-courier quote-and-book flow?[cite: 1, 3] | **High** | Risk of exceeding the `90 s` turn deadline or failing tool calls during live demo/judging (`NFR-009`)[cite: 1, 3]. | Collapse `little-oven` to 1 front agent, fold coverage into `get_delivery_quote`, and benchmark early on `alibaba/qwen3.8-flash`[cite: 1, 3]. | Forensic Analysis §8.3; ADR §11 (R8, R11)[cite: 1, 3] |

---

## 3. Project & Operational Decisions Pending Sign-Off

| ID | Question | Priority | Impact | Resolution Needed By |
| :--- | :--- | :--- | :--- | :--- |
| **OQ-008** | **Exact Production Hosting URLs:** What are the final three static HTTPS origins (e.g., GitHub Pages org 1 for `little-oven`, Cloudflare Pages for `kestrel-express`, GitHub Pages org 2 for `pelicar-deliveries`)?[cite: 1, 3] | **Medium** | Required to finalize `allowed_peers`, `links.json`, and `callerOrigins` before deployment[cite: 1, 3]. | Before Sprint 1 deployment. |
| **OQ-009** | **Publisher-Funded Default Router for Demo Origin:** Should we enable the post-cutoff publisher-funded default router (`PR #55`) on `little-oven` for zero-friction judge testing, or rely solely on hosted Otari + BYOK?[cite: 1, 3] | **Low** | Reduces judge friction (`Risk #4`), but requires managing a spending-capped key[cite: 1, 3]. | Before demo rehearsal. |
| **OQ-010** | **External Community Peer Target:** Which specific live site from `docs/agentic_websites.md` will we select for Layer 4 external-peer interoperability verification?[cite: 1, 3] | **Low** | Completes Layer 4 interoperability proof (`AC-007`)[cite: 1, 3]. | Before final verification sprint. |
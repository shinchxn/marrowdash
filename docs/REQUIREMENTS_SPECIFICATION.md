# Requirements Specification: MarrowDash (Open Agentic Web Reference)

**File Path:** `architecture/REQUIREMENTS_SPECIFICATION.md`  
**Conformance Baseline:** Open Agentic Web MVP Profile 0.2 (tag `0.1.0`, commit `e4a8727`, 6 Nov 2026), maintained 0.3-compatible[cite: 1, 3]  
**Verification Legend:**
* **`[VERIFIED]`** — Backed by DevPost rules, MVP Profile 0.2 specification text, or executed repository code/tests (`Node v24.22.3`, 105 passing tests)[cite: 1, 3].
* **`[UNVERIFIED]`** — Derived from unexecuted browser suites, unanswered organizer discussions, or unbenchmarked runtime/model behaviors[cite: 1, 3, 4].

---

## 1. Functional Requirements (FR)

### 1.1 Mandatory Submission & Publication Artifacts (Stage One Gate)
| ID | Requirement | Status | Source Traceability |
| :--- | :--- | :--- | :--- |
| **FR-001** | Each participating website must publish a publicly accessible `agent-manifest.json`, resolved `*.network.json` (data-only Neuro SAN HOCON serialization), and `links.json` over HTTPS with CORS headers[cite: 1, 3, 4, 6]. | `[VERIFIED]` | DevPost Rules §4; MVP Profile 0.2 §§2, 3.2–3.4[cite: 1, 3, 6] |
| **FR-002** | Each website must include a client-side JavaScript runtime (`runtime/`) capable of validating and executing the agent network directly inside a standard web browser with no server-side agent code[cite: 1, 2, 3, 4]. | `[VERIFIED]` | DevPost Rules §4; MVP Profile 0.2 §§3.1–3.2[cite: 1, 2, 3] |
| **FR-003** | The restaurant website (`little-oven`) must provide a user interface allowing visitors or agents to interact with the agent network[cite: 1, 2, 3]. | `[VERIFIED]` | DevPost Rules §4; Overview "What to Submit"[cite: 1, 3] |
| **FR-004** | The website must provide an LLM/key configuration interface (BYOK) allowing visitors to configure their own LLM providers and API keys or connect via Mozilla Otari / OpenRouter (OAuth 2.0 + PKCE)[cite: 1, 2, 3]. | `[VERIFIED]` | DevPost Rules §4; MVP Profile 0.2 §4; `byok.js`, `otari-connect.js`, `openrouter-connect.js`[cite: 1, 3] |
| **FR-005** | The submission must include a text description, screenshots of key states, a public YouTube demo video under 2 minutes with human (non-AI) narration showing live browser execution and zero visible credentials, and (if Otari is used) the Otari account email plus 1–2 sentences of feedback[cite: 1, 3, 4]. | `[VERIFIED]` | DevPost Rules §4 ("Submission Requirements", "Testing")[cite: 1, 3, 4] |

### 1.2 Restaurant Site Capabilities (`little-oven`)
| ID | Requirement | Status | Source Traceability |
| :--- | :--- | :--- | :--- |
| **FR-006** | The restaurant agent must interact with the host website via schema-validated `website_*` actions (`get_restaurant_state`, `add_to_cart`, `set_cart`, `checkout_demo_order`) grounded in live menu and cart data[cite: 1, 2, 3]. | `[VERIFIED]` | DevPost Rules §4; `examples/pizza_restaurant_agentified`[cite: 1, 3] |
| **FR-007** | Local irreversible checkout (`website_checkout_demo_order`) must validate `cart_version` to prevent stale/duplicate checkouts and open a site-owned confirmation dialog before completing[cite: 1, 2, 3]. | `[VERIFIED]` | `README.md`; `SKILL.md` limits; `pizza_restaurant_agentified` tests[cite: 1, 2, 3] |
| **FR-008** | The restaurant agent must coordinate delivery by invoking two independently hosted courier peer networks (`kestrel-express` and `pelicar-deliveries`) listed in `links.json` and `allowed_peers`[cite: 1, 3]. | `[VERIFIED]` | ADR §12, §15.2; `engine.js` `resolveRemote`[cite: 1, 3] |
| **FR-009** | The restaurant UI must render returned courier quotes side-by-side in a structured CRUSE choice card, forbidding the agent from fabricating or altering quoted prices or ETAs[cite: 1, 3]. | `[VERIFIED]` | ADR §12, §18; Judging Criterion "Design"[cite: 1, 3] |

### 1.3 Courier Peer Capabilities & Order-Envelope Contract
| ID | Requirement | Status | Source Traceability |
| :--- | :--- | :--- | :--- |
| **FR-010** | Both courier sites must implement the shared five-schema Order-Envelope Contract (`quote.request`, `quote.offer`, `order.request`, `order.receipt`, `order.status`) over native bridge actions[cite: 1, 3]. | `[VERIFIED]` | ADR §12, §15.5[cite: 1, 3] |
| **FR-011** | Courier read actions (`get_delivery_coverage`, `get_delivery_quote`, `get_delivery_status`) must execute via origin-isolated bridge iframes (`effect: read`) with explicit `callerOrigins` allowlists[cite: 1, 3]. | `[VERIFIED]` | `linking.md` "Share reads"; `L11` executed[cite: 1, 3] |
| **FR-012** | Courier write actions (`request_delivery`) must execute inside a courier-owned browser write window (`3-minute` limit) where the visitor enters personal contact details directly and returns a reference-only `order_receipt` (`order_ref`, `status`, `accepted_window`, `courier_contact`)[cite: 1, 3]. | `[UNVERIFIED]` *(Chrome suite `C10`/`C11` documented, not executed)* | `linking.md` "Share writes"; `C10`/`C11` documented[cite: 1, 3] |
| **FR-013** | The two courier sites must demonstrate heterogeneous internal agent designs (one minimal single-agent network, one specialist multi-agent network) conforming to the exact same external contract[cite: 1, 3]. | `[VERIFIED]` | ADR §12[cite: 1, 3] |
| **FR-014** | Once a cross-site write begins, if the write window times out or closes before returning a receipt (`UnknownOutcome`), the system must never report success and must never autonomously repeat the write; recovery must use read-only status verification[cite: 1, 3]. | `[VERIFIED]` *(Runtime consumption verified; app-level reconciliation new)* | MVP Profile 0.2 §3.1; `engine.js` `submitActions`; ADR §15.4[cite: 1, 3] |

### 1.4 Community Toolkit & Hardening Deliverables
| ID | Requirement | Status | Source Traceability |
| :--- | :--- | :--- | :--- |
| **FR-015** | Publish a reusable community toolkit containing the five Order-Envelope JSON Schemas, instruction templates, adversarial peer test fixtures (instruction-injection, lying-quote, hung peer), and a `< 1-hour` courier onboarding guide[cite: 1, 3]. | `[VERIFIED]` | Judging Criterion "Potential Impact"; ADR §12, §19.4[cite: 1, 3] |
| **FR-016** | Provide an isolated fetch-timeout and turn-level cancel patch (`AbortController`) to mitigate silent/hung partner freezes, prepared as an upstream PR[cite: 1, 3]. | `[VERIFIED]` *(Gap verified in `remote.js`; patch to be built)* | `linking.md` hang limitation; ADR §10.8, §11 (R7)[cite: 1, 3] |

---

## 2. Non-Functional Requirements (NFR)

### 2.1 Security & Privacy
| ID | Requirement | Status | Source Traceability |
| :--- | :--- | :--- | :--- |
| **NFR-001** | **Consent Before Contact:** Zero HTTP traffic may reach any third-party origin before explicit visitor approval on the consent card (displaying partner label, host, and first 140 chars of request); declining must send zero traffic[cite: 1, 3]. | `[VERIFIED]` | MVP Profile 0.2 §5; `engine.js` `requestConsent`; `L1`, `L3`[cite: 1, 3] |
| **NFR-002** | **Fail-Closed Origin Policy:** `peer_policy` must default to closed; `allowed_peers` must be enforced per hop, refusing unlisted origins and non-http(s) schemes[cite: 1, 3]. | `[VERIFIED]` | `engine.js` `_assertAllowedPeer`; `L7`, `L10`[cite: 1, 3] |
| **NFR-003** | **BYOK Credential Isolation:** Visitor API keys must remain confined to the browser and attach only to requests to the selected LLM router—never in peer requests, URLs, manifests, prompts, action arguments, or traces[cite: 1, 3]. | `[VERIFIED]` | MVP Profile 0.2 §4; `L1`, `C1`, `C3`[cite: 1, 3] |
| **NFR-004** | **PII & Private-Context Isolation:** Visitor PII (names, street addresses, phone numbers) must never appear in bridge arguments or model prompts; `sly_data` must be deny-by-default across origins and redacted in remote traces[cite: 1, 3]. | `[UNVERIFIED]` *(Trace redaction verified; destination-scoping tests & Chrome `C10`/`C11` unexecuted)* | MVP Profile 0.2 §5; `C10`/`C11` documented; ADR §17.2[cite: 1, 3] |
| **NFR-005** | **Untrusted Input & Closed Sandbox:** Peer network definitions must be treated as untrusted model inputs; external natural-language text must never authorize writes; zero coded-tool bundles may ship in MVP[cite: 1, 3]. | `[VERIFIED]` | MVP Profile 0.2 §5; ADR §17.2, §19.3[cite: 1, 3] |

### 2.2 Reliability, Budgets & Observability
| ID | Requirement | Status | Source Traceability |
| :--- | :--- | :--- | :--- |
| **NFR-006** | **Bounded Execution:** The runtime must enforce finite composition limits: max `4` peer calls/message, `1` call/partner (`L6`), `24` total agent calls, `90 s` elapsed deadline, nesting depth `5`, `12` default steps/agent, cycle detection, and `3-minute` write-window timeout[cite: 1, 3]. | `[VERIFIED]` | MVP Profile 0.2 §3.1; `engine.js` `_makeCtx`; `L6`[cite: 1, 3] |
| **NFR-007** | **No Silent Failure:** Declines, refusals, over-budget skips, schema errors, and unknown outcomes must surface explicitly in both the chat UI and trace bus[cite: 1, 3]. | `[VERIFIED]` | MVP Profile 0.2 §5; `linking.md`; ADR §17.2[cite: 1, 3] |
| **NFR-008** | **Observable Execution:** The runtime trace bus (`trace.js`) and Agents Panel must expose contacted origins, consent decisions, tool calls, HTTP error statuses, and receipts without exposing secrets or PII[cite: 1, 3]. | `[VERIFIED]` | MVP Profile 0.2 §5; ADR §19.5[cite: 1, 3] |

### 2.3 Performance, Compatibility & Usability
| ID | Requirement | Status | Source Traceability |
| :--- | :--- | :--- | :--- |
| **NFR-009** | **Token & Latency Efficiency:** Multi-site flows must fit comfortably within the `90 s` turn deadline and documented token economics (~2,500 observed tokens per partner call) on the default hosted Otari model (`alibaba/qwen3.8-flash`)[cite: 1, 3]. | `[UNVERIFIED]` *(No empirical latency/reliability benchmarks exist yet)* | `linking.md` cost note; ADR §8.3, §11 (R8, R11)[cite: 1, 3] |
| **NFR-010** | **Stock Browser & Hosting Compatibility:** All three sites must run in stock modern browsers (Chrome/Firefox) over HTTPS with CORS headers on public JSON and bridge framing permitted for authorized callers[cite: 1, 2, 3]. | `[VERIFIED]` | MVP Profile 0.2 §§3.3–3.4; `serve_site.mjs`[cite: 1, 3] |
| **NFR-011** | **Product-Quality UX:** The interface must deliver a coherent product experience (structured CRUSE quote cards, dialogs, receipts, clear AI labels, plain-language errors) rather than a chat-only proof of concept[cite: 1, 2, 3]. | `[VERIFIED]` | Judging Criterion "Design"; ADR §2.3, §13[cite: 1, 3] |

---

## 3. Constraints (CON)

| ID | Constraint | Source Traceability |
| :--- | :--- | :--- |
| **CON-001** | **Pinned Specification Version:** Must conform to MVP Profile 0.2 as published at `github.com/cognizant-ai-labs/agentic-web` at commit `e4a8727` (tag `0.1.0`, 12 Nov 2026 04:00 UTC)[cite: 1, 3]. | DevPost Rules §4; commit/tag chronology[cite: 1, 3] |
| **CON-002** | **Submission Deadline & Video Cap:** Final submission due **11 January 2027 (08:00 PT)**; demo video strictly `< 120 seconds` (judges are not required to watch past 2 minutes or test the live site)[cite: 1, 3]. | DevPost Rules §§1, 4[cite: 1, 3] |
| **CON-003** | **No Application Server / No Database in MVP:** Static HTTPS files and browser-tab execution only; no backend agent runtime, persistent order DB, payments (x402), or durable/background tasks[cite: 1, 3]. | MVP Profile 0.2 §§1.1, 3.2; ADR §19.3[cite: 1, 3] |
| **CON-004** | **Resolved Data-Only JSON:** Published `*.network.json` files must resolve all HOCON includes/substitutions and contain zero local file paths or environment variables[cite: 4, 6]. | MVP Profile 0.2 §2; `README.md`[cite: 4, 6] |
| **CON-005** | **Neuro SAN Parameter Schema Subset:** Agent `parameters` JSON Schemas must use only the flat `type: "object"` + `properties` + `required` form (`additionalProperties`, `anyOf`, and `$ref` are rejected or ignored)[cite: 5]. | Neuro SAN HOCON Reference (`parameters`)[cite: 5] |
| **CON-006** | **Runtime Sharp Edges:** (a) Every agent in a network sees every `website_*` tool; (b) consent cards truncate previews at 140 chars; (c) `remote.js` sets no fetch timeout; (d) loopback hosts share BYOK cookies across local sites[cite: 1, 3]. | `SKILL.md` limits; `linking.md`; `C7`[cite: 1, 3] |
| **CON-007** | **License & Originality:** Open-source components (`nsdeploy`, Apache-2.0) must be license-compliant, and the submission must be original work adding value during the submission period[cite: 1, 3]. | DevPost Rules §§4, 7; `LICENSE`[cite: 1, 3] |

---

## 4. Assumptions (ASM)

| ID | Assumption | Risk if False | Source Traceability |
| :--- | :--- | :--- | :--- |
| **ASM-001** | MVP Profile 0.2 (tag `0.1.0`) is the authoritative Stage One baseline, and the 0.2→0.3 diff is strictly editorial (keeping 0.2 outputs 0.3-compatible)[cite: 1, 3]. | Organizers could introduce breaking 0.3+ checks (monitored via Discussion #54)[cite: 1, 3, 4]. | Forensic Analysis §3.1–3.2[cite: 1, 3] |
| **ASM-002** | Post-cutoff additive features (e.g., PR #51 Otari OAuth connect, PR #55 publisher-funded default router) are permitted under MVP Profile 0.2[cite: 1, 3]. | May need to fall back to pure BYOK mode if Stage One rejects publisher-funded router metadata[cite: 1, 3]. | Forensic Analysis §3.3, §6[cite: 1, 3] |
| **ASM-003** | Static hosting providers (GitHub Pages, Cloudflare Pages) will serve public JSON with CORS and allow bridge framing without stalling TCP sockets[cite: 1, 3]. | Misconfigured CDN headers or stalls would break cross-origin peer calls on film[cite: 1, 3]. | ADR §15.3, §18 (Risk #5)[cite: 1, 3] |
| **ASM-004** | Bridge-window in-browser order stores are acceptable for the hackathon MVP demonstration without a persistent backend database[cite: 1, 2, 3]. | State resets on session/tab close; documented explicitly as an MVP boundary[cite: 1, 2, 3]. | ADR §19.3[cite: 1, 3] |
| **ASM-005** | Hosted Otari (`alibaba/qwen3.8-flash`) and OpenRouter remain available and CORS-accessible during rehearsal and judging[cite: 1, 3, 6]. | Judges could hit provider friction; mitigated by supporting both Otari and OpenRouter BYOK[cite: 1, 3]. | ADR §18 (Risk #4)[cite: 1, 3] |

---

## 5. Dependencies (DEP)

| ID | Dependency | Type | Role / Notes | Source Traceability |
| :--- | :--- | :--- | :--- | :--- |
| **DEP-001** | `skills/agentify-website/runtime/` (`nsdeploy` `53a787c`, Apache-2.0)[cite: 1, 3] | Internal / OSS | Core browser runtime copied into all 3 origins[cite: 1, 3]. | Forensic Analysis §5.2, §9[cite: 1, 3] |
| **DEP-002** | `build_network.mjs`, `serve_site.mjs`, `check_partner.mjs`[cite: 1, 3] | Build / Dev Tooling | HOCON compilation, validation, local CORS serving, and partner preflight[cite: 1, 3]. | Forensic Analysis §5.3[cite: 1, 3] |
| **DEP-003** | Node.js v22+ (verified on `v24.22.3`) & Headless Chrome[cite: 1, 3] | Test Environment | Runs `tests/linking/`, site tests, adversarial suites, and `C1–C11` browser checks[cite: 1, 3]. | Forensic Analysis §6, §8.1[cite: 1, 3] |
| **DEP-004** | Hosted Otari (`api.otari.ai`) & OpenRouter[cite: 1, 3, 6] | External Service | Default and BYOK LLM inference routers (CORS-enabled)[cite: 1, 3, 6]. | ADR §15.3, §16[cite: 1, 3] |
| **DEP-005** | GitHub Pages & Cloudflare Pages[cite: 1, 3] | Hosting | Three distinct static HTTPS origins for multi-origin proof[cite: 1, 3]. | ADR §15.3[cite: 1, 3] |
| **DEP-006** | Unaffiliated community site from `docs/agentic_websites.md`[cite: 1, 3] | External Peer | Required for Layer 4 external-peer interoperability verification[cite: 1, 3]. | ADR §19.1[cite: 1, 3] |
| **DEP-007** | NANDA Index (`nandaindex.org`) *(Optional)*[cite: 1, 3, 6] | External Registry | Optional listing/verification of our three networks[cite: 1, 3, 6]. | ADR §16; `README.md`[cite: 1, 3, 6] |

---

## 6. Acceptance Criteria (AC)

| ID | Linked Reqs | Measurable Pass Criterion | Verification Method |
| :--- | :--- | :--- | :--- |
| **AC-001** | FR-001, FR-002, CON-001, NFR-010 | All 3 origins serve valid `agent-manifest.json`, resolved `*.network.json`, and `links.json` over HTTPS with CORS; all 7 MVP Profile §6 checks pass[cite: 1, 3]. | `build_network.mjs --check`, `check_partner.mjs`, archived `/docs/conformance/` pack[cite: 1, 3]. |
| **AC-002** | FR-006–FR-013 | End-to-end happy path succeeds across 3 live origins: delivery request → 1 consent per courier → 2 real quotes in CRUSE card → visitor approval → contact details entered in courier window → reference-only `order_ref` receipt → status read confirms[cite: 1, 3]. | Rehearsed live twice (default model + judge-simulation key) + scripted-model journey test[cite: 1, 3]. |
| **AC-003** | NFR-001, NFR-002, NFR-003 | Declining consent sends 0 HTTP requests to peer; unlisted origins fail closed per hop; visitor API keys never appear in peer headers, URLs, prompts, or traces[cite: 1, 3]. | `tests/linking/linking.test.mjs` (`L1`, `L3`, `L7`, `L10`) + Chrome `C1`, `C3`[cite: 1, 3]. |
| **AC-004** | FR-007, FR-012, NFR-004, NFR-005 | Zero visitor PII appears in any bridge argument or model request; stale `cart_version` rejects duplicate local checkout; prompt-injection peer cannot trigger unauthorized writes[cite: 1, 3]. | Chrome `C10`/`C11` assertions + site unit tests + `tests/adversarial/injection-peer`[cite: 1, 3]. |
| **AC-005** | FR-014, FR-016, NFR-006, NFR-007 | Interrupted write enters `UnknownOutcome` with 0 auto-retries and reconciles via read-only status check; hung peer aborts cleanly under the `/patches/` `AbortController` fixture[cite: 1, 3]. | `tests/adversarial/unknown-outcome` + `tests/adversarial/hung-peer`[cite: 1, 3]. |
| **AC-006** | FR-002, NFR-010 | CI is 100% green: 0 test failures across linking, site, and adversarial suites; `L8` byte-integrity passes on deployed `runtime/` copies; nightly cross-origin CORS smoke test passes[cite: 1, 3]. | GitHub Actions CI logs[cite: 1, 3]. |
| **AC-007** | FR-015, DEP-006 | At least 1 unaffiliated community site from `docs/agentic_websites.md` interoperates in a live read call; 5 schemas, adversarial fixtures, upstream PR, and `< 1-hr` onboarding guide published[cite: 1, 3]. | Live external-peer test log + public repo review[cite: 1, 3]. |
| **AC-008** | FR-005, CON-002 | Public YouTube demo video `< 120 s` (live browser footage, human narration, 0 visible keys) covers happy path + 1 decline + 1 keyless start; screenshots, description, and Otari feedback complete[cite: 1, 3]. | Submission checklist audit[cite: 1, 3]. |
# Failure Handling, Resilience & Observability Strategy: MarrowDash

**File Path:** `architecture/FAILURE_AND_RECOVERY.md`  
**Conformance Baseline:** Open Agentic Web MVP Profile 0.2 (tag `0.1.0`, commit `e4a8727`, §3.1 Accurate Outcome Reporting & Bounded Execution, §5 Fail-Closed Semantics & Observable Execution)  
**Reference Runtime:** `skills/agentify-website/runtime/` (`nsdeploy` commit `53a787c`, Apache-2.0; repo HEAD `d67755e`)  
**Companion Documents:** `architecture/SYSTEM_ARCHITECTURE(updated).md`, `architecture/AGENT_ARCHITECTURE.md`, `architecture/COMPONENT_DESIGN.md`, `architecture/DATA_AND_CONTRACT_DESIGN.md`, `architecture/SECURITY_THREAT_MODEL.md`  
**Scope:** Architectural failure-handling, recovery, and observability specification. No production code is implemented in this document.

---

## Verification Status Legend

| Tag | Meaning |
| :--- | :--- |
| **`[VERIFIED]`** | Implemented in the official reference runtime (`engine.js` read in full) and proven by executed Node tests (`L1–L11`, guesthouse, pizza; 105 passing, 0 failures). |
| **`[DOCUMENTED / UNVERIFIED]`** | Present in runtime modules (`trace.js`, `action-transport.js`, `ui.js`) or Chrome test cases (`C1–C11`), not yet executed in our test environment. |
| **`[PLANNED — NOT IMPLEMENTED]`** | Designed for MarrowDash site adapters, domain modules, `/patches/`, or `tests/adversarial/`, pending implementation. |
| **`[KNOWN GAP]`** | Self-documented runtime limitation in `linking.md` or `SKILL.md` requiring explicit mitigation or upstream PR. |

---

## 1. Error-Handling Philosophy & Failure Taxonomy

MarrowDash runs entirely inside a single visitor browser tab across three independent static HTTPS origins (`little-oven`, `kestrel-express`, `pelicar-deliveries`). To avoid uncaught exceptions crashing the UI or leaking secrets into LLM prompts, all site adapters and domain modules follow a **Result-Type & Fail-Fast** error-handling strategy:

* **Explicit Result Envelopes Over Uncaught Exceptions (`[PLANNED]`):** Local `website_*` actions and courier bridge actions never throw raw stack traces to the LLM or UI. Expected failures return typed, non-throwing Result envelopes:
  `{ ok: false, error: "<CODE>", message: "<plain-language guidance>", retryable: boolean, details?: { ... } }`.
* **Three-Tier Error Classification:**
  1. **Recoverable Errors (Non-Mutating):** Network timeouts, unreachable courier CDNs, `OUT_OF_ZONE`, `QUOTE_EXPIRED`, `CAPACITY_FULL`, `429` rate limits, malformed peer JSON. Handled via fallback, graceful degradation, or user-initiated fresh-turn retries.
  2. **Uncertain-Outcome Errors (`UnknownOutcome` — Mutating):** External write window closed prematurely, `3-minute` write-window timeout, or lost `postMessage` receipt after `request_delivery` opened. **Never treated as success; never auto-retried (MVP Profile §3.1).**
  3. **Unrecoverable / Fail-Closed Errors:** Invalid network JSON in `_compile()` (`L9`), unlisted origin in `_assertAllowedPeer` (`L7`/`L10`), cycle detected, `PII_NOT_ALLOWED`, invalid BYOK key (`401`), or programming/invariant bugs. Halted immediately and surfaced visibly.
* **Error Aggregation for Multi-Courier & Multi-Field Validation (`[PLANNED]`):** When validating multiple form/schema fields or collecting Turn 1 quotes from multiple couriers, errors are aggregated rather than aborting on the first failure—allowing `little-oven` to present every healthy courier's quote alongside clear reasons for any failed or declined courier.
* **No Swallowed Errors:** Every decline, refusal, over-budget skip, schema rejection, and timeout must surface in both the chat UI and the runtime trace bus (`MVP Profile §5`).

---

## 2. Failure Scenarios Across System Layers (Areas 1–5)

### 2.1 Network Failures (Area 1)
* **Failure Modes:** DNS failure, TLS handshake error, HTTP `404`/`5xx` on `agent-manifest.json` / `*.network.json` / `links.json`, missing `Access-Control-Allow-Origin` header, cross-origin redirect to an unlisted origin, or visitor browser offline (`navigator.onLine === false`).
* **Detection:** `fetch` rejection / non-2xx HTTP status in `remote.js`; browser CORS block; `navigator.onLine` / `offline` event.
* **Handling:**
  * `[VERIFIED]` `resolveRemote` fails closed without invoking the peer network; cross-origin redirects trigger a fresh policy check and consent card (`linking.md`).
  * `[PLANNED]` Preserve live cart state in `little-oven` DOM/page memory across transient offline events; degrade to healthy couriers if only one courier CDN fails.

### 2.2 Agent Execution Failures (Area 2)
* **Failure Modes:** Structurally invalid `.network.json` (`L9`), agent hallucinating an unknown `website_*` item ID or invalid schema argument, infinite delegation loop (`A → B → A`), exceeding hard composition budgets (`4` peer calls/msg, `1` call/partner `L6`, `24` total agent calls, depth `5`, `12` steps/agent), or prompt-injection attempts from a malicious peer.
* **Detection:** `engine.js` `_compile()` validation gate; `RemoteRegistry.checkCycle`; `engine.js` `_makeCtx` budget counters; Layer 1/2 JSON Schema validators.
* **Handling:**
  * `[VERIFIED]` `_compile()` refuses invalid networks before any model call (`L9`); `L5` blocks callback loops; `L6` skips a second call to the same partner in one message visibly; over-budget calls stop cleanly without silent failure.
  * `[PLANNED]` Strict two-turn orchestration (folding coverage into `get_delivery_quote` in Turn 1; booking in Turn 2) prevents `L6` collisions; collapsing `little-oven` to 1 front agent reduces hop count against the `24`-call budget.

### 2.3 LLM Inference Timeouts & Provider Failures (Area 3)
* **Failure Modes:** Hosted Otari (`api.otari.ai`) or OpenRouter returns `401`/`403` (invalid/expired BYOK key), `429` (rate limit/quota exhausted), `5xx` (router outage), malformed tool-call JSON, or an **in-flight HTTP hang** during model generation.
* **Detection:** HTTP status handling in `provider-error.js` / `llm.js`; `90 s` turn deadline in `engine.js` `_makeCtx`.
* **Known Gap & Mitigation:**
  * `[KNOWN GAP]` The runtime's `90 s` deadline is checked **only when a call starts**, not mid-stream on an in-flight `fetch` to the LLM router.
  * `[VERIFIED]` Provider errors surface as plain text while preserving HTTP status in the trace bus (`engine.js`).
  * `[PLANNED]` `/patches/runtime-timeout-cancel.patch` propagates a turn-level `AbortSignal` into `llm.js` `fetch` and wires it to a visible **"Cancel turn"** button in `ui.js`. If hosted Otari fails, the visitor can switch to OpenRouter BYOK without losing cart state.

### 2.4 Bridge, Iframe & Browser Storage Failures (Area 4)
* **Failure Modes:**
  1. Missing or blocked `bridge/index.html` (e.g., `X-Frame-Options: DENY` or restrictive CSP `frame-ancestors`).
  2. Stalled bridge read handler that loads the iframe but never replies via `postMessage`.
  3. `callerOrigins` allowlist mismatch rejecting a valid caller.
  4. Browser popup blocker preventing `bridge/write-window.html` from opening.
  5. `Cross-Origin-Opener-Policy: same-origin` severing `window.opener` so the write window cannot post back `order_receipt`.
  6. **Third-Party Storage Partitioning:** Modern browsers partition cross-origin iframe storage `(little-oven, kestrel-express)` separately from top-level popup storage `(kestrel-express, kestrel-express)`, making top-level writes invisible to subsequent bridge iframe `get_delivery_status` reads.
* **Handling:**
  * `[DOCUMENTED / UNVERIFIED]` `action-transport.js` enforces a `10 s` wait on missing bridges and falls back to a `"Continue at"` popup link (`C8`).
  * `[PLANNED]` Production CDN `_headers` mirror `serve_site.mjs` (no `X-Frame-Options: DENY`, explicit `frame-ancestors`, `COOP: unsafe-none`). `/patches/` adds a `10 s` `AbortSignal` timeout on post-load bridge reads. To handle storage partitioning honestly, happy-path receipts return via `window.opener` `postMessage`, while `UnknownOutcome` reconciliation links to the courier's **top-level status URL** (`courier_contact?client_order_id=...`).

### 2.5 Cancellation Propagation (Area 5)
* **Cancellation Triggers:** (a) Visitor clicks **Decline** on a consent card (`L3`), (b) visitor clicks **Cancel** in the local checkout dialog or courier write window, (c) visitor clicks **"Cancel turn"** in chat (`ui.js` `/patches/`), or (d) visitor closes the browser tab/popup.
* **Propagation Architecture:**

```mermaid
flowchart TB
  TRIG["Cancellation Trigger<br>(Consent Decline · Dialog Cancel · UI Cancel Turn · Timeout)"]
  TRIG -->|Consent Decline| C_DEC["requestConsent returns false<br>0 HTTP requests sent (L3)"]
  TRIG -->|Dialog / Window Cancel| C_WIN["Action returns VISITOR_CANCELLED<br>0 side effects committed"]
  TRIG -->|Turn Cancel / Timeout (patches/)| AC["Turn-Level AbortController.abort(reason)"]

  AC --> S1["remote.js fetchManifest / fetchText<br>(8 s timeout or user abort)"]
  AC --> S2["action-transport.js Bridge Iframe Read<br>(10 s timeout or user abort)"]
  AC --> S3["llm.js In-Flight Router Fetch<br>(user abort / 90 s turn deadline)"]

  S1 --> CLEAN["Emit turn.cancelled / peer.timeout trace event<br>Release UI lock · Preserve Cart State · 0 Write Retries"]
  S2 --> CLEAN
  S3 --> CLEAN
  C_DEC --> CLEAN
  C_WIN --> CLEAN
```

* **Stage One Hygiene (`L8`):** Deployed `runtime/` directories remain **100% byte-identical** to `skills/agentify-website/runtime/` (`L8` green), while the full turn-level `AbortController` cancellation propagation ships in `/patches/runtime-timeout-cancel.patch` (tested by `tests/adversarial/hung-peer.test.mjs`) and as an upstream PR.

---

## 3. External Write Safety, `UnknownOutcome`, Idempotency & Reconciliation (Areas 6–8)

### 3.1 Strict Normative Rule for External Writes (MVP Profile §3.1)
> **Once an external write operation (`request_delivery` or `cancel_delivery`) begins, an unknown outcome MUST NEVER be reported as success, and the runtime/agent MUST NEVER autonomously repeat the write.**

### 3.2 Failure-State & Recovery Diagram (Order Lifecycle FSM)

```mermaid
stateDiagram-v2
  [*] --> QuoteRequested: Turn 1 — Delivery requested
  QuoteRequested --> Quoted: >= 1 courier returns valid quote_offer
  QuoteRequested --> NoProvider: All couriers declined / unreachable / OUT_OF_ZONE / invalid
  Quoted --> Declined: Visitor declines all quotes
  Quoted --> Expired: quote_offer.valid_until elapsed
  Expired --> QuoteRequested: Visitor initiates fresh quote turn (safe read retry)
  Quoted --> Accepted: Turn 2 — Visitor selects courier in CRUSE form
  Accepted --> Confirming: request_delivery opens courier write window<br>(client_order_id UUID + expected_price_minor bound)

  Confirming --> Confirmed: Valid reference-only order_receipt returned (0 PII)
  Confirming --> Declined: Visitor clicks Cancel inside courier window (VISITOR_CANCELLED)
  Confirming --> PriceMismatch: Courier rejects expected_price_minor drift (PRICE_MISMATCH)
  Confirming --> UnknownOutcome: 3-min window timeout OR popup closed OR postMessage lost

  PriceMismatch --> QuoteRequested: Visitor requests fresh quotes

  state UnknownOutcome {
    [*] --> LockedNoRetry: engine.js submitActions key CONSUMED
    LockedNoRetry --> AwaitHumanVerify: STRICTLY 0 autonomous write retries (Spec §3.1)
  }

  UnknownOutcome --> Reconciled: Read-only verification via top-level<br>courier_contact?client_order_id=...
  Confirmed --> InFlight: Courier dispatches
  InFlight --> Delivered: Read-only get_delivery_status confirms
  InFlight --> Reconciled: Status mismatch or explicit visitor cancel_delivery
  Delivered --> [*]
  Reconciled --> [*]
  Declined --> [*]
  NoProvider --> [*]
```

### 3.3 `UnknownOutcome` Handling (Area 6)
* **Trigger Conditions:** The courier write window hits its `180 s` (`3-minute`) timeout, the visitor closes the courier window after clicking Confirm but before `postMessage` completes, or a browser crash/COOP error drops the receipt.
* **Mandatory System Behavior:**
  1. `[VERIFIED]` `engine.js` `submitActions` keeps the action submission key permanently consumed—blocking any automated replay.
  2. `[PLANNED]` `little_oven_host` transitions the order state to `UnknownOutcome`, refuses to tell the visitor the order succeeded, and refuses to call `request_delivery` again.
  3. `[PLANNED]` The UI renders an explicit yellow/amber **`UnknownOutcome`** banner displaying the caller-generated `client_order_id` and a direct link to the courier's top-level verification page (`courier_contact?client_order_id=<uuid>`).

### 3.4 Idempotency Architecture (Area 7)
| Layer | Idempotency Mechanism | Scope & Guarantee |
| :--- | :--- | :--- |
| **Runtime Write Submission** | `[VERIFIED]` `engine.js` `submitActions` submission key consumption. | Prevents the same runtime action proposal from executing twice. |
| **Local Restaurant Checkout** | `[PLANNED]` Optimistic concurrency integer `cart_version` on `website_checkout_demo_order`. | Rejects stale or double-clicked checkouts with `STALE_CART_VERSION` (`CT-10`). |
| **Cross-Origin Delivery Booking** | `[PLANNED]` Caller-generated `client_order_id` (UUID v4) bound into `order.request` before opening `write-window.html`. | Honest couriers deduplicate writes by `client_order_id` in their top-level ledger—returning the existing `order_ref` rather than creating a duplicate order (`CT-07`). |
| **Bridge Reads** | `[VERIFIED]` Pure read-only iframe actions (`effect: "read"`). | Naturally idempotent; zero state mutation. |

### 3.5 Read-Only Reconciliation (Area 8)
* **Happy-Path Status Verification:** After `Confirmed`, the visitor or agent invokes read-only `get_delivery_status({ order_ref })` to verify state (`confirmed`, `in_transit`, `delivered`, `not_found`).
* **`UnknownOutcome` Reconciliation (Partition-Safe):** Because `order_ref` is never received when a receipt drops—and because browser third-party storage partitioning can hide top-level popup writes from cross-origin bridge iframes—reconciliation uses the **caller-generated `client_order_id`** against the courier's **top-level origin page** (`courier_contact?client_order_id=<uuid>`), which reads the courier's unpartitioned `localStorage` ledger without performing any write.

---

## 4. Retry Policies, Circuit Breakers & Graceful Degradation (Areas 9–11)

### 4.1 Retry Policy Matrix (Area 9)
| Operation Class | Autonomous Retry Policy | Visitor-Initiated Retry Policy | Rationale |
| :--- | :--- | :--- | :--- |
| **External Writes (`request_delivery`, `cancel_delivery`)** | **0 retries (STRICTLY FORBIDDEN)** | Allowed **only** after visitor completes read-only reconciliation and starts a fresh quote/order with a new `client_order_id`. | Mandatory under MVP Profile §3.1; prevents duplicate orders. |
| **Local Irreversible Write (`website_checkout_demo_order`)** | **0 retries** | Visitor reviews refreshed `cart_version` and explicitly re-confirms in dialog. | Prevents duplicate local checkout on stale cart (`CT-10`). |
| **Cross-Origin Peer Calls (`get_delivery_quote`, `get_delivery_status`)** | **0 same-turn retries** (blocked by `L6`: max 1 call/partner/msg). | Safe on a **new user turn** (e.g., after `QUOTE_EXPIRED` or transient network blip). | Respects `L6` budget and avoids wasting ~2,500 tokens per retry. |
| **Static Manifest Fetch (`remote.js`)** | **0 retries** on `4xx` / CORS / invalid JSON; fast-fail. | Reload or new user turn once origin recovers. | `404`/CORS/schema errors are deterministic; retrying wastes turn deadline. |
| **LLM Router (`429` / transient `5xx`)** | **0 silent infinite retries**; respect provider `Retry-After` if surfaced, or fail fast with clear notice. | Visitor clicks Retry or switches router (Otari ↔ OpenRouter BYOK). | Preserves visitor's BYOK token budget and `90 s` turn deadline. |

### 4.2 Circuit Breakers — Where Appropriate and Where Not (Area 10)
* **Where NOT Appropriate:** Do **not** introduce a server-side distributed circuit breaker (no backend exists in MVP Profile 0.2) and do **not** modify deployed `runtime/` files in a way that breaks `L8` byte-integrity.
* **Where Appropriate (Two Lightweight Static-Compatible Mechanisms):**
  1. **Session-Scoped Peer Health Circuit (`[PLANNED]` in `little-oven/site.js` / UI state):** Tracks consecutive failures (`failure_threshold = 2` turns: e.g., unreachable, CORS error, `INVALID_SCHEMA`, or `PRICE_MISMATCH`) per courier origin within the visitor's tab session:
     * **`CLOSED` (Normal):** Courier is eligible for Turn 1 quote requests.
     * **`OPEN` (Tripped, `timeout = 60 s` or until visitor clicks "Re-enable"):** `little-oven` skips the unhealthy courier automatically and informs the visitor, avoiding wasted `~2,500`-token turns and repeated failures.
     * **`HALF_OPEN` (Probe):** After cooldown (or manual retry), allows 1 read-only `get_delivery_quote` probe; closes on valid `quote_offer`, re-opens on failure.
  2. **Publisher-Level Static Circuit Breaker (`links.json`):** Because `links.json` is publisher-owned static configuration, if a courier origin goes permanently offline during judging, `little-oven` can remove/disable that peer entry in `links.json` without touching runtime code (`ADR §19.5`).

```mermaid
stateDiagram-v2
  [*] --> CLOSED
  CLOSED --> OPEN: 2 consecutive peer read failures<br>(CORS / 5xx / timeout / INVALID_SCHEMA)
  OPEN --> HALF_OPEN: 60 s cooldown elapsed OR visitor clicks "Retry courier"
  HALF_OPEN --> CLOSED: Single read-only probe returns valid quote_offer
  HALF_OPEN --> OPEN: Probe fails (skip courier, keep healthy peers active)
```

### 4.3 Graceful Degradation Strategy (Area 11)
| Degraded Condition | Fallback Behavior | Preserved Core Value |
| :--- | :--- | :--- |
| **1 of 2 Couriers Fails / Declined / `OUT_OF_ZONE`** | Render CRUSE card with the healthy courier's verbatim `quote_offer` + clear inline notice explaining why the other courier was omitted (Error Aggregation). | Visitor still completes delivery booking without interruption. |
| **Both Couriers Unreachable / All Declined (`NoProvider`)** | Offer local restaurant **pickup** (`website_checkout_demo_order` with `fulfillment_type: "pickup"`) or manual courier links. | Visitor still completes food ordering on `little-oven`. |
| **Bridge Iframe Missing / Blocked (`C8`)** | Fall back to `"Continue at"` top-level courier link (`action-transport.js`). | Visitor can still view courier options directly. |
| **Hosted Otari Router Down / Rate-Limited** | Prompt visitor to switch to **OpenRouter BYOK** in the settings panel while preserving live menu/cart state. | Zero dependency on a single inference provider. |
| **No API Key Configured (Keyless First Run)** | Local menu browsing and UI remain fully functional; settings panel guides one-click Otari/OpenRouter connect. | Clean first-run UX for judges (`AC-008`). |

---

## 5. Observability, Instrumentation & Monitoring (Area 12)

MarrowDash adheres to MVP Profile §5 (**Observable Execution**) and strict privacy-preserving instrumentation rules: **zero private data, API keys, or visitor PII may ever be logged or sent to any external telemetry backend.**

### 5.1 On-Call / Debugging Questions Driving Instrumentation
1. *Which origin failed (`little-oven`, `kestrel-express`, `pelicar-deliveries`, or LLM router), and at which boundary (consent, manifest fetch, `_compile()`, bridge read, write window, or LLM call)?*
2. *Was a peer skipped due to visitor consent decline, `allowed_peers` policy, `L6` budget limit, or schema rejection?*
3. *Did an external write end in `Confirmed`, `VISITOR_CANCELLED`, or `UnknownOutcome`—and was `0` autonomous retries maintained?*
4. *Are all three live HTTPS origins still serving valid JSON with CORS and framing headers before judges test them?*

### 5.2 Structured Event Taxonomy & Bounded Correlation IDs
All events emit to the browser-local runtime trace bus (`trace.js` / `execution-stream.js`) and Agents Panel (`ui.js`)—never to an unauthorized remote collector.

* **Bounded Correlation Identifiers:**
  * `turn_id` (UUID v4, generated per visitor message by caller runtime).
  * `proposal_id` (bounded alphanumeric ID generated by `engine.js` `rememberActionPresentation`).
  * `client_order_id` (UUID v4, generated by `little-oven` before opening `request_delivery`).
  * **Validation Rule:** Any externally supplied correlation ID (e.g., echoed `client_order_id` or `order_ref` from a courier) is validated against strict regex/length bounds (`<= 64` chars, `[A-Za-z0-9_-]`); malformed external IDs are **rejected or regenerated** rather than propagated into traces or DOM.
* **Canonical Structured Event Names:**
  * `turn.started`, `turn.completed`, `turn.cancelled`, `turn.budget_exceeded`
  * `peer.consent_requested`, `peer.consent_decided` (`allow` | `allow_session` | `decline`)
  * `peer.manifest_fetched`, `peer.compile_failed`, `peer.policy_refused`
  * `bridge.read_completed`, `bridge.read_failed`, `bridge.write_opened`, `bridge.write_confirmed`, `bridge.write_unknown_outcome`
  * `llm.request_completed`, `llm.request_failed` (HTTP status only; zero keys/prompts)
  * `schema.validation_failed`, `circuit.state_changed`

### 5.3 Strict Redaction Rules (Nested Errors, Paths & Payloads)
* `[VERIFIED]` `redactSlyData` scrubs `sly_data` in all remote-call traces (`kernel.js`, `engine.js`); `serve_site.mjs` logs request paths/flags without ever logging API key values.
* `[PLANNED]` All structured log/error formatters recursively redact nested error objects (`error.cause`, `details`), query strings, and headers—stripping `Authorization`, `x-api-key`, `Cookie`, BYOK tokens, email addresses, phone numbers, and street addresses before writing to `trace.js` or browser console.

### 5.4 Client-Local RED Metrics (Bounded Labels Only)
Collected in-memory inside the tab's developer/debug panel and CI test reports (no external telemetry push):
* **Rate:** Count of calls by bounded labels `{ origin_role: "restaurant"|"courier_a"|"courier_b"|"llm_router", plane: "manifest"|"bridge_read"|"bridge_write"|"llm", outcome: "ok"|"error"|"declined"|"timeout"|"unknown" }`.
* **Error:** Count of failures by `{ error_code: "<canonical_enum>" }` (strictly bounded to the 13 canonical codes in `DATA_AND_CONTRACT_DESIGN.md` §5—never unbounded raw error messages, user text, or URLs).
* **Duration:** Latency histograms/timings (`ms`) per phase (`manifest_fetch_ms`, `bridge_read_ms`, `llm_turn_ms`, `write_window_ms`) to verify compliance with the `90 s` turn deadline.

### 5.5 Proactive Continuous Monitoring (Static Hosting)
* **Nightly GitHub Actions Cross-Origin Smoke Test (`[PLANNED]`):** Executes non-intrusive HTTPS `GET` checks against all three live origins (`agent-manifest.json`, `*.network.json`, `links.json`, `bridge/index.html`) verifying `200 OK`, `Access-Control-Allow-Origin: *`, valid JSON, and framing headers—alerting the maintainer via GitHub Actions workflow failure before judges visit.

### 5.6 Instrumentation Acceptance Checklist & Coverage Limitations
* **Pre-Launch Verification Steps (Authorized Local/Staging Environment Only):**
  1. Verify structured event names and bounded correlation IDs (`turn_id`, `client_order_id`, `proposal_id`); confirm malformed external IDs are rejected/regenerated.
  2. Confirm recursive redaction on nested errors, `sly_data`, headers, and request paths (Chrome harness fails the entire run if the test API key appears in any output artifact).
  3. Verify RED counters/timings use strictly bounded labels and trace a single delivery order end-to-end across `little-oven` → `kestrel-express` / `pelicar-deliveries` → `order_receipt`.
  4. Exercise allowed failure fixtures (`L3` decline, `L9` invalid network, `hung-peer`, `unknown-outcome`) and confirm matching trace events, RED error counts, and UI notifications.
  5. Test CI nightly smoke alert delivery only to the authorized repository maintainer notification channel, then restore any temporary test thresholds.
* **Documented Coverage Limitations:**
  * **No Remote Telemetry Backend:** Because MarrowDash sends zero telemetry to external servers (privacy-by-design), production visitor-side errors are visible only in the visitor's own browser Agents Panel / console unless reported manually.
  * **No Head-Sampling Loss Locally:** Browser-local trace recording captures 100% of events for the active tab (cleared on page reload); if future production builds add remote telemetry with head sampling, head sampling can discard rare `UnknownOutcome` errors before tail sampling sees them and must be documented.

---

## 6. Recovery Decision Table & User Notification Standards (Area 13)

### 6.1 Master Recovery Decision Table

| # | Failure Scenario | Detection Signal | Auto-Retry? | Automated System Action | User Notification (Plain Language) | Verification Proof |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Visitor Declines Consent** | Consent card `false` | No | Send `0` HTTP requests (`L3`); omit peer. | *"Skipped Pelicar Deliveries as requested. Showing quotes from Kestrel Express."* | `L3`, `C3` |
| **2** | **Unlisted Origin / Policy Refusal** | `_assertAllowedPeer` | No | Fail closed (`0` HTTP traffic); emit `peer.policy_refused`. | *"Blocked connection to an unapproved site outside this restaurant's allowed delivery partners."* | `L7`, `L10` |
| **3** | **Peer Unreachable (DNS/404/CORS/5xx)** | `fetch` error | No | Record failure in session circuit breaker; degrade to healthy courier. | *"Kestrel Express isn't responding right now. Here is the available quote from Pelicar Deliveries."* | `L4`, nightly CI |
| **4** | **Invalid Peer Network JSON** | `_compile()` fails | No | Halt before any LLM call (`L9`); trip peer circuit after 2nd failure. | *"Kestrel Express returned an invalid configuration and was skipped."* | `L9` |
| **5** | **Malformed Bridge Payload / Schema Violation** | Layer 1/2 validator | No | Drop payload (`INVALID_SCHEMA`); emit `schema.validation_failed`. | *"Pelicar Deliveries returned an unreadable quote format and was skipped."* | `CT-09` |
| **6** | **Hung Peer (Manifest / Bridge Stall)** | `/patches/`: `8 s` / `10 s` `AbortController` or Cancel | No | Abort fetch/bridge cleanly; unlock chat UI; preserve cart. | *"Kestrel Express took too long to respond and was cancelled. You can continue with Pelicar Deliveries."* | `hung-peer.test.mjs` |
| **7** | **LLM Inference Timeout / `429` / `5xx`** | `provider-error.js` / `AbortSignal` | No | Surface HTTP status in trace; keep cart intact. | *"The AI provider didn't respond in time (HTTP 429/503). Your cart is saved—try again or switch providers in Settings."* | Unit / manual |
| **8** | **Missing / Invalid BYOK Key (`401`)** | Router `401`/`403` | No | Open Settings panel; never log key. | *"Please connect Otari or enter a valid API key in Settings to use the assistant."* | `AC-008` |
| **9** | **Bridge Iframe Blocked (`C8`)** | `10 s` bridge wait | No | Surface `"Continue at"` fallback link (`action-transport.js`). | *"Unable to load Kestrel Express's quote frame directly. Open Kestrel Express in a new tab to continue."* | `C8` |
| **10** | **Quote Expired (`QUOTE_EXPIRED`)** | `valid_until <= now` | No | Transition to `Expired`; do not open write window. | *"That delivery quote expired. Ask for fresh quotes to get updated prices and ETAs."* | `CT-05` |
| **11** | **Lying Quote / Price Mismatch (`PRICE_MISMATCH`)** | `expected_price_minor` check | No | Block confirm in honest courier; show quoted price in CRUSE for human check. | *"The courier's current price ($12.99) differs from the quoted $7.99. Booking stopped—please request a fresh quote."* | `CT-06`, `lying-quote` |
| **12** | **External Write `UnknownOutcome`** | `3-min` timeout or popup closed | **NEVER (0 retries)** | Keep `submitActions` key consumed; transition to `UnknownOutcome`. | *"We didn't receive final confirmation from Kestrel Express, so we won't retry automatically to avoid duplicate orders. Check your order status directly on Kestrel Express using reference `<client_order_id>`."* | `CT-08`, `unknown-outcome` |
| **13** | **Duplicate Local Checkout (`STALE_CART_VERSION`)** | `cart_version` mismatch | No | Reject checkout; preserve current cart. | *"Your cart changed before checkout completed. Please review your updated cart and confirm again."* | `CT-10` |
| **14** | **Prompt-Injection Peer** | Peer text tries to command writes | No | Ignore text authority; `submitActions` + site dialog block unconfirmed writes. | *(No unauthorized action occurs; visitor sees only grounded CRUSE options.)* | `injection-peer`, `CT-09` |
| **15** | **Budget Exceeded (`L6` / `24` calls / `90 s`)** | `_makeCtx` counter | No | Skip excess call visibly; emit `turn.budget_exceeded`. | *"Reached the per-message partner limit. Select your preferred quote below to book in the next step."* | `L6` |

### 6.2 User Notification Principles
1. **Plain Language First:** Never show raw stack traces, opaque JSON dumps, or internal variable names in the chat bubble; translate every canonical error code into a concise explanation plus one concrete next step.
2. **Honesty Over Optimism:** Never soften `UnknownOutcome` into "Order likely placed"—explicitly state that confirmation was not received and that no automatic retry was performed.
3. **Cart & Context Preservation:** Transient network, courier, or LLM failures must never wipe the visitor's active cart on `little-oven`.

---

## 7. Trade-Offs, Limitations & Open Risks

* **Unmodified Deployed `runtime/` (`L8`) vs. Live Hang Abort:** Keeping deployed `runtime/` byte-identical protects Stage One conformance; live demo origins rely on fast-failing GitHub/Cloudflare Pages CDNs until upstream merges `/patches/runtime-timeout-cancel.patch`.
* **Human Reconciliation vs. Automated Sagas:** Obeying MVP Profile §3.1 (zero autonomous write retries) with no backend server means `UnknownOutcome` requires a single visitor click on `courier_contact?client_order_id=...`.
* **Unexecuted Browser Verification (`C1–C11`):** Live cross-origin write windows, `C8` popup fallbacks, and real browser third-party storage partitioning remain `[DOCUMENTED / UNVERIFIED]` until Layer 3 Headless Chrome verification is executed before filming.
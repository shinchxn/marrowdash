# Failure Isolation, Timeouts, Idempotency & Recovery Architecture: MarrowDash

**File Path:** `architecture/FAILURE_AND_RECOVERY.md`  
**Conformance Baseline:** Open Agentic Web MVP Profile 0.2 (§3.1 Accurate Outcome Reporting & Bounded Execution, §5 Fail-Closed Semantics)  
**Reference Runtime:** `skills/agentify-website/runtime/` (`nsdeploy` commit `53a787c`, Apache-2.0)  
**Companion Documents:** `architecture/SYSTEM_ARCHITECTURE(updated).md`, `architecture/COMPONENT_DESIGN.md`, `architecture/AGENT_ARCHITECTURE.md`

---

## 1. Resilience Architecture Evaluation: Browser-Native vs. Microservices vs. Monolith

In traditional backend microservices, distributed resilience relies on API gateways, server-side circuit breakers, persistent message queues, and automated Saga orchestrators with compensating transactions. In MarrowDash's **Static Multi-Origin Federated** architecture, there is no backend server or background worker—and **MVP Profile 0.2 §3.1** establishes a strict normative rule:

> **Once a write begins, unknown outcomes must never be reported as success, and the runtime must never autonomously repeat a write.**

| Resilience Dimension | Single-Site Monolith | Static Multi-Origin Browser-Native (**Selected: MarrowDash**) | Server-Side Microservices (FastAPI + Queue + DB) |
| :--- | :--- | :--- | :--- |
| **Fault Isolation** | Single failure domain (page crash affects everything). | **Web Origin bulkheads + per-peer `try/catch` isolation:** one broken/declined courier degrades gracefully to healthy couriers. | Service-level bulkheads + container restarts (requires orchestration infra). |
| **Timeout / Hang Control** | Local JS only. | Hard runtime budgets (`90 s` call-start deadline, `180 s` write window) + fast-failing static CDNs + upstreamable `AbortController` PR (`/patches/`). | Server-side HTTP timeouts + circuit breakers (adds backend latency/hops). |
| **Write Uncertainty Recovery** | Local in-memory state only. | **Spec §3.1 Non-Retrying FSM + Top-Level Reconciliation** (`courier_contact?client_order_id=...`). | Automated Saga compensation or 2PC (violates §3.1 if auto-retrying uncertain external writes; requires durable backend DB). |
| **Operational Overhead** | None. | **Minimal:** deterministic Node adversarial suites + nightly CORS smoke checks. | High: dead-letter queues, distributed tracing backends, alert fatigue. |

**Justification:** Forcing backend circuit breakers, message queues, or Saga orchestrators would violate MVP Profile 0.2's no-server model and introduce unnecessary operational failure modes. Browser-native bulkheads combined with strict read/write retry separation and human-verified reconciliation satisfy Spec §3.1 cleanly.

---

## 2. Failure Isolation Architecture (Focus Area 7)

```mermaid
flowchart TB
  subgraph Caller["little-oven Browser Tab (Bulkhead Coordinator)"]
    HOST["little_oven_host"]
    BUDGET["Composition Budgets<br>4 peers/msg · 1/peer · 24 calls · 90 s · depth 5"]
    GATE["Fail-Closed Gate<br>_compile() + _assertAllowedPeer + Schema Validation"]
  end

  subgraph PeerA["Isolated Fault Domain A: kestrel-express (Cloudflare Pages)"]
    OK["Healthy CDN + Valid JSON + Bridge Read<br>--> Grounded quote_offer ($7.99, 25 min)"]
  end

  subgraph PeerB["Isolated Fault Domain B: pelicar-deliveries (Degraded / Malicious)"]
    F1["Consent Declined (0 HTTP traffic)"]
    F2["404 / CORS Block / Invalid Network JSON"]
    F3["Prompt-Injection Attempt"]
    F4["Hung / Stalled Response"]
  end

  HOST --> BUDGET --> GATE
  GATE -->|Isolated Async Call| PeerA
  GATE -->|Isolated Async Call| PeerB
  PeerA --> CRUSE["CRUSE Card Renders Healthy Quote(s) + Explicit Error/Refusal Notice for Failed Peer"]
  PeerB -.->|Contained Fault / Refusal| CRUSE
```

### Bulkhead & Containment Guarantees
1. **Origin-Level Browser Bulkheads:** Same-Origin Policy (SOP) prevents any courier page, bridge iframe, or write window from reading `little-oven`'s DOM, `localStorage`, or BYOK credentials (`L1`, `C1`).
2. **Tool-Space Isolation:** Peer networks executed locally inside `little-oven`'s tab receive **zero** access to `little-oven`'s local `website_*` actions.
3. **Closed Code-Execution Sandbox:** Zero coded-tool bundles ship in MVP, keeping `sandbox-worker.js` unexercised and eliminating arbitrary peer code execution by construction.
4. **Fail-Closed Validation Gate:** `_compile()` refuses any malformed peer manifest or network JSON before a single model call is made (`L9`); `_assertAllowedPeer` refuses unlisted origins per hop (`L7`, `L10`).
5. **Graceful Partial Degradation:** If Courier B is declined, offline, or returns malformed schema JSON, `little_oven_host` still presents Courier A's grounded quote in the CRUSE card alongside a clear notice explaining why Courier B was omitted.

---

## 3. Network Partitions, Timeouts & Hang Vectors (Focus Area 8)

### 3.1 Complete Inventory of Blocking & Hang Vectors

| Hang / Blocking Vector | Reference Runtime Behavior (`d67755e`) | Blast Radius if Unmitigated | Mitigation Strategy |
| :--- | :--- | :--- | :--- |
| **1. Partner Manifest / Network Fetch (`remote.js`)** | **No fetch timeout** (`fetchManifest` / `fetchText` await indefinitely). | Accepting-but-silent peer freezes chat turn until browser reload. | **Deployed sites:** Rely on fast-failing GitHub/Cloudflare CDNs + nightly CORS smoke checks (preserves `L8` byte parity). **Hardening PR (`/patches/`):** `8 s` `AbortController` per fetch. |
| **2. Bridge Iframe Read (`action-transport.js`)** | `C8` documents a `10 s` wait for missing bridge load; post-load stalled handlers need explicit abort propagation. | Stalled bridge handler blocks peer tool return. | **`/patches/`:** `10 s` `AbortSignal` timeout on bridge reads; surfaces explicit timeout error to agent and trace bus. |
| **3. In-Flight LLM Router Request (`llm.js`)** | `90 s` deadline in `engine.js` `_makeCtx` is checked **only at call start**, not mid-stream. | Stalled Otari/OpenRouter HTTP response hangs the active turn. | **`/patches/`:** Propagate turn-level `AbortSignal` to `llm.js` `fetch` + visible **"Cancel turn"** button in `ui.js`. |
| **4. Shared Write Window (`action-transport.js`)** | Hard **`180 s` (3-minute)** timeout enforced natively. | Visitor abandons or closes popup before returning receipt. | Transitions order cleanly to `UnknownOutcome` with `0` autonomous retries; guides visitor to `courier_contact?client_order_id=...`. |

### 3.2 Network & Storage Partition Behavior

```mermaid
flowchart LR
  subgraph P1["Partition 1: Caller <-> Courier CDN"]
    D1["DNS / TLS / CORS / 5xx"] --> R1["resolveRemote fails closed;<br>HTTP status logged to trace;<br>0 retry storms; degrade to healthy peer"]
  end

  subgraph P2["Partition 2: Caller <-> LLM Router"]
    D2["Otari 5xx / 429 / Stall"] --> R2["provider-error.js surfaces status;<br>cart state preserved in page;<br>visitor switches to OpenRouter BYOK"]
  end

  subgraph P3["Partition 3: Browser Third-Party Storage Partitioning"]
    D3["Top-Level Write Window Storage<br>(kestrel, kestrel) !=<br>Bridge Iframe Storage (little-oven, kestrel)"] --> R3["Happy path: receipt via postMessage;<br>UnknownOutcome: top-level link<br>courier_contact?client_order_id=..."]
  end
```

---

## 4. Retry, Idempotency & Spec §3.1 Reconciliation Policies (Focus Area 9)

### 4.1 Strict Read vs. Write Policy Matrix

| Operation Class | Actions | Idempotent? | Retry Policy | Idempotency & Deduplication Guard |
| :--- | :--- | :--- | :--- | :--- |
| **Local Reads** | `website_get_restaurant_state` | Yes | Safe to re-call anytime. | Pure read of live page state. |
| **Local Reversible Writes** | `website_add_to_cart`, `website_set_cart` | Controlled | Safe to re-adjust on visitor request. | Increments `cart_version` on every mutation. |
| **Local Irreversible Writes** | `website_checkout_demo_order` | Guarded | **0 autonomous retries.** | Requires exact `cart_version` match (rejects stale/duplicate calls with `STALE_CART_VERSION`) + site-owned focus-guarded review dialog. |
| **Cross-Origin Bridge Reads** | `get_delivery_quote`, `get_delivery_status` | Yes | **0 hidden retries in same turn** (`L6`: max 1 call/partner/msg). Safe to re-request on a fresh user turn (e.g., if `valid_until` expired). | Read-only iframe calls with `valid_until` quote TTL. |
| **Cross-Origin Bridge Writes** | `request_delivery`, `cancel_delivery` | **No (Side-Effecting)** | **STRICTLY 0 AUTONOMOUS RETRIES** (MVP Profile §3.1). | (1) `engine.js` `submitActions` consumes submission key on attempt; (2) Caller generates `client_order_id` UUID before opening window; (3) Courier deduplicates by `client_order_id` in its ledger. |

### 4.2 Order Lifecycle & Unknown-Outcome Reconciliation State Machine

```mermaid
stateDiagram-v2
  [*] --> QuoteRequested: Turn 1 — Request quotes
  QuoteRequested --> Quoted: Bridge reads return quote_offer[]
  QuoteRequested --> NoProvider: All couriers declined / unreachable / invalid
  Quoted --> Expired: quote_offer.valid_until elapsed
  Expired --> QuoteRequested: Visitor requests fresh quotes (new turn)
  Quoted --> Declined: Visitor rejects options
  Quoted --> Accepted: Turn 2 — Visitor selects courier in CRUSE
  Accepted --> Confirming: Courier write window opened (client_order_id bound)
  Confirming --> Confirmed: Reference-only order_receipt returned (order_ref)
  Confirming --> UnknownOutcome: 3-min timeout OR window closed before receipt
  UnknownOutcome --> Reconciled: Visitor opens top-level courier_contact?client_order_id=...<br>(Spec §3.1: STRICTLY 0 auto-retries)
  Confirmed --> InFlight: Courier dispatches
  InFlight --> Delivered: Status confirmed
  InFlight --> Reconciled: Status mismatch or explicit cancel_delivery write window
  Delivered --> [*]
  Reconciled --> [*]
  Declined --> [*]
  NoProvider --> [*]
```

---

## 5. Comprehensive Failure & Adversarial Recovery Playbook

| Scenario | Detection Signal | Autonomous System Response | Human Recovery / User Notification | Verification Test |
| :--- | :--- | :--- | :--- | :--- |
| **Visitor Declines Peer Consent** | Consent card returns `false`. | Abort immediately; send `0` HTTP requests; return refusal to `little_oven_host`. | Present quotes from remaining allowed courier(s) or inform visitor honestly. | `L3`, `C3` |
| **Unlisted Origin / Policy Violation** | `_assertAllowedPeer` returns false. | Fail closed; `0` HTTP traffic; log policy refusal in trace. | Inform visitor destination is outside `allowed_peers`. | `L7`, `L10` |
| **Malformed Manifest / Network JSON** | `_compile()` validation gate fails. | Refuse execution before any LLM call; return `"Error from tool"`. | Skip broken courier; render healthy courier's quote. | `L9` |
| **Schema Violation in Bridge Payload** | Action boundary validator rejects JSON. | Drop malformed payload before LLM consumes it; log error. | Inform visitor courier returned an invalid quote format. | Site & contract unit tests |
| **Prompt-Injection Peer** | Peer output tries to instruct `little_oven_host` to auto-checkout or leak data. | Treat peer text as untrusted data; `submitActions` blocks unbound writes; site dialog blocks unconfirmed checkout. | Zero unauthorized writes; visitor sees only grounded CRUSE options. | `tests/adversarial/injection-peer.test.mjs` |
| **Lying-Quote Peer (Bait-and-Switch)** | Courier write window displays higher price than `quote_offer`. | `order_request` binds `expected_price_minor` + `currency`; honest couriers assert match before enabling Confirm. | CRUSE summary shows quoted price so visitor spots discrepancy and clicks Cancel. | `tests/adversarial/lying-quote.test.mjs` |
| **Hung Peer (Silent Manifest / Bridge)** | `/patches/`: `8 s` fetch or `10 s` bridge `AbortController` fires (or visitor clicks Cancel). | Abort stalled request cleanly; log timeout to trace bus. | Display timeout notice; allow booking with remaining healthy courier. | `tests/adversarial/hung-peer.test.mjs` |
| **Unknown Write Outcome** | Write window closes or hits `3-min` timeout before `order_receipt`. | Keep submission key consumed; **never** auto-retry `request_delivery`. | Display `UnknownOutcome` notice + clickable `courier_contact?client_order_id=...` link for top-level verification. | `tests/adversarial/unknown-outcome.test.mjs` |
| **Budget Exceeded (`L6` / `24` calls / `90 s`)** | `engine.js` `_makeCtx` counter breach. | Skip excess call visibly (never silently); emit budget trace event. | Inform visitor clearly and prompt for a fresh turn if booking is desired. | `L6` |
| **Courier Origin Dies Mid-Judging** | Nightly GitHub Actions CORS smoke test fails. | Alert maintainer via CI failure. | Update publisher-owned `links.json` / status notice on `little-oven` without touching runtime code. | Nightly CI smoke job |

---

## 6. Trade-Offs & Unresolved Risks

### Accepted Trade-Offs
* **Human Reconciliation over Automated Saga Compensation:** Guarantees strict compliance with MVP Profile §3.1 (zero autonomous write retries) without needing a server-side Saga coordinator; requires the visitor to click `courier_contact?client_order_id=...` if a write window closes mid-confirmation.
* **Unmodified Deployed `runtime/` (`L8`) vs. Active Live Timeout Patch:** Protects Stage One pass/fail conformance against automated runtime hash checks; accepts that live origins depend on CDN fast-fail until upstream merges `/patches/runtime-timeout-cancel.patch`.

### Unresolved Risks
1. **Live Browser Third-Party Storage Partitioning (`OQ-005`):** Must be tested in real Chrome/Firefox via `C10`/`C11` to confirm whether cross-origin iframe `get_delivery_status` reads ever see top-level popup writes or must always defer to top-level `courier_contact?client_order_id=...`.
2. **Private-Context (`sly_data`) Destination Scoping (`OQ-006`):** `redactSlyData` is confirmed in traces, but destination-network-identity scoping lacks a dedicated automated negative test in the official repo; MarrowDash will add one in `tests/adversarial/`.
3. **Default Model Latency & Tool-Calling Reliability (`OQ-007`):** Unbenchmarked latency on hosted Otari (`alibaba/qwen3.8-flash`) could approach the `90 s` turn deadline during `pelicar-deliveries` specialist delegation; requires early rehearsal benchmarking and OpenRouter BYOK fallback readiness.
4. **Organizer Spec & Validator Clarifications (`OQ-001` / `OQ-003`):** Pending organizer replies on Discussion #54 regarding whether localized runtime bugfix patches are permitted in Stage One.
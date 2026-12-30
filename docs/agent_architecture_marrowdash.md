# Agentic AI Architecture: MarrowDash (Open Agentic Web Reference)

**File Path:** `architecture/AGENT_ARCHITECTURE.md`  
**Conformance Baseline:** Open Agentic Web MVP Profile 0.2 (tag `0.1.0`, commit `e4a8727`), maintained 0.3-compatible  
**Reference Runtime:** `skills/agentify-website/runtime/` (`nsdeploy` commit `53a787c`, Apache-2.0)  
**Companion Documents:** `architecture/SYSTEM_OVERVIEW.md`, `architecture/SYSTEM_ARCHITECTURE.md`, `architecture/ARCHITECTURE_DECISIONS.md`, `architecture/COMPONENT_DESIGN.md`

---

## 1. Agentic Design Principles

MarrowDash implements a **browser-executed, federated multi-agent architecture** governed by five non-negotiable rules derived from Open Agentic Web MVP Profile 0.2 and verified repository behavior:

1. **Declarative, Data-Only Networks:** Every agent network is authored in Neuro SAN HOCON and compiled into fully resolved, static `.network.json` files with zero local file paths, environment variables, or executable peer code.
2. **Fetch-and-Run-Locally Composition:** There is no remote agent execution in MVP Profile 0.2. When a caller invokes a peer agent network, the caller's browser runtime obtains visitor consent, downloads the peer's static manifest and network JSON over CORS GET, and executes the peer's front agent locally inside the visitor's tab using the visitor's active LLM router and step limits.
3. **Runtime-Owned Authority, Never LLM Authority:** Natural-language output from any agent—local or external—can never authorize a cross-origin contact or an irreversible state change. Only runtime-owned consent cards, CRUSE selection events, and origin-owned confirmation windows bind and authorize side effects.
4. **Strict Separation of Reasoning and PII:** Visitor API keys never leave the browser except to the selected LLM router. Visitor PII (names, street addresses, emails, phone numbers) never enters bridge arguments, peer prompts, or model requests; visitors type personal details directly inside the chosen courier's own write window.
5. **Bounded, Observable, Loud Failure:** Every execution loop is capped by hard runtime budgets (`4/1/24/90 s/depth 5/12 steps`). Declines, timeouts, schema errors, over-budget skips, and unknown write outcomes surface explicitly in the UI and trace bus—never failing silently and never auto-retrying unknown writes (Spec §3.1).

---

## 2. Multi-Origin Agent Topology & Responsibilities

MarrowDash spans **three independent static HTTPS origins** with deliberately heterogeneous internal agent architectures to prove that interoperability depends solely on the shared Order-Envelope contract, not homogeneous network design.

```mermaid
flowchart TB
  subgraph O1["Origin 1: little-oven (GitHub Pages — Caller)"]
    A1["Front Agent: little_oven_host<br>(Single ReAct Agent)"]
    T1["Local website_* tools<br>(state, cart, checkout)"]
    CR["CRUSE Renderer<br>(render_cruse)"]
    A1 --> T1
    A1 --> CR
  end

  subgraph O2["Origin 2: kestrel-express (Cloudflare Pages — Courier A)"]
    A2["Front Agent: kestrel_dispatch<br>(Single ReAct Agent)"]
    B2["Bridge Actions<br>(quote read, status read, write window)"]
    A2 --> B2
  end

  subgraph O3["Origin 3: pelicar-deliveries (GitHub Pages Org 2 — Courier B)"]
    A3["Front Agent: pelicar_dispatch<br>(Supervisor)"]
    A3a["Specialist: coverage_specialist"]
    A3b["Specialist: pricing_specialist"]
    B3["Bridge Actions<br>(quote read, status read, write window)"]
    A3 --> A3a
    A3 --> A3b
    A3 --> B3
  end

  A1 -. "Consent-gated Peer URL<br>(fetch-and-run-locally)" .-> A2
  A1 -. "Consent-gated Peer URL<br>(fetch-and-run-locally)" .-> A3
```

### 2.1 Agent Responsibility Matrix

| Origin | Agent Name | Role & Pattern | Core Responsibilities | Allowed Downstream Tools | Topology Justification |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`little-oven`** | `little_oven_host` | **Front Man** (Single ReAct Agent) | Ground menu/allergen Q&A in live page state; manage cart edits; coordinate delivery quotes across both couriers using compact `< 120`-char requests; render grounded CRUSE quote-comparison cards; initiate `request_delivery` on visitor selection; display receipts and reconciliation links. | `website_get_restaurant_state`, `website_add_to_cart`, `website_set_cart`, `website_checkout_demo_order`, `render_cruse`, `https://kestrel-express.pages.dev/kestrel_delivery`, `https://pelicar-deliveries.github.io/pelicar_delivery` | `SKILL.md` confirms every agent in a network sees all `website_*` tools; keeping `little-oven` as 1 focused front agent avoids wasted LLM hops and latency while staying well under the `24`-call budget. |
| **`kestrel-express`** | `kestrel_dispatch` | **Front Man** (Minimal Single-Agent Peer) | Validate zone coverage and compute flat-rate + per-item delivery quotes via bridge read; expose `request_delivery` write window; answer `get_delivery_status` queries. | `bridge:get_delivery_quote`, `bridge:request_delivery`, `bridge:get_delivery_status`, `bridge:cancel_delivery` | Deterministic zone/pricing lookups require no sub-agent handoffs, minimizing token spend (~2,500 tokens/peer call). |
| **`pelicar-deliveries`** | `pelicar_dispatch` | **Front Man** (Supervisor) | Receive caller delivery inquiries, delegate zone eligibility and surge/distance pricing to specialists, assemble valid `quote_offer` responses, and expose identical bridge write/status actions. | `coverage_specialist`, `pricing_specialist`, `bridge:get_delivery_quote`, `bridge:request_delivery`, `bridge:get_delivery_status`, `bridge:cancel_delivery` | Demonstrates that an independent multi-agent supervisor-specialist network interoperates seamlessly under the exact same external contract as a 1-agent courier. *(Cap at 2 agents if default model latency requires.)* |
| **`pelicar-deliveries`** | `coverage_specialist` | **Internal Specialist** | Evaluate dropoff zone serviceability and handling constraints (`no-hot-soup`, max distance) from structured request text. | None (pure reasoning / data-grounded) | Private internal implementation detail; invisible to external callers. |
| **`pelicar-deliveries`** | `pricing_specialist` | **Internal Specialist** | Calculate dynamic minor-unit quote pricing and ETA windows using Pelicar's independent tariff rules. | None (pure reasoning / data-grounded) | Isolates tariff logic from dispatch orchestration. |

---

## 3. Orchestration & Execution Lifecycle

All execution runs inside the copied `nsdeploy` browser runtime (`engine.js` + `runner.js`) within a single visitor tab.

### 3.1 Turn Execution Lifecycle (8 Stages)

```mermaid
stateDiagram-v2
  [*] --> LoadValidate: 1. Boot & _compile()
  LoadValidate --> GroundedInput: 2. Visitor message + live site state
  GroundedInput --> ReActStep: 3. LLM Turn (visitor router/key)
  ReActStep --> LocalTool: Local website_* tool call
  ReActStep --> PeerGate: External peer URL tool call
  ReActStep --> CruseRender: render_cruse structured card
  ReActStep --> FinalAnswer: Text response to visitor
  LocalTool --> ReActStep: Schema-validated result
  PeerGate --> ConsentCheck: 4. _assertAllowedPeer + Consent Card
  ConsentCheck --> ReActStep: Declined (0 HTTP traffic, refusal returned)
  ConsentCheck --> FetchCompile: Allowed (CORS GET + _compile peer)
  FetchCompile --> LocalPeerRun: 5. Run peer network locally (caller router)
  LocalPeerRun --> BridgeRead: 6. Bridge iframe read (quote/status)
  BridgeRead --> LocalPeerRun: Grounded JSON result
  LocalPeerRun --> ReActStep: Structured peer summary returned
  CruseRender --> VisitorSelect: 7. Visitor submits CRUSE selection (Turn 2)
  VisitorSelect --> WriteWindow: 8. Courier write window (3-min limit)
  WriteWindow --> Confirmed: Reference-only order_receipt
  WriteWindow --> UnknownOutcome: Timeout / closed window
  Confirmed --> FinalAnswer
  UnknownOutcome --> ReActStep: Honest status + courier_contact link (NO retry)
  FinalAnswer --> [*]
```

### 3.2 Two-Turn Budget-Safe Orchestration Pattern
Because `engine.js` enforces **`maxCallsPerPeer = 1` per visitor message (`L6`)**, MarrowDash strictly separates discovery/quoting from booking across two visitor turns:
* **Turn 1 — Quote Discovery:** Visitor asks for delivery quotes. `little_oven_host` invokes `kestrel_delivery` once and `pelicar_delivery` once (coverage validation is folded into `get_delivery_quote`). Both return grounded `quote_offer` objects, which `little_oven_host` renders side-by-side in a CRUSE choice card.
* **Turn 2 — Approval & Booking:** Visitor selects one courier in the CRUSE form. That interaction starts Turn 2, allowing `little_oven_host` to invoke `request_delivery` on the chosen courier without triggering an `L6` duplicate-peer skip.

### 3.3 Hard Runtime Budgets (`engine.js` `_makeCtx`)

| Budget Control | Hard Limit | Enforcement Mechanism | Behavior on Breach |
| :--- | :--- | :--- | :--- |
| **Max remote peer calls / message** | `4` | `engine.js` composition context | Excess peer calls skipped visibly after consent card; never silent. |
| **Max calls per unique peer / message** | `1` (`L6`) | `engine.js` per-peer counter | Second call to same peer in one turn is skipped with explicit notice. |
| **Max total agent calls / turn** | `24` | `engine.js` call counter | Terminates turn cleanly with visible budget error. |
| **Max steps per agent** | `12` (default) | `runner.js` loop counter (inherited by peers) | Halts reasoning loop; prevents runaway tool-calling. |
| **Max nesting depth & cycles** | Depth `5`; cycle check | `RemoteRegistry.checkCycle` | Fails closed on circular peer references. |
| **Elapsed turn deadline** | `90 s` | Checked at call start in `_makeCtx` | Refuses new invocations once deadline passes. |
| **Shared write-window timeout** | `180 s` (3 minutes) | `action-transport.js` write window | Closes/aborts wait; transitions to `UnknownOutcome` (no retry). |

---

## 4. Agent-to-Agent Communication & Interaction Flows

### 4.1 Inter-Agent Communication Channels

| Channel | Scope | Transport & Format | Context Visibility |
| :--- | :--- | :--- | :--- |
| **Intra-Network Delegation** | Supervisor → Specialist (e.g., `pelicar_dispatch` → `pricing_specialist`) | In-memory `runner.js` dispatch; plain-text `inquiry` / `request` string | Specialist receives **only** the delegated plain-text request—never the full visitor chat history. |
| **Cross-Origin Peer Invocation** | `little_oven_host` → Courier Front Man | Consent-gated CORS GET (`agent-manifest.json`, `*.network.json`, `links.json`) + local execution in caller tab | Peer receives **only** a compact `< 120`-char plain-text request (100% visible on the consent card) and zero caller `website_*` tools. |
| **Cross-Origin Bridge Reads** | Courier Front Man → Courier Origin | Origin-isolated iframe (`bridge/index.html`) via `postMessage` (`action-transport.js`, `callerOrigins` allowlist) | Strictly schema-validated JSON (`quote_request`, `{ order_ref }`); zero visitor PII. |
| **Cross-Origin Bridge Writes** | Visitor + Caller Runtime → Courier Origin | Courier-owned top-level browser window (`bridge/write-window.html`) | Receives `order_request` (`client_order_id`, `quote_ref`, `expected_price_minor`, `currency`, `dropoff_zone`, `items`). Visitor types PII directly in window; returns reference-only `order_receipt`. |

### 4.2 End-to-End Agent-to-Agent Sequence (Happy Path + Decline + Unknown Outcome)

```mermaid
sequenceDiagram
  autonumber
  actor VIS as Visitor
  participant LO as little_oven_host (Origin 1)
  participant RT as Browser Runtime (engine + consent)
  participant KA as kestrel_dispatch (Origin 2, local)
  participant PB as pelicar_dispatch + Specialists (Origin 3, local)
  participant BR as Courier Bridge (iframe / write window)
  participant RTR as LLM Router (visitor key only)

  VIS->>LO: "Order 2 Margheritas and get delivery quotes for Zone-B at 18:00"
  LO->>RT: Call website_add_to_cart (autonomous reversible write)
  RT-->>LO: Updated cart (cart_version: 2)

  par Courier A Quote (Turn 1)
    LO->>RT: Peer call -> kestrel_delivery ("Quote: 2x Margherita, Zone-B, 18:00, no PII")
    RT->>VIS: Consent Card (kestrel-express.pages.dev + full <120-char request)
    VIS->>RT: Allow
    RT->>KA: CORS GET manifest/network + instantiate locally
    KA->>BR: Bridge iframe read: get_delivery_quote
    BR-->>KA: quote_offer (KES-Q-1, USD 799, 25 min)
    KA->>RTR: Model turn (caller's key ONLY)
    KA-->>LO: Grounded quote_offer
  and Courier B Quote (Turn 1)
    LO->>RT: Peer call -> pelicar_delivery ("Quote: 2x Margherita, Zone-B, 18:00, no PII")
    RT->>VIS: Consent Card (pelicar-deliveries.github.io + full <120-char request)
    alt Visitor Declines Courier B
      VIS->>RT: Decline
      RT-->>LO: Refusal notice (0 HTTP traffic sent to Origin 3)
    else Visitor Allows Courier B
      VIS->>RT: Allow
      RT->>PB: CORS GET manifest/network + instantiate locally
      PB->>PB: Delegate to coverage_specialist & pricing_specialist
      PB->>BR: Bridge iframe read: get_delivery_quote
      BR-->>PB: quote_offer (PEL-Q-9, USD 650, 35 min)
      PB-->>LO: Grounded quote_offer
    end
  end

  LO->>VIS: render_cruse (Side-by-side quote comparison card — verbatim prices)
  VIS->>LO: Selects Kestrel Express in CRUSE card (Turn 2)
  LO->>RT: Invoke bridge write: request_delivery (client_order_id, quote_ref, expected_price_minor: 799)
  RT->>BR: Open courier-owned write window (3-min timeout)
  VIS->>BR: Verifies $7.99 price, types street address & phone, clicks Confirm

  alt Receipt Returned
    BR-->>RT: Reference-only order_receipt (order_ref: KES-8821, status: confirmed; 0 PII)
    RT-->>LO: Receipt bound to proposal ID ("not a new instruction")
    LO-->>VIS: Displays order_ref KES-8821 & status check option
  else Window Closed / 3-Min Timeout (Spec §3.1)
    BR--xRT: Timeout / Window Closed
    RT-->>LO: UnknownOutcome (submission key stays consumed; NEVER auto-retry)
    LO-->>VIS: Displays UnknownOutcome + link to courier_contact?client_order_id=...
  end
```

---

## 5. State Management & Memory Architecture

MarrowDash runs entirely in the browser with no central database. State and memory are strictly partitioned into five scoped layers to prevent context bloat, cross-origin leakage, and credential exposure:

| Memory / State Layer | Storage Location & Lifetime | What It Holds | Isolation & Privacy Rules |
| :--- | :--- | :--- | :--- |
| **1. Conversational Working Memory** | `runner.js` in-memory turn state (single tab; cleared on reload) | Visitor messages, agent responses, tool call results, CRUSE form submissions. | Never shared in full with specialist or peer agents; peers receive only a `< 120`-char request string. |
| **2. Grounded Website State** | `little-oven` page JS/DOM state (injected per turn by `site.js`) | Menu catalog, current cart items, subtotal, `cart_version` integer, active `client_order_id` / `order_ref`. | Injected selectively to prevent price/menu hallucination; `cart_version` prevents stale duplicate checkouts. |
| **3. Private Context (`sly_data`)** | Runtime private blackboard (`kernel.js` / `engine.js`) | Optional non-LLM structured metadata (e.g., per-URL MCP headers if used). | **Deny-by-default** across origins; bound to destination network identity; scrubbed by `redactSlyData` in all remote traces. Zero visitor PII allowed. |
| **4. Credentials & Router Profiles (BYOK)** | Origin-scoped browser storage (`byok.js` / `web-crypto.js`) | Visitor's OpenRouter/Otari OAuth2+PKCE token or BYOK API key and selected model. | Sent **exclusively** to the chosen LLM router (`api.otari.ai` or OpenRouter). Emptied for publisher-funded default routers. Never attached to peer requests, URLs, prompts, or traces. *(Local dev uses distinct loopback hostnames to avoid `C7` loopback cookie sharing.)* |
| **5. Courier Order Ledger** | Courier-origin top-level browser storage (`write-window.js`) | Confirmed `order_ref`, `client_order_id`, status, and visitor-typed contact details. | Confined strictly to the courier's own origin. Because modern browsers enforce **third-party storage partitioning** between top-level popups and cross-origin iframes, `UnknownOutcome` reconciliation directs the visitor to the courier's top-level `courier_contact?client_order_id=...` page rather than assuming iframe storage visibility. |

---

## 6. Tool Access, Permissions & Human-Approval Boundaries

### 6.1 Autonomous Actions vs. Actions Requiring Human Approval

MarrowDash draws an explicit, runtime-enforced boundary between what agents may do autonomously and what requires deliberate human authorization.

| Action / Capability | Owner | Classification | Approval Gate Required | Enforcement Mechanism |
| :--- | :--- | :--- | :--- | :--- |
| **Menu Q&A / Policy Reasoning** | `little_oven_host` | **Autonomous** | None | Grounded in `site.js` live state. |
| **`website_get_restaurant_state`** | `little-oven` (`read`) | **Autonomous** | None | Local read-only JS module call. |
| **`website_add_to_cart` / `website_set_cart`** | `little-oven` (`write`, reversible) | **Autonomous** | None | Local schema-validated DOM update; increments `cart_version`. |
| **Intra-network specialist calls** | `pelicar_dispatch` → specialists | **Autonomous** | None | Same-origin, private to peer network. |
| **`render_cruse` (displaying quotes)** | `little_oven_host` | **Autonomous** | None | Renders structured UI only; causes zero side effects. |
| **First contact with any peer origin** | Runtime (`resolveRemote`) | **Human Approval Required** | **Runtime Consent Card** (partner label, origin host, `< 120`-char request) | `engine.js` `requestConsent`; declining sends `0` HTTP requests (`L1`, `L3`). Remembered per-origin for session only if visitor selects "Always allow". |
| **Selecting a courier quote** | Visitor via CRUSE UI | **Human Approval Required** | **CRUSE Choice Form Submission** | External agent text can never auto-select or auto-book a courier. |
| **`website_checkout_demo_order`** | `little-oven` (`write`, **irreversible**) | **Human Approval Required** | **Site-Owned Review & Confirmation Dialog** (focus-guarded + `cart_version` check) | Mitigates the skill runtime's documented caller-page write-dialog deviation (`SKILL.md`). |
| **`request_delivery` / `cancel_delivery`** | Courier Bridge (`write`, **irreversible**) | **Human Approval Required** | **Courier-Owned Shared Write Window** (`3-min` timeout, explicit Confirm button) | `engine.js` `rememberActionPresentation` + `submitActions` binds proposal ID, origin, arguments, and receipt; visitor enters PII directly in courier window (`C10`, `C11`). |
| **MCP Discovery / MCP Tool Calls** *(optional stretch)* | Runtime (`resolveMcp`) | **Human Approval Required** | **Runtime Consent Card** | Gated upstream in `engine.js` before any network request. |

### 6.2 Origin & Tool Permission Matrix

* **Fail-Closed Peer Policy:** `little-oven/agent-manifest.json` sets `peer_policy: "closed"` and explicitly allowlists only `https://kestrel-express.pages.dev` and `https://pelicar-deliveries.github.io`. Any unlisted origin or non-`http(s)` scheme is rejected per hop by `_assertAllowedPeer` (`L7`, `L10`).
* **Exact Network-Name Matching:** `resolveRemote` refuses to execute if the fetched manifest does not match the exact requested network name.
* **Zero Cross-Origin Tool Leakage:** Peer networks running inside `little-oven`'s tab receive **none** of `little-oven`'s `website_*` tools.
* **Closed Code Sandbox:** Zero coded-tool bundles ship in MVP, keeping `sandbox-worker.js` unexercised and eliminating arbitrary peer code execution by construction.

---

## 7. Failure Handling, Adversarial Resilience & Recovery Matrix

| Failure / Attack Scenario | Detection Mechanism | Autonomous System Response | Human Recovery / Notification | Spec / Test Proof |
| :--- | :--- | :--- | :--- | :--- |
| **Visitor Declines Peer Consent** | Consent card returns `false`. | Immediately abort peer load; send `0` HTTP requests; return refusal message to `little_oven_host`. | Agent proceeds with remaining allowed courier(s) or informs visitor honestly. | `L3`, `C3` |
| **Unreachable / 404 / CORS-Blocked Peer** | `fetch` error or invalid manifest in `_compile()`. | Fail closed; log HTTP status to trace bus; do not crash turn. | Inform visitor which courier is unreachable; display quotes from remaining healthy courier. | `L4`, nightly CORS smoke test |
| **Hung Peer (Silent TCP/Bridge Stall)** | Live demo: CDN fast-fail. Hardened patch (`/patches/`): `AbortController` (`8 s` fetch / `10 s` bridge) + UI Cancel button. | Abort stalled request cleanly; surface timeout error to agent and trace bus. | Visitor sees clear timeout notice and can compare remaining courier or click Cancel turn. | `tests/adversarial/hung-peer.test.mjs` |
| **Malformed JSON / Schema Violation** | Runtime schema validator or action boundary check rejects payload. | Reject payload before LLM consumption; log validation error. | Surface honest "courier returned invalid quote format" message; skip invalid quote. | Unit + contract tests |
| **Prompt-Injection Peer** | Peer returns text attempting to instruct `little_oven_host` to auto-checkout or leak data. | Runtime treats peer output as untrusted data; `submitActions` refuses unbound writes; site dialog blocks unconfirmed checkout. | Visitor sees only grounded CRUSE options; zero unauthorized writes occur. | `tests/adversarial/injection-peer.test.mjs` |
| **Lying-Quote Peer (Bait-and-Switch)** | Courier displays higher price in write window than `quote_offer`. | `order_request` binds `expected_price_minor` + `currency`; honest couriers assert match before showing Confirm. | CRUSE summary displays quoted price alongside write window so visitor spots discrepancy and clicks Cancel. | `tests/adversarial/lying-quote.test.mjs` |
| **Unknown Write Outcome (`Confirming → UnknownOutcome`)** | `3-minute` write-window timeout or visitor closes popup before receipt returns. | `engine.js` `submitActions` keeps submission key consumed; **strictly 0 autonomous write retries** (Spec §3.1). | Agent reports "Outcome unknown—will not retry automatically" and provides top-level `courier_contact?client_order_id=...` link to verify order state. | `tests/adversarial/unknown-outcome.test.mjs` |
| **Stale Cart / Duplicate Local Checkout** | `cart_version` mismatch in `website_checkout_demo_order`. | Reject checkout call with `STALE_CART_VERSION` error. | Agent refreshes `website_get_restaurant_state` and asks visitor to review updated cart. | `sites/little-oven/tests/` |
| **Budget Exceeded (`L6` / `90 s` / `24` calls)** | `engine.js` `_makeCtx` counters. | Skip excess call visibly (never silently); emit budget trace event. | Agent informs visitor of limit and prompts for a new turn if booking is desired. | `L6` |

---

## 8. Observability & Verification Alignment

* **Observable Execution (Zero Secret Leakage):** `trace.js` and `ui.js` Agents Panel expose every contacted origin, consent decision, tool call (with `redactSlyData`), provider HTTP error code, token/step count, and bound receipt—never logging BYOK keys or visitor PII.
* **4-Layer Verification Coverage:**
  1. **Layer 1 (Stage One Conformance):** All 7 MVP Profile §6 checks + `build_network.mjs --check` + `check_partner.mjs` archived in `/docs/conformance/`.
  2. **Layer 2 (Node Linking & Adversarial Suites):** Borrowed `tests/linking/linking.test.mjs` (`L1–L11`), site action tests, and `tests/adversarial/` (injection, lying-quote, hung-peer, unknown-outcome).
  3. **Layer 3 (Live Cross-Host Chrome):** Headless Chrome `C1–C11` across 3 distinct hostnames verifying iframe reads, write-window PII isolation, and zero key headers.
  4. **Layer 4 (External Community Peer):** Live read call with at least 1 unaffiliated site from `docs/agentic_websites.md`.
# Performance, Resource & Cost Analysis: MarrowDash (Open Agentic Web Reference)

**File Path:** `architecture/PERFORMANCE_AND_COST.md`  
**Conformance Baseline:** Open Agentic Web MVP Profile 0.2 (tag `0.1.0`, commit `e4a8727`), maintained 0.3-compatible  
**Reference Runtime:** `skills/agentify-website/runtime/` (`nsdeploy` commit `53a787c`, Apache-2.0; repo HEAD `d67755e`)  
**Companion Documents:** `architecture/SYSTEM_ARCHITECTURE(updated).md`, `architecture/AGENT_ARCHITECTURE.md`, `architecture/FAILURE_AND_RECOVERY.md`, `architecture/TESTING_AND_VALIDATION.md`  
**Scope:** Engineering analysis of agent invocations, latency, tokens, browser footprint, concurrency, budgets, bottlenecks, provider costs, scalability, and measurement methodology.

---

## Data Classification Legend (Strict Evidence Discipline)

Because the official `cognizant-ai-labs/agentic-web` repository contains **no load, soak, or cost-accuracy benchmarks** (Forensic Analysis §8.3), every quantitative figure in this document is explicitly tagged:

| Tag | Meaning |
| :--- | :--- |
| **`[MEASURED — BASELINE]`** | Directly observed or inspected from the official repository at HEAD `d67755e` (file sizes, `engine.js` hard budgets, and `linking.md`'s single observed partner-call token measurement). |
| **`[DERIVED — ARCHITECTURE]`** | Deterministically calculated from MarrowDash's locked agent graphs and runtime execution semantics. |
| **`[ESTIMATE — UNMEASURED]`** | Engineering estimate pending empirical measurement against live origins and hosted Otari / OpenRouter. |
| **`[PROPOSED TARGET]`** | Proposed SLO or performance gate to verify during Phase 3/4 benchmarking before submission. |

> **Reliability Rule:** One successful live run never proves performance reliability. All latency, token, and success-rate targets require repeated multi-run percentile measurement (`N >= 10` trials per provider/model, reporting p50/p95/max and failure rate).

---

## 1. Agent Invocation Count & LLM Round-Trip Analysis

In a ReAct agent loop (`runner.js`), **one agent invocation does not equal one LLM call**: an agent that invokes a tool makes at least two LLM round-trips (Call 1: emit tool call; Call 2: synthesize result). Because MarrowDash uses **fetch-and-run-locally**, every peer agent invocation executes inside the visitor's tab against the caller's LLM router.

### 1.1 Per-Turn Invocation & LLM Call Breakdown (`[DERIVED — ARCHITECTURE]`)

| User Turn | Participating Agents | Agent Invocations | Remote Peer Calls | Bridge / Local Tool Calls | Estimated LLM Round-Trips |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Turn 1: Cart + 2-Courier Quote Comparison** | `little_oven_host` (1) → `kestrel_dispatch` (1) + `pelicar_dispatch` (1) → `coverage_specialist` (1) + `pricing_specialist` (1) | **5** *(4 if Pelicar capped at 2 agents)* | **2** (`kestrel`, `pelicar`) | 1 local cart + 2 bridge iframe reads (`get_delivery_quote`) + 1 `render_cruse` | **10–11** *(8–9 if Pelicar capped at 2 agents)* |
| **Turn 2: CRUSE Selection & Booking** | `little_oven_host` (1) → `request_delivery` write window (0 LLM calls inside popup) | **1** | **0–1** (bridge write) | 1 top-level courier write window (`3-min` human limit) | **2** (dispatch write + present `order_receipt`) |
| **Turn 3: Post-Order Status Check** *(Optional)* | `little_oven_host` (1) → chosen courier front agent (1) | **2** | **1** | 1 bridge iframe read (`get_delivery_status`) | **4** |
| **Total Full Journey (Turns 1–3)** | All 3 origins | **8** *(7 if Pelicar = 2 agents)* | **3–4** | 5–6 tool calls | **16–17** *(14–15 if Pelicar = 2 agents)* |

* **Impact of Doubt-Cycle Simplification (`D3` & `D5`):** Collapsing `little-oven` from 2 agents to 1 front agent (`little_oven_host`) removes 1 agent invocation and 2 LLM round-trips per delivery turn. Folding coverage validation into `get_delivery_quote` prevents a second peer call per courier (avoiding `L6` budget skips and saving ~2,500 tokens per courier).

---

## 2. Model Inference Latency

LLM inference is the dominant latency driver in MarrowDash—accounting for an estimated **> 85% of total non-human wall-clock time** (`[ESTIMATE — UNMEASURED]`).

* **Default Model Baseline:** Hosted Otari (`https://api.otari.ai/api/v1` / EU `https://eu.api.otari.ai/api/v1`) defaults to `alibaba/qwen3.8-flash` (`README.md` explicitly warns: *"Some models fail on every request, so start with `alibaba/qwen3.8-flash`"*).
* **No Measured Repo Benchmark:** Neither the official repository nor the research corpus contains measured TTFT (Time-to-First-Token) or end-to-end completion latencies for `alibaba/qwen3.8-flash` or OpenRouter models.
* **Latency Budget Projection (`[ESTIMATE — UNMEASURED]`):**
  * Assuming `1.5 s – 3.5 s` per tool-calling LLM round-trip on a flash-tier model:
    * **Turn 1 (10–11 LLM calls, sequential):** `~15 s – 38 s` of pure inference time (excluding visitor think-time on the two consent cards).
    * **Turn 1 (with `pelicar-deliveries` capped at 2 agents, 8–9 calls):** `~12 s – 31 s`.
    * **Turn 2 (2 LLM calls):** `~3 s – 7 s` (excluding human PII entry in the courier write window).
* **Critical Risk — `90 s` Turn Deadline:** Because the runtime's `90 s` deadline (`engine.js` `_makeCtx`) is an **elapsed wall-clock clock** starting when the turn begins, slow router latency (`> 5 s/call`) combined with 11 sequential LLM calls and human consent-card reading time can push Turn 1 dangerously close to `90 s`—and threatens the `< 120 s` demo video cap.
* **Proposed Latency Targets (`[PROPOSED TARGET]`):**
  * Single LLM tool-call round-trip: `p50 <= 2.5 s`, `p95 <= 5.0 s`.
  * Turn 1 compute latency (excluding human consent pause): `p50 <= 20 s`, `p95 <= 40 s` (leaving > 50% headroom under the `90 s` budget).
  * Turn 2 compute latency (excluding human write-window entry): `p50 <= 5 s`, `p95 <= 10 s`.

---

## 3. Token Consumption

### 3.1 Verified Evidence vs. Conflicting Corpus Claims
* **`[MEASURED — BASELINE]` (`linking.md`, `E17`):** One observed cross-origin partner call consumed **approximately `2,500` tokens** (including peer system instructions, tool schemas, bridge result, and synthesis). The runtime's consent card **underestimates** actual cost because it counts only the outgoing request text.
* **Corpus Reconciliation Note:** `Executive Summary.pdf` estimated `"200–300 tokens per multi-turn ordering"`. That estimate is **rejected** as contradicted by `linking.md`'s measured `~2,500` tokens for a single partner call.

### 3.2 Projected Token Budget Per Journey (`[ESTIMATE — UNMEASURED]`, Anchored to `~2,500` Tokens/Peer)

| Turn / Component | Estimated Input + Output Tokens | Basis |
| :--- | :---: | :--- |
| `little_oven_host` (Turn 1: menu grounding + cart + peer dispatch + CRUSE render) | `2,500 – 4,000` | `[ESTIMATE]` (live menu/cart state + 4 `website_*` schemas + CRUSE schema) |
| `kestrel-express` (Turn 1: 1-agent peer call + `get_delivery_quote`) | `~2,500` | `[MEASURED — BASELINE]` (`linking.md` 1-agent peer baseline) |
| `pelicar-deliveries` (Turn 1: 3-agent supervisor + 2 specialists + `get_delivery_quote`) | `4,000 – 5,500` *(~3,200 if 2 agents)* | `[ESTIMATE]` (baseline `2,500` + 2 internal specialist handoffs) |
| **Turn 1 Subtotal** | **`9,000 – 12,000`** | `[ESTIMATE]` |
| **Turn 2 (`request_delivery` + receipt display)** | `1,500 – 2,500` | `[ESTIMATE]` (no LLM calls inside courier write window) |
| **Turn 3 (`get_delivery_status` read)** | `2,500 – 3,500` | `[ESTIMATE]` (1 caller turn + 1 courier read) |
| **Full 3-Turn Order Journey Total** | **`13,000 – 18,000` tokens** | `[ESTIMATE]` |

* **Token Optimization Levers Built Into Architecture:**
  1. Compact `< 120`-char peer request summaries (`D7`).
  2. Single front agent on `little-oven` (`D3`) and coverage folded into `get_delivery_quote` (`D5`).
  3. Selective DOM grounding in `site.js` (inject only active menu/cart/order fields, never raw HTML).
  4. Capping `pelicar-deliveries` at 2 agents if benchmarking shows > 5,000 tokens per Pelicar call.
* **Proposed Token Ceiling (`[PROPOSED TARGET]`):** Full 2-courier quote-and-book journey (Turns 1–2) `<= 15,000` tokens total (`p95`).

---

## 4. Browser Resource Usage

All agent orchestration, JSON parsing, validation, and UI rendering execute inside a **single visitor browser tab** (desktop Chrome/Firefox target).

### 4.1 Measured Runtime Asset Footprint (`[MEASURED — BASELINE]`, Repo Table 5)

| Runtime Component (`skills/agentify-website/runtime/`) | Uncompressed Size | Notes |
| :--- | :---: | :--- |
| `ui.js` | `101.4 KB` | Largest module (~1/3 of runtime); chat, settings, cards, dialogs, agents panel. |
| `runner.js` + `engine.js` | `61.3 KB` (`31.5 + 29.8`) | Agent loop, orchestration, budgets, peer/MCP resolution. |
| `openrouter-connect.js` + `otari-connect.js` | `30.4 KB` (`15.5 + 14.9`) | OAuth 2.0 + PKCE flows. |
| `actions.js` + `action-transport.js` | `26.6 KB` (`12.0 + 14.6`) | Local actions, bridge iframes, write windows. |
| `cruse.js` + `cruse-render.js` | `22.4 KB` (`10.8 + 11.6`) | Generative UI forms/cards. |
| `llm.js` + `model.js` + `provider-error.js` | `16.8 KB` (`10.6 + 2.0 + 4.2`) | OpenAI-compatible client & error handling. |
| `hocon.js` + `kernel.js` + `byok.js` + `web-crypto.js` | `28.5 KB` | Parser, validation gate, `redactSlyData`, key storage. |
| `sandbox.js` + `sandbox-worker.js` + `mcp.js` + `remote.js` | `21.0 KB` | Sandbox unused in MVP (0 coded-tool bundles). |
| `trace.js`, `execution-stream.js`, `turn-control.js`, `turn-status.js` | `~15 – 25 KB` (`2.0–6.9 KB` each) | Trace bus & turn status. |
| **Total Runtime Bundle (30 files)** | **`~305 – 315 KB` uncompressed** | `~85 – 100 KB` gzipped/Brotli over HTTPS (`[ESTIMATE]`). |

* **Site-Specific Assets (`[ESTIMATE]` anchored to guesthouse `site-actions.js = 15 KB`):** Each origin adds `~20 – 40 KB` of HTML/JS/JSON (`agent-manifest.json`, `*.network.json`, `links.json`, domain/adapter modules).
* **CPU & Memory Profile (`[ESTIMATE — UNMEASURED]`):**
  * **Main-Thread Execution:** JS event loop runs single-threaded per tab (Web Worker sandbox is closed in MVP). Parsing `< 30 KB` network JSONs and validating schemas takes `< 5 ms` on desktop hardware.
  * **Iframe & Popup Overhead:** Each courier bridge read mounts one lightweight hidden iframe (`bridge/index.html`, zero runtime copy needed inside the read bridge); `request_delivery` opens one top-level popup (`write-window.html`).
  * **Memory Target (`[PROPOSED TARGET]`):** Total tab JS heap `< 100 MB` across a full 10-turn session; zero detached iframe leaks after bridge reads complete.

---

## 5. Peer Communication Latency

Cross-origin peer discovery (`resolveRemote`) fetches three static JSON files per courier (`agent-manifest.json`, `*.network.json`, `links.json`) over HTTPS CORS GET on the **first consented call** to that origin, then caches the compiled peer network for the remainder of the session (`engine.js`).

* **First-Contact Cold Fetch (`[ESTIMATE — UNMEASURED]`):**
  * DNS + TLS 1.3 handshake to GitHub Pages / Cloudflare Pages + 3 small JSON GETs (`< 30 KB` total): `~80 ms – 350 ms` per courier origin (varies by visitor geography and CDN edge cache hit).
  * Local `_compile()` validation: `< 5 ms`.
* **Subsequent Calls (Same Session):** `0 ms` manifest fetch (session-cached in `RemoteRegistry`).
* **Worst-Case Stall Risk (`[KNOWN GAP]`):** `remote.js` sets **no fetch timeout** on `fetchManifest`/`fetchText`. While GitHub Pages and Cloudflare Pages fast-fail cleanly on errors, a deliberately hung third-party peer hangs the tab indefinitely until reload (mitigated in `/patches/` with an `8 s` `AbortController` timeout).
* **Proposed Target (`[PROPOSED TARGET]`):** Cold peer manifest + network + links fetch `p95 <= 500 ms` across GitHub Pages and Cloudflare Pages.

---

## 6. Cross-Origin Bridge Latency

* **Shared Bridge Reads (`get_delivery_quote`, `get_delivery_status`):**
  * **Cold Iframe Mount (`[ESTIMATE — UNMEASURED]`):** Mounting `bridge/index.html` over HTTPS + `postMessage` handshake + pure-JS deterministic zone/tariff computation: `~100 ms – 400 ms`.
  * **Warm Iframe Read:** `< 20 ms` (`postMessage` round-trip + synchronous domain computation).
  * **Missing Bridge Timeout (`[DOCUMENTED — BASELINE]`):** `action-transport.js` waits **`10 s`** before falling back to `"Continue at"` popup link (`C8`).
* **Shared Bridge Writes (`request_delivery`):**
  * **Popup Open & Render (`[ESTIMATE]`):** `~150 ms – 500 ms`.
  * **Human Interaction Time (`[ESTIMATE]`):** `15 s – 45 s` for visitor to verify price, type address/phone, and click Confirm (bounded by the runtime's **`180 s` (`3-minute`)** write-window timeout `[MEASURED — BASELINE]`).
  * **Receipt `postMessage` Return:** `< 10 ms`.
* **Proposed Target (`[PROPOSED TARGET]`):** Cold bridge iframe read `p95 <= 600 ms`; warm bridge read `p95 <= 50 ms`.

---

## 7. Concurrent Execution Analysis

* **Browser-Side Concurrency:** Because all execution runs inside one browser tab's JavaScript event loop, network I/O (manifest CORS GETs, bridge iframe `postMessage`, LLM `fetch`) is asynchronous and non-blocking, keeping the chat UI and scroll responsive while awaiting responses.
* **Tool-Call Parallelism vs. Serialization:**
  * If the active LLM emits both courier tool calls (`kestrel_delivery` and `pelicar_delivery`) in a single assistant message, **consent cards serialize** through `engine.js`'s promise tail (`requestConsent` — `[MEASURED — BASELINE]`) so two modal cards never collide on screen.
  * Once consented (or on "Always allow"), independent courier manifest fetches and bridge reads can overlap asynchronously, though LLM calls to the same visitor API key may encounter provider rate limits (`429`) if fanned out aggressively.
* **Multi-User Concurrency:** Because each visitor executes completely inside their own browser tab with zero shared server state, **visitors never contend with each other** for compute or database locks. Concurrent visitor load hits only static CDN edge caches and external LLM routers.

---

## 8. Runtime Budgets (`[MEASURED — BASELINE]`)

Enforced directly inside `skills/agentify-website/runtime/engine.js` (`_makeCtx`), `remote.js`, and `action-transport.js`:

| Budget Parameter | Enforced Limit | MarrowDash Expected Usage (Turn 1 Peak) | Headroom / Risk Assessment |
| :--- | :---: | :---: | :--- |
| `maxRemoteCalls` (per message) | `4` | `2` (`kestrel`, `pelicar`) | **50% headroom** — Safe. |
| `maxCallsPerPeer` (per message, `L6`) | `1` | `1` per courier | **0% headroom** — Protected by folding coverage into `get_delivery_quote` (`D5`) and enforcing 2-turn UX. |
| `maxAgentCalls` (per turn) | `24` | `5` (or `4` if Pelicar = 2 agents) | **79% headroom** — Safe. |
| `maxSteps` (per agent, inherited) | `12` | `2 – 4` steps per agent | **67%+ headroom** — Safe. |
| Nesting Depth (`RemoteRegistry`) | `5` | `2` (`little-oven` → courier) | **60% headroom** — Safe. |
| Turn Deadline (`_makeCtx`) | `90 s` *(checked at call start)* | `~15 – 40 s` compute `[ESTIMATE]` + human consent time | **Primary Latency Risk** — Slow router + 3-agent Pelicar + slow consent click can approach `90 s`. |
| Shared Write-Window Timeout | `180 s` (3 min) | `~15 – 45 s` human entry `[ESTIMATE]` | **75% headroom** — Safe; timeout transitions cleanly to `UnknownOutcome`. |

---

## 9. Bottleneck Identification & Prioritized Mitigations

| Rank | Bottleneck | Impact | Root Cause | Concrete Mitigation |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Sequential LLM Round-Trips in Turn 1** | High (latency & `90 s` deadline risk) | `10–11` LLM calls across `little_oven_host`, `kestrel_dispatch`, and 3-agent `pelicar-deliveries` on unbenchmarked `alibaba/qwen3.8-flash`. | Collapse `little-oven` to 1 agent (`D3`), fold coverage into `get_delivery_quote` (`D5`), keep prompts concise, and **benchmark `pelicar-deliveries` early**—capping it at 2 agents if p95 Turn 1 compute exceeds `35 s`. |
| **2** | **Unbounded Fetch / In-Flight LLM Hang** | High (UI freeze until reload) | `remote.js` sets no fetch timeout; `90 s` deadline is checked only at call start (`E17`). | Deploy couriers on fast-failing CDNs (GitHub/Cloudflare Pages) while keeping `runtime/` byte-identical (`L8`), and ship `/patches/runtime-timeout-cancel.patch` (`8 s` fetch / `10 s` bridge / LLM abort + Cancel button) as an upstream PR. |
| **3** | **Token Overhead Per Peer Call (`~2,500`+)** | Medium (BYOK cost & slower TTFT) | Full peer network instructions + tool schemas re-sent on every peer step; consent card underestimates cost (`E17`). | Keep peer instructions minimal and structured; inject only active cart/menu delta in `site.js`; enforce `< 120`-char peer request text (`D7`). |
| **4** | **Consent Card Human Serialization** | Medium (UX & `< 120 s` demo pacing) | Two sequential consent cards in Turn 1 pause execution while the visitor reads and clicks Allow twice. | Pre-rehearse concise `< 120`-char consent text for the `< 2-min` video; support session-scoped "Always allow" for returning turns. |
| **5** | **Cold Runtime Bundle Download (`~315 KB`)** | Low | 30 unbundled ES modules fetched on initial page load (`ui.js` = `101.4 KB`). | Rely on HTTP/2 multiplexing + CDN Brotli/gzip compression + browser caching (do not bundle/modify `runtime/` so `L8` parity stays green). |

---

## 10. Model Provider & Operational Cost Analysis

### 10.1 Infrastructure & Hosting Costs (`[MEASURED / VERIFIED]`)
| Resource | Provider | MVP Cost | Notes |
| :--- | :--- | :---: | :--- |
| Static Origin 1 (`little-oven`) | GitHub Pages | **$0 / month** | Free public repo static hosting + HTTPS. |
| Static Origin 2 (`kestrel-express`) | Cloudflare Pages | **$0 / month** | Free tier unlimited bandwidth + custom `_headers`. |
| Static Origin 3 (`pelicar-deliveries`) | GitHub Pages (Org 2) | **$0 / month** | Free public repo static hosting + HTTPS. |
| CI & Nightly CORS Smoke Tests | GitHub Actions | **$0 / month** | Free minutes for public repositories. |
| Database / Backend Compute | None (excluded by MVP 0.2) | **$0 / month** | Zero server infrastructure. |
| **Total Publisher Fixed Cost** | — | **$0 / month** | — |

### 10.2 LLM Inference Costs (Visitor-Paid BYOK / Otari Model)
Under Open Agentic Web MVP Profile 0.2 §4, **the visitor supplies their own inference key (BYOK) or uses hosted Otari**, so the publisher incurs **$0** inference cost by default.

* **Estimated Cost Per Full 3-Turn Journey (`13,000 – 18,000` tokens `[ESTIMATE]`):**
  * **Hosted Otari (Hackathon Credits / Free Tier):** **`$0.00`** for visitors/judges using Otari hackathon credits on `alibaba/qwen3.8-flash` (`README.md`).
  * **Flash-Tier BYOK Model** *(illustrative `$0.15 / 1M` input, `$0.60 / 1M` output `[ESTIMATE]`)*: **`~$0.003 – $0.006` per full order journey** (assuming ~80% input / 20% output split).
  * **Frontier-Tier BYOK Model** *(illustrative `$3.00 / 1M` input, `$15.00 / 1M` output `[ESTIMATE]`)*: **`~$0.07 – $0.10` per full order journey**.
* **Optional Publisher-Funded Demo Router (`PR #55`, `OQ-009`):** If enabled on `little-oven` for keyless judge convenience, **must** use a flash-tier model behind a strict hard spending cap (e.g., `$5–$10/month`, covering ~1,000–2,000 full demo journeys at flash-tier rates) and rate-limited proxy per `bundle_and_hosting.md`.

---

## 11. Scalability Limitations

Because execution runs client-side in each visitor's browser, MarrowDash scales horizontally with zero backend bottlenecks for **concurrent visitors**, but hits clear architectural ceilings in four dimensions:

1. **Number of Peer Couriers Per Turn (Hard Cap = `4`):** `engine.js` enforces `maxRemoteCalls = 4`. Comparing more than 4 couriers in a single user message is impossible without relaxing runtime budgets or paginating across multiple turns.
2. **Agent Graph Depth & Complexity (Hard Cap = `24` calls / Depth `5` / `90 s`):** Deep multi-hop supply chains or large specialist hierarchies (> 3 agents per peer) quickly exhaust the `90 s` wall-clock deadline and inflate BYOK token spend.
3. **Browser-Scoped State & No Multi-User Durability:** Without a backend database, courier order ledgers live in each visitor's local browser storage (`localStorage`). Orders do not sync across devices, cannot be dispatched to real human drivers, and clear when browser data is wiped.
4. **LLM Provider Rate Limits & Static CDN Quotas:** Simultaneous bursts from a single shared BYOK key (or a publisher-funded demo proxy) will hit OpenRouter/Otari `429` RPM/TPM limits; GitHub Pages enforces a soft `100 GB/month` bandwidth guideline (sufficient for > 250,000 cold visits at ~350 KB/visit).

---

## 12. Performance Testing & Measurement Plan

To replace every `[ESTIMATE — UNMEASURED]` above with verified empirical data before filming and submission, execute the following **four-part measurement suite** (never relying on a single run):

### 12.1 Measurement Protocol (`tests/perf/benchmark.mjs` — `[PROPOSED]`)
1. **Repeatability:** Run **`N = 10` consecutive trials** per configuration (cold cache + warm cache) and report **p50, p95, max, mean, and error rate (%)**—never cherry-picking a single fast run.
2. **Two Provider Matrices:**
   * Matrix A: Hosted Otari (`alibaba/qwen3.8-flash`).
   * Matrix B: OpenRouter BYOK (1 flash-tier model + 1 mid-tier tool-calling model).
3. **Instrumented Phase Timers (via `trace.js` + Performance API):**
   * `t_manifest_fetch_ms` (per courier, cold vs. warm).
   * `t_bridge_read_ms` (cold iframe mount vs. warm read).
   * `t_llm_call_ms` (per round-trip, plus total Turn 1 and Turn 2 compute time excluding human pause).
   * `tokens_prompt`, `tokens_completion`, `tokens_total` (comparing actual provider usage headers/payloads against the consent card's request-only estimate).
   * `js_heap_mb` (Chrome `performance.memory` after 1, 5, and 10 turns to detect memory/iframe leaks).

### 12.2 Release Performance Gates (`[PROPOSED TARGET]`)

| Metric | Pass Gate (Required Before Demo Filming) | Fallback Action If Gate Fails |
| :--- | :--- | :--- |
| **Turn 1 Compute Latency (`p95`, excl. human click)** | `<= 40 s` (and max `< 60 s`, safe under `90 s` deadline) | Simplify `pelicar-deliveries` from 3 agents to 2 agents; trim prompt length. |
| **Turn 1 + Turn 2 Total Token Usage (`p95`)** | `<= 15,000` tokens | Compact menu grounding JSON in `site.js` and courier instruction templates. |
| **Cold Peer Fetch + Bridge Read (`p95`)** | `<= 1,000 ms` combined | Verify CDN caching headers (`Cache-Control`) and strip unused JSON metadata. |
| **Multi-Run Reliability (`N = 10` trials)** | `>= 90%` clean tool-calling completion (`0` silent failures) | Tune agent instructions / few-shot schema examples for `alibaba/qwen3.8-flash`. |
| **Browser Heap Stability (10 turns)** | `< 100 MB` JS heap; `0` leaked bridge iframes | Audit iframe teardown in `action-transport.js` / test harness. |
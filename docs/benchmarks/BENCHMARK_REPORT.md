# MarrowDash Empirical Benchmark Report

**Role 4 — Empirical Research & Benchmark Engineer** | Generated: 2026-11-26

---

## Methodology

| Property | Value |
| :--- | :--- |
| **Trials** | `N = 10` consecutive full-workflow runs (`menu/cart -> 2-courier quotes -> CRUSE selection -> write receipt -> status check`) |
| **Runners** | `node scripts/benchmark_runs.mjs --trials 10` (full workflow + `benchmark-results.json`) & `node tests/perf/benchmark.mjs --trials 10` |
| **Harness** | Keyless Local Deterministic Mock Router over real `Engine` graph compilation, HOCON parsing, `ExampleWeb` cross-origin routing, consent/policy checks, and real Kestrel/Pelicar domain stores |
| **Secret & PII Hygiene** | 0 live API keys logged; synthetic loopback test IDs only; `check_no_secrets.mjs` clean |

---

## Measured Results (`N = 10` Consecutive Runs)

### 1. End-to-End Workflow (`scripts/benchmark_runs.mjs`)

Source: `docs/benchmarks/benchmark-results.json`

| Metric | p50 | p95 | Max | Budget / Target | Status |
| :--- | ---: | ---: | ---: | :--- | :---: |
| End-to-end runtime compute (`end_to_end_ms`, excl. LLM net TTFB) | 16.81 ms | 82.63 ms | 82.63 ms | — | ✅ MEASURED |
| Kestrel bridge quote hop (`kestrel_hop_ms`) | 0.04 ms | 0.13 ms | 0.13 ms | ≤ 500 ms p95 | ✅ PASS |
| Pelicar bridge quote hop (`pelicar_hop_ms`) | 0.03 ms | 0.05 ms | 0.05 ms | ≤ 500 ms p95 | ✅ PASS |
| Model invocations per workflow | 9 | 9 | 9 | ≤ 24 invocations | ✅ PASS (37.5% of cap) |
| Peer networks contacted | 2 | 2 | 2 | ≤ 4 peers | ✅ PASS (50% of cap) |
| Tool-call reliability (`toolCallsSucceeded / toolCallsAttempted`) | 50 / 50 (100.0%) | — | — | ≥ 90% | ✅ PASS |
| Workflow completion rate | 10 / 10 (100.0%) | — | — | ≥ 90% | ✅ PASS |
| Node/Runtime JS heap (`heapUsed`) | 12.05 MB | 14.14 MB | 14.14 MB | < 100 MB | ✅ PASS |

### 2. Core Phase Breakdown (`tests/perf/benchmark.mjs`)

Source: `docs/conformance/performance-benchmark.md`

| Metric | p50 | p95 | Max | Target Gate | Status |
| :--- | ---: | ---: | ---: | :--- | :---: |
| Manifest + network fetch (`t_manifest_fetch_ms`) | 4.4 ms | 58.7 ms | 58.7 ms | ≤ 1,000 ms p95 | ✅ PASS |
| Dual courier quote store (`t_bridge_read_ms`) | 0.07 ms | 0.18 ms | 0.18 ms | ≤ 500 ms p95 | ✅ PASS |
| Turn 1 compute excl. human (`t_turn1_compute_ms`) | 16.04 ms | 54.03 ms | 54.03 ms | ≤ 40,000 ms p95 | ✅ PASS |
| Turn 2 compute excl. human (`t_turn2_compute_ms`) | 0.42 ms | 1.21 ms | 1.21 ms | ≤ 10,000 ms p95 | ✅ PASS |
| Node/Runtime JS heap (`heapUsed`) | 11.67 MB | 13.61 MB | 13.61 MB | < 100 MB | ✅ PASS |

---

## Token Consumption: Measured Estimates vs. Live API Accounting

| Dimension | Measured in Mock Harness | Estimation / Pending Live Variance |
| :--- | ---: | :--- |
| Cumulative journey prompt tokens (`Math.ceil(chars / 4)` across all 9 calls) | 14,517 (avg ~1,613/call) | Real Qwen/OpenRouter BPE tokenizer typically ±10–15% vs `chars/4` |
| Baseline comparison (`~2,500` tokens single-turn baseline) | ~1,613 prompt + ~58 completion/call (~1,671/call) | Within per-call baseline; cumulative 3-origin journey across 9 calls sums to ~15,037 |
| Scripted completion tokens across 9 calls | 520 total (`benchmark_runs.mjs`) | Varies based on live LLM verbosity & Markdown/CRUSE JSON length |
| Live Otari (`alibaba/qwen3.8-flash`) TTFB & `usage` | **NOT MEASURED (Pending live API key)** | Expected ~300–1,200 ms TTFB per hop over public HTTPS |
| OpenRouter `:free` tier TTFB & rate-limit resilience | **NOT MEASURED (Pending live API key)** | Higher tail latency / HTTP 429 risk when calling 3 origins concurrently |

---

## Headless Chrome Conformance Pack (`docs/conformance/`)

- `docs/conformance/mvp-profile-0.2-checks.md`: **7 / 7 Checks PASS** (`check_partner.mjs` + CORS + Otari config + key isolation + `sly_data` redaction + L6 budget).
- `docs/conformance/chrome-matrix-report.md`: **PASS** across `E2E-02` (Keyless First-Run, 0 console errors), `L3 / PC-02` (0-traffic Decline), `C1–C3 / C7 / C9` (Bridge iframes loaded, 0 Auth headers or BYOK cookies to peers), `C10 / C11` (0 PII in model requests/receipts), `SP-01 / SP-02` (`?client_order_id=...` top-level reconciliation + Clear Demo Orders), `C8` (Missing-Bridge fallback).
- `docs/conformance/check-partner-outputs.txt`: Partner discovery logs archived for Kestrel Express & Pelicar Deliveries.

---

## Pending Live Production Benchmarks (Post-Deploy)

Once deployed to 3 public HTTPS origins with live Otari / OpenRouter keys:

```bash
LITTLE_OVEN_URL=https://<little-oven-host> \
KESTREL_URL=https://<kestrel-host> \
PELICAR_URL=https://<pelicar-host> \
  node scripts/run_conformance_checks.mjs
```

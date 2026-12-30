# MarrowDash Performance & Resource Benchmark (`T-015`)

- **Trials:** `N = 10` consecutive multi-origin runs (Turn 1 2-courier fan-out + Turn 2 dispatch)
- **Harness Mode:** Keyless Local Deterministic Mock Router (measures real `Engine` graph compilation, HOCON parsing, consent/policy checks, courier quote validation, and JS heap overhead; live Otari/OpenRouter inference TTFB requires API credentials)
- **Generated:** 2026-11-26T06:16:30.902Z

| Metric | p50 | p95 | Max | Target Gate | Status |
| :--- | ---: | ---: | ---: | :--- | :---: |
| Manifest + Network Fetch (`t_manifest_fetch_ms`) | 4.4 ms | 58.7 ms | 58.7 ms | `<= 1,000 ms` p95 | **PASS** |
| Dual Courier Quote Store (`t_bridge_read_ms`) | 0.07 ms | 0.18 ms | 0.18 ms | `<= 500 ms` p95 | **PASS** |
| Turn 1 Compute excl. Human (`t_turn1_compute_ms`) | 16.04 ms | 54.03 ms | 54.03 ms | `<= 40,000 ms` p95 | **PASS** |
| Turn 2 Compute excl. Human (`t_turn2_compute_ms`) | 0.42 ms | 1.21 ms | 1.21 ms | `<= 10,000 ms` p95 | **PASS** |
| Journey Token Budget (Turns 1–2 derived/scripted) | 6360 | 6360 | 6360 | `<= 15,000` p95 | **PASS** |
| Node/Runtime JS Heap (`heapUsed`) | 11.67 MB | 13.61 MB | 13.61 MB | `< 100 MB` | **PASS** |
| Clean Completion Rate | 100.0% (10/10) | — | — | `>= 90%` | **PASS** |

> Live hosted Otari (`alibaba/qwen3.8-flash`) and OpenRouter flash-tier `N = 10` latency runs remain pending live credentials and HTTPS site deployment.

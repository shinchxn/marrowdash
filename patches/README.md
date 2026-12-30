# Runtime Timeout & Turn-Cancel Hardening Patch (`ADR-003`)

This directory isolates MarrowDash's turn-level `AbortController` timeout and cancellation fix (`runtime-timeout-cancel.patch`) so that **all deployed `sites/*/runtime/` copies remain 100% byte-identical** to `cognizant-ai-labs/agentic-web/skills/agentify-website/runtime/` (`nsdeploy` `53a787c`, `L8` check green).

## What `runtime-timeout-cancel.patch` Fixes
1. **`remote.js` (`8 s` fetch timeout + `AbortSignal`):** Bounds `fetchManifest` and `fetchText` with `AbortSignal.timeout(8000)` combined with the turn's `AbortSignal`, preventing hung peer origins from freezing the tab.
2. **`action-transport.js` (`10 s` bridge read timeout + `AbortSignal`):** Bounds bridge `catalog` and `read` requests to `10,000 ms` (while preserving `180,000 ms` for visitor-confirmed top-level writes) and wires `AbortSignal` cleanup.
3. **`turn-control.js`, `engine.js`, `runner.js`:** Adds `TurnControl.cancel(reason)` and propagates `ctx.signal` across `fetchManifest`, `fetchText`, `_loadPublishedLinks`, `registerRemoteActions`, and `LlmClient.chat`.
4. **`ui.js`:** Renders a visible **Cancel turn** button (`#ns-cancel`) while a turn is active, calling `activeTurnStream.cancel(...)`.

## Applying & Testing Locally (Without Mutating Deployed `runtime/`)
```bash
node --test tests/adversarial/hung-peer.test.mjs
```
The test harness copies `runtime/` to a temporary directory, verifies `git apply --check patches/runtime-timeout-cancel.patch`, applies the patch in temp, and tests hung manifest, hung bridge, and turn-cancel abort paths.


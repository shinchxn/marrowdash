import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const PATCH_PATH = path.join(ROOT, "patches/runtime-timeout-cancel.patch");
const SOURCE_RUNTIME = path.join(ROOT, "runtime");

test("T-010 & T-011/hung-peer: timeout/cancel patch applies cleanly in temp and aborts hung peers", async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "marrowdash-patched-runtime-"));
  const patchedRuntime = path.join(tmpDir, "runtime");
  await cp(SOURCE_RUNTIME, patchedRuntime, { recursive: true });

  try {
    // Verify patch applies cleanly onto a fresh copy of vendored runtime/
    await execFileAsync("git", ["init", "-q"], { cwd: patchedRuntime });
    await execFileAsync("git", ["apply", "--check", PATCH_PATH], { cwd: patchedRuntime });
    await execFileAsync("git", ["apply", PATCH_PATH], { cwd: patchedRuntime });

    const { fetchManifest } = await import(pathToFileURL(path.join(patchedRuntime, "remote.js")).href);
    const { TurnControl, runInterruptibleModelCall } = await import(pathToFileURL(path.join(patchedRuntime, "turn-control.js")).href);
    const { ActionBridgeClient } = await import(pathToFileURL(path.join(patchedRuntime, "action-transport.js")).href);

    // 1. Hung manifest fetch aborts cleanly within timeoutMs without freezing
    const origFetch = globalThis.fetch;
    globalThis.fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener(
          "abort",
          () => reject(init.signal.reason || new DOMException("Aborted", "AbortError")),
          { once: true }
        );
      });

    try {
      await assert.rejects(
        fetchManifest("http://hung-peer.example", { timeoutMs: 40 }),
        (err) => err?.name === "TimeoutError" || err?.name === "AbortError"
      );

      // 2. TurnControl.cancel() aborts an in-flight model/fetch call immediately
      const tc = new TurnControl();
      const callPromise = runInterruptibleModelCall(tc, (signal) =>
        fetchManifest("http://hung-peer.example", { timeoutMs: 30000, signal })
      );
      setTimeout(() => tc.cancel("Visitor clicked Cancel turn"), 20);
      await assert.rejects(callPromise, (err) => err?.name === "AbortError");
    } finally {
      globalThis.fetch = origFetch;
    }

    // 3. Hung bridge read aborts cleanly on timeoutMs or AbortSignal
    const client = new ActionBridgeClient("http://localhost:8081/bridge/action-bridge.html", "Kestrel");
    client.port = { postMessage() {} };
    const ac = new AbortController();
    const readPromise = client.request("catalog", {}, { timeoutMs: 5000, signal: ac.signal });
    setTimeout(() => ac.abort(), 20);
    await assert.rejects(readPromise, /Action read cancelled/);

    const timeoutPromise = client.request("catalog", {}, { timeoutMs: 30 });
    await assert.rejects(timeoutPromise, /Action bridge read timed out/);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});


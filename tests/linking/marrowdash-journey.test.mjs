import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { Engine } from "../../sites/little-oven/runtime/engine.js";
import { ExampleWeb } from "./example_web.mjs";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");

const LITTLE_OVEN_DIR = path.join(ROOT, "sites/little-oven");
const KESTREL_DIR = path.join(ROOT, "sites/kestrel-express");
const PELICAR_DIR = path.join(ROOT, "sites/pelicar-deliveries");

async function loadConfiguredOrigins() {
  const manifest = JSON.parse(await readFile(path.join(LITTLE_OVEN_DIR, "agent-manifest.json"), "utf8"));
  const bridgeJs = await readFile(path.join(KESTREL_DIR, "bridge/bridge-actions.js"), "utf8");
  const callerMatch = bridgeJs.match(/CALLERS\s*=\s*\[\s*"([^"]+)"/);
  return {
    littleOven: callerMatch?.[1] || "http://127.0.0.1:8080",
    kestrel: manifest.allowed_peers?.[0] || "http://localhost:8081",
    pelicar: manifest.allowed_peers?.[1] || "http://[::1]:8082"
  };
}

function sse({ content = null, toolCalls = null, model = "alibaba/qwen3.8-flash" }) {
  const delta = { role: "assistant" };
  if (content !== null) delta.content = content;
  if (toolCalls !== null) delta.tool_calls = toolCalls;
  const chunk = {
    id: "chatcmpl-test",
    object: "chat.completion.chunk",
    model,
    choices: [{ index: 0, delta, finish_reason: toolCalls ? "tool_calls" : "stop" }]
  };
  const usage = {
    id: "chatcmpl-test",
    object: "chat.completion.chunk",
    model,
    choices: [],
    usage: { prompt_tokens: 120, completion_tokens: 40, total_tokens: 160 }
  };
  return {
    status: 200,
    type: "text/event-stream; charset=utf-8",
    body: `data: ${JSON.stringify(chunk)}\n\ndata: ${JSON.stringify(usage)}\n\ndata: [DONE]\n\n`
  };
}

function startStaticServer(siteDir, port, host, openAs) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [path.join(ROOT, "scripts/serve_site.mjs"), siteDir, "--port", String(port), "--host", host, "--open-as", openAs],
      { stdio: ["ignore", "pipe", "pipe"] }
    );
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      reject(new Error(`Timed out starting serve_site.mjs for ${siteDir}: ${stderr}`));
    }, 8000);
    child.stdout.on("data", (chunk) => {
      if (chunk.toString("utf8").includes("Open ")) {
        clearTimeout(timer);
        resolve(child);
      }
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

test("T-009: check_partner.mjs passes against both live local courier origins", async () => {
  const origins = await loadConfiguredOrigins();
  const kestrelProc = await startStaticServer(KESTREL_DIR, 18081, "127.0.0.1", "localhost");
  const pelicarProc = await startStaticServer(PELICAR_DIR, 18082, "::1", "[::1]");
  try {
    const resKestrel = await execFileAsync(process.execPath, [
      path.join(ROOT, "scripts/check_partner.mjs"),
      "http://localhost:18081/kestrel",
      "--origin",
      origins.littleOven
    ]);
    assert.match(resKestrel.stdout, /OK: http:\/\/localhost:18081\/kestrel can be called from/);
    assert.match(resKestrel.stdout, /bridge-actions\.js/);

    const resPelicar = await execFileAsync(process.execPath, [
      path.join(ROOT, "scripts/check_partner.mjs"),
      "http://[::1]:18082/pelicar",
      "--origin",
      origins.littleOven
    ]);
    assert.match(resPelicar.stdout, /OK: http:\/\/\[::1\]:18082\/pelicar can be called from/);
    assert.match(resPelicar.stdout, /bridge-actions\.js/);
  } finally {
    kestrelProc.kill("SIGTERM");
    pelicarProc.kill("SIGTERM");
  }
});

test("T-009: 3-origin Turn 1 (2 quotes + 1 decline L3 + L6 budget) runs cleanly on Engine", async () => {
  const origins = await loadConfiguredOrigins();
  const quoteReq = {
    pickup: "Little Oven - Downtown",
    dropoff: "Zone-B",
    ready_at: "2026-11-25T18:00:00Z",
    window: "2026-11-25T18:30:00Z",
    items: [{ name: "Margherita", qty: 2 }]
  };

  let routerStep = 0;
  let declineMode = false;
  const router = {
    respond(method, pathname, headers, rawBody) {
      const body = JSON.parse(rawBody);
      const msgs = body.messages || [];
      const sys = msgs[0]?.content || "";
      const lastTool = [...msgs].reverse().find((m) => m.role === "tool");

      // Kestrel Express (1-agent) running inside little-oven tab
      if (sys.includes("dispatch assistant on Kestrel Express")) {
        if (!lastTool) {
          return sse({
            toolCalls: [
              {
                index: 0,
                id: "kes-quote",
                type: "function",
                function: { name: "website_get_delivery_quote", arguments: JSON.stringify(quoteReq) }
              }
            ]
          });
        }
        return sse({ content: `Kestrel quote: ${lastTool.content}` });
      }

      // Pelicar Deliveries (2-agent supervisor -> specialist) running inside little-oven tab
      if (sys.includes("dispatch supervisor on Pelicar Deliveries")) {
        if (!lastTool) {
          return sse({
            toolCalls: [
              {
                index: 0,
                id: "pel-spec",
                type: "function",
                function: {
                  name: "zone_pricing_specialist",
                  arguments: JSON.stringify({ request: "Quote 2x Margherita to Zone-B at 18:30" })
                }
              }
            ]
          });
        }
        return sse({ content: `Pelicar quote: ${lastTool.content}` });
      }

      if (sys.includes("supervisor, not directly to the visitor")) {
        if (!lastTool) {
          return sse({
            toolCalls: [
              {
                index: 0,
                id: "pel-quote",
                type: "function",
                function: { name: "website_get_delivery_quote", arguments: JSON.stringify(quoteReq) }
              }
            ]
          });
        }
        return sse({ content: lastTool.content });
      }

      // Calling host: little_oven_host
      routerStep++;
      if (routerStep === 1) {
        return sse({
          toolCalls: [
            {
              index: 0,
              id: "call-kestrel-1",
              type: "function",
              function: {
                name: "kestrel",
                arguments: JSON.stringify({ request: "Quote: 2x Margherita, Zone-B, 18:30, no PII" })
              }
            },
            {
              index: 1,
              id: "call-kestrel-2",
              type: "function",
              function: {
                name: "kestrel",
                arguments: JSON.stringify({ request: "Duplicate call in same turn should skip (L6)" })
              }
            },
            {
              index: 2,
              id: "call-pelicar-1",
              type: "function",
              function: {
                name: "pelicar",
                arguments: JSON.stringify({ request: "Quote: 2x Margherita, Zone-B, 18:30, no PII" })
              }
            }
          ]
        });
      }

      const toolResults = msgs.filter((m) => m.role === "tool").map((m) => m.content);
      assert.ok(toolResults.some((t) => t.includes("799")), "Expected Kestrel 799 quote");
      assert.ok(toolResults.some((t) => t.includes("Skipped Kestrel Express")), "Expected L6 skip on 2nd Kestrel call");
      if (declineMode) {
        assert.ok(toolResults.some((t) => t.startsWith("The user declined to contact")));
        return sse({ content: "Pelicar was declined; Kestrel quoted $7.99." });
      }
      assert.ok(toolResults.some((t) => t.includes("650")), "Expected Pelicar 650 quote");
      return sse({ content: "Kestrel Express quoted $7.99 (25 min) and Pelicar Deliveries quoted $6.50 (35 min)." });
    }
  };

  const web = new ExampleWeb(router, "https://api.otari.ai", "test-fake-key-only");
  web.setPage(origins.littleOven);
  web.serve(origins.littleOven, LITTLE_OVEN_DIR);
  web.serve(origins.kestrel, KESTREL_DIR);
  web.serve(origins.pelicar, PELICAR_DIR);

  const callerManifest = JSON.parse(await readFile(path.join(LITTLE_OVEN_DIR, "agent-manifest.json"), "utf8"));
  delete callerManifest.actions;
  web.replace(`${origins.littleOven}/agent-manifest.json`, callerManifest);

  web.install();
  try {
    const engine = new Engine({
      originUrl: origins.littleOven,
      byokKey: "test-fake-key-only",
      routerOverride: "https://api.otari.ai/api/v1"
    });
    await engine.loadTop();

    const consentCards = [];
    engine.onConsent = async (info) => {
      consentCards.push(info);
      assert.ok(info.requestText.length < 120, `Consent request exceeded 120 chars: ${info.requestText}`);
      return "allow";
    };

    const reply = await engine.runTurn("Get delivery quotes for 2 Margheritas to Zone-B at 18:30");
    assert.match(reply.text, /\$7\.99/);
    assert.match(reply.text, /\$6\.50/);
    assert.ok(consentCards.length >= 2);

    // Verify L3 decline sends 0 HTTP requests to declined peer
    web.requests.length = 0;
    routerStep = 0;
    declineMode = true;
    const engineDecline = new Engine({
      originUrl: origins.littleOven,
      byokKey: "test-fake-key-only",
      routerOverride: "https://api.otari.ai/api/v1"
    });
    await engineDecline.loadTop();
    const pelicarHost = new URL(origins.pelicar).host;
    engineDecline.onConsent = async (info) => (info.peerOrigin === pelicarHost ? "decline" : "allow");

    const declineReply = await engineDecline.runTurn("Get delivery quotes");
    assert.match(declineReply.text, /declined/i);
    assert.equal(
      web.requests.some((r) => r.url.startsWith(origins.pelicar)),
      false,
      "Declining Pelicar must send 0 HTTP requests to Origin 3 (L3)"
    );
  } finally {
    web.restore();
  }
});

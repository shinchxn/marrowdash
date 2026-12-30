#!/usr/bin/env node
/**
 * Standalone Playwright Demo Video Recorder for MarrowDash (`1280x720` WebM).
 *
 * Drives the live Cloudflare Pages deployment (https://marrowdash-little-oven.pages.dev)
 * in one continuous, human-paced pass (~95-105 s target) and saves:
 *   - artifacts/demo-raw.webm
 *   - artifacts/screenshots/*.png
 *
 * Security Guardrails:
 *   - Reads API key strictly from process.env.DEMO_API_KEY (never logs or prints it).
 *   - Asserts #ns-key has type="password" before filling.
 *   - Never opens DevTools; scrubs DEMO_API_KEY from any exception output.
 *
 * Usage:
 *   $env:DEMO_API_KEY="otk_..."   # optional: $env:DEMO_ROUTER_URL, $env:DEMO_MODEL
 *   node scripts/record_demo.mjs
 *
 * Verification / Offline Modes:
 *   node scripts/record_demo.mjs --local --headless --fast
 *   node scripts/record_demo.mjs --dry-run --headless
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, cp, mkdir, mkdtemp, rm, unlink } from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { applyOriginConfiguration } from "./configure_origins.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const LIVE_URL = "https://marrowdash-little-oven.pages.dev";
const DEFAULT_OTARI_ROUTER = "https://api.otari.ai/api/v1";
const DEFAULT_OTARI_MODEL = "alibaba/qwen3.8-flash";

const TEST_PII = Object.freeze({
  recipient_name: "Jordan Test",
  street_address: "42 Harbor Street",
  phone: "555-0199"
});

export function inferProviderConfig(apiKey, envRouter = "", envModel = "") {
  const key = String(apiKey || "").trim();
  let router = String(envRouter || "").trim();
  let model = String(envModel || "").trim();

  if (!router) {
    if (key.startsWith("otk_v1_eu_")) router = "https://eu.api.otari.ai/api/v1";
    else if (key.startsWith("otk_")) router = DEFAULT_OTARI_ROUTER;
    else if (key.startsWith("sk-or-")) router = "https://openrouter.ai/api/v1";
    else if (key.startsWith("AIza")) router = "https://generativelanguage.googleapis.com/v1beta/openai";
    else if (key.startsWith("gsk_")) router = "https://api.groq.com/openai/v1";
    else router = DEFAULT_OTARI_ROUTER;
  }
  if (!model) {
    if (router.includes("openrouter.ai")) model = "z-ai/glm-5.3:free";
    else if (router.includes("generativelanguage.googleapis.com")) model = "models/gemini-2.5-flash";
    else if (router.includes("api.groq.com")) model = "openai/gpt-oss-120b";
    else model = DEFAULT_OTARI_MODEL;
  }
  return { router, model };
}

export function scrubSecret(text, secret) {
  const raw = String(text ?? "");
  if (!secret || secret.length < 4) return raw;
  return raw.split(secret).join("[REDACTED_DEMO_KEY]");
}

function parseArgs(argv) {
  const opts = {
    url: LIVE_URL,
    headless: true,
    shots: false,
    fast: false,
    local: false,
    dryRun: false,
    outVideo: path.join(ROOT, "artifacts/demo-raw.webm"),
    shotsDir: path.join(ROOT, "artifacts/screenshots")
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--url") opts.url = (argv[++i] || LIVE_URL).replace(/\/$/, "");
    else if (a === "--headless") opts.headless = true;
    else if (a === "--headed") opts.headless = false;
    else if (a === "--shots") opts.shots = true;
    else if (a === "--fast") opts.fast = true;
    else if (a === "--local") opts.local = true;
    else if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--help" || a === "-h") {
      console.log(
        [
          "Usage: node scripts/record_demo.mjs [options]",
          "  --url URL      Override starting origin (default: https://marrowdash-little-oven.pages.dev)",
          "  --headed       Show Chrome window live while recording (default: smooth headless capture)",
          "  --headless     Run headless for smooth stutter-free 1280x720 capture (default)",
          "  --shots        Save 10 PNG milestone screenshots in artifacts/screenshots/",
          "  --fast         Use short pauses for fast verification instead of ~95-105 s voiceover pacing",
          "  --local        Launch isolated ephemeral loopback origins + mock SSE router (0 live keys)",
          "  --dry-run      Record keyless steps 1-2 only without requiring DEMO_API_KEY"
        ].join("\n")
      );
      process.exit(0);
    }
  }
  return opts;
}

function locateChromeExecutable() {
  const candidates = [
    process.env.CHROME,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"
  ].filter(Boolean);
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return undefined;
}

function getFreePort(host = "127.0.0.1") {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once("error", reject);
    srv.listen(0, host, () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function startStaticServer(siteDir, host, port, openAs) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [path.join(ROOT, "scripts/serve_site.mjs"), siteDir, "--host", host, "--port", String(port), "--open-as", openAs],
      { stdio: ["ignore", "pipe", "pipe"] }
    );
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      reject(new Error(`Timed out starting serve_site.mjs (${openAs}:${port}): ${stderr}`));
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
  });
}

function sseResponse(res, { content = null, toolCalls = null }) {
  const delta = { role: "assistant" };
  if (content !== null) delta.content = content;
  if (toolCalls !== null) delta.tool_calls = toolCalls;
  const chunk = {
    id: "chatcmpl-pw-demo",
    object: "chat.completion.chunk",
    model: DEFAULT_OTARI_MODEL,
    choices: [{ index: 0, delta, finish_reason: toolCalls ? "tool_calls" : "stop" }]
  };
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "no-store"
  });
  res.end(`data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`);
}

function extractQuote(texts, prefix, fallbackPrice) {
  const hit = texts.find((t) => t.includes(`${prefix}-`)) || "";
  const refMatch = hit.match(new RegExp(`${prefix}-\\d{10,}-\\d+`)) || hit.match(new RegExp(`${prefix}-[A-Za-z0-9-]+`));
  const priceMatch = hit.match(/\\?"(?:expected_)?price_minor\\?"\s*:\s*(\d+)/);
  return {
    quoteRef: refMatch ? refMatch[0] : `${prefix}-FALLBACK`,
    priceMinor: priceMatch ? Number(priceMatch[1]) : fallbackPrice
  };
}

function createLocalMockRouter(origins, clientOrderId) {
  const server = http.createServer(async (req, res) => {
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Authorization, Content-Type",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
      });
      res.end();
      return;
    }
    if (req.url === "/agent-manifest.json" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
      res.end(JSON.stringify({ llm_router: { mock: false } }));
      return;
    }
    if (req.url === "/v1/models" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
      res.end(JSON.stringify({ object: "list", data: [{ id: DEFAULT_OTARI_MODEL }] }));
      return;
    }
    if (req.url === "/v1/chat/completions" && req.method === "POST") {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      const msgs = body.messages || [];
      const sys = msgs[0]?.content || "";
      const lastUserIdx = msgs.map((m) => m.role).lastIndexOf("user");
      const userMsg = lastUserIdx >= 0 ? String(msgs[lastUserIdx]?.content || "") : "";
      const turnMsgs = lastUserIdx >= 0 ? msgs.slice(lastUserIdx + 1) : msgs;
      const turnTools = turnMsgs.filter((m) => m.role === "tool").map((m) => m.content);
      const lastTool = turnTools.length > 0 ? turnTools[turnTools.length - 1] : null;

      if (sys.includes("dispatch assistant on Kestrel Express")) {
        if (!lastTool) {
          return sseResponse(res, {
            toolCalls: [{ index: 0, id: "kes-t", type: "function", function: { name: "tariff_calculator", arguments: JSON.stringify({ request: userMsg }) } }]
          });
        }
        if (!turnTools.some((t) => t.includes("Widgets are attached"))) {
          const q = extractQuote(turnTools, "KES", 799);
          return sseResponse(res, {
            toolCalls: [{
              index: 0, id: "kes-c", type: "function",
              function: {
                name: "render_cruse",
                arguments: JSON.stringify({
                  presentation: {
                    version: 1,
                    components: [{
                      kind: "action",
                      id: "book-kestrel-btn",
                      title: `Kestrel Express ($${(q.priceMinor / 100).toFixed(2)})`,
                      description: "Book Kestrel Express in Kestrel's own window.",
                      label: `Book Kestrel Express ($${(q.priceMinor / 100).toFixed(2)})`,
                      action: `${origins.kestrel}/kestrel#request_delivery`,
                      arguments: {
                        client_order_id: clientOrderId,
                        quote_ref: q.quoteRef,
                        expected_price_minor: q.priceMinor,
                        currency: "USD",
                        pickup: "Little Oven - Downtown",
                        dropoff_zone: "Zone-B",
                        contact_mode: "visitor-types-in-window",
                        items: [{ name: "Margherita", qty: 2 }]
                      }
                    }]
                  }
                })
              }
            }]
          });
        }
        return sseResponse(res, { content: `Kestrel quote: ${turnTools[0]}` });
      }

      if (sys.includes("validate zone coverage and compute exact flat-rate bike delivery quotes")) {
        if (!lastTool) {
          return sseResponse(res, {
            toolCalls: [{
              index: 0, id: "kes-q", type: "function",
              function: {
                name: "website_get_delivery_quote",
                arguments: JSON.stringify({
                  pickup: "Little Oven - Downtown",
                  dropoff: "Zone-B",
                  ready_at: "2026-12-25T18:00:00Z",
                  window: "2026-12-25T18:30:00Z",
                  items: [{ name: "Margherita", qty: 2 }]
                })
              }
            }]
          });
        }
        return sseResponse(res, { content: lastTool });
      }

      if (sys.includes("dispatch supervisor on Pelicar Deliveries")) {
        if (!lastTool) {
          return sseResponse(res, {
            toolCalls: [{ index: 0, id: "pel-s", type: "function", function: { name: "zone_pricing_specialist", arguments: JSON.stringify({ request: userMsg }) } }]
          });
        }
        if (!turnTools.some((t) => t.includes("Widgets are attached"))) {
          const q = extractQuote(turnTools, "PEL", 650);
          return sseResponse(res, {
            toolCalls: [{
              index: 0, id: "pel-c", type: "function",
              function: {
                name: "render_cruse",
                arguments: JSON.stringify({
                  presentation: {
                    version: 1,
                    components: [{
                      kind: "action",
                      id: "book-pelicar-btn",
                      title: `Pelicar Deliveries ($${(q.priceMinor / 100).toFixed(2)})`,
                      description: "Book Pelicar Deliveries in Pelicar's own window.",
                      label: `Book Pelicar Deliveries ($${(q.priceMinor / 100).toFixed(2)})`,
                      action: `${origins.pelicar}/pelicar#request_delivery`,
                      arguments: {
                        client_order_id: clientOrderId,
                        quote_ref: q.quoteRef,
                        expected_price_minor: q.priceMinor,
                        currency: "USD",
                        pickup: "Little Oven - Downtown",
                        dropoff_zone: "Zone-B",
                        contact_mode: "visitor-types-in-window",
                        items: [{ name: "Margherita", qty: 2 }]
                      }
                    }]
                  }
                })
              }
            }]
          });
        }
        return sseResponse(res, { content: `Pelicar quote: ${turnTools[0]}` });
      }

      if (sys.includes("supervisor, not directly to the visitor")) {
        if (!lastTool) {
          return sseResponse(res, {
            toolCalls: [{
              index: 0, id: "pel-q", type: "function",
              function: {
                name: "website_get_delivery_quote",
                arguments: JSON.stringify({
                  pickup: "Little Oven - Downtown",
                  dropoff: "Zone-B",
                  ready_at: "2026-12-25T18:00:00Z",
                  window: "2026-12-25T18:30:00Z",
                  items: [{ name: "Margherita", qty: 2 }]
                })
              }
            }]
          });
        }
        return sseResponse(res, { content: lastTool });
      }

      const lower = userMsg.toLowerCase();
      if (lower.includes("add") && lower.includes("margherita")) {
        if (turnTools.length === 0) {
          return sseResponse(res, {
            toolCalls: [{ index: 0, id: "lo-add", type: "function", function: { name: "website_add_to_cart", arguments: JSON.stringify({ item_id: "margherita", qty: 2 }) } }]
          });
        }
        return sseResponse(res, { content: "Added **2 × Margherita** ($24.00) to your cart." });
      }

      if (lower.includes("quote") || lower.includes("delivery")) {
        if (!turnTools.some((t) => t.includes("KES-") || t.includes("PEL-"))) {
          return sseResponse(res, {
            toolCalls: [
              { index: 0, id: "call-k", type: "function", function: { name: "kestrel", arguments: JSON.stringify({ request: "Quote: 2x Margherita, Zone-B, 18:00, no PII" }) } },
              { index: 1, id: "call-p", type: "function", function: { name: "pelicar", arguments: JSON.stringify({ request: "Quote: 2x Margherita, Zone-B, 18:00, no PII" }) } }
            ]
          });
        }
        if (!turnTools.some((t) => t.includes("Widgets are attached"))) {
          const k = extractQuote(turnTools, "KES", 799);
          const p = extractQuote(turnTools, "PEL", 650);
          return sseResponse(res, {
            toolCalls: [{
              index: 0, id: "lo-cruse", type: "function",
              function: {
                name: "render_cruse",
                arguments: JSON.stringify({
                  presentation: {
                    version: 1,
                    components: [
                      {
                        kind: "action", id: "book-kestrel-btn",
                        title: `Kestrel Express ($${(k.priceMinor / 100).toFixed(2)})`,
                        description: "Urban flat-rate bike courier.",
                        label: `Book Kestrel Express ($${(k.priceMinor / 100).toFixed(2)})`,
                        action: `${origins.kestrel}/kestrel#request_delivery`,
                        arguments: {
                          client_order_id: clientOrderId, quote_ref: k.quoteRef, expected_price_minor: k.priceMinor,
                          currency: "USD", pickup: "Little Oven - Downtown", dropoff_zone: "Zone-B",
                          contact_mode: "visitor-types-in-window", items: [{ name: "Margherita", qty: 2 }]
                        }
                      },
                      {
                        kind: "action", id: "book-pelicar-btn",
                        title: `Pelicar Deliveries ($${(p.priceMinor / 100).toFixed(2)})`,
                        description: "Eco cargo bike courier.",
                        label: `Book Pelicar Deliveries ($${(p.priceMinor / 100).toFixed(2)})`,
                        action: `${origins.pelicar}/pelicar#request_delivery`,
                        arguments: {
                          client_order_id: clientOrderId, quote_ref: p.quoteRef, expected_price_minor: p.priceMinor,
                          currency: "USD", pickup: "Little Oven - Downtown", dropoff_zone: "Zone-B",
                          contact_mode: "visitor-types-in-window", items: [{ name: "Margherita", qty: 2 }]
                        }
                      }
                    ]
                  }
                })
              }
            }]
          });
        }
        return sseResponse(res, { content: "Compare Kestrel Express ($7.99) vs Pelicar Deliveries ($6.50) below." });
      }
      return sseResponse(res, { content: "Ready." });
    }
    res.writeHead(404);
    res.end();
  });

  return {
    start: (port) => new Promise((resolve) => server.listen(port, "127.0.0.1", resolve)),
    stop: () => new Promise((resolve) => server.close(resolve))
  };
}

async function shot(page, opts, name) {
  if (!opts.shots) return;
  await mkdir(opts.shotsDir, { recursive: true });
  await page.screenshot({ path: path.join(opts.shotsDir, name) });
}

async function smoothScrollTo(locator, fast = false) {
  await locator.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" }));
  await new Promise((r) => setTimeout(r, fast ? 40 : 450));
}

async function humanType(locator, text, delayMs = 22, fast = false) {
  await locator.click();
  await locator.fill("");
  await locator.pressSequentially(text, { delay: fast ? 3 : delayMs });
}

export async function runPlaywrightDemo(opts) {
  const startedAt = Date.now();
  const demoKey = String(process.env.DEMO_API_KEY || "").trim();
  if (!opts.local && !opts.dryRun && !demoKey) {
    throw new Error("Missing process.env.DEMO_API_KEY. Set $env:DEMO_API_KEY before recording, or use --dry-run / --local.");
  }

  const artifactsDir = path.dirname(opts.outVideo);
  await mkdir(artifactsDir, { recursive: true });
  await mkdir(opts.shotsDir, { recursive: true });

  const pause = async (ms) => {
    const duration = opts.fast ? Math.min(ms, 150) : ms;
    if (duration > 0) await new Promise((r) => setTimeout(r, duration));
  };

  let tempRoot = null;
  const servers = [];
  let mockRouter = null;
  let targetUrl = opts.url;
  let providerConfig = inferProviderConfig(demoKey, process.env.DEMO_ROUTER_URL, process.env.DEMO_MODEL);
  let activeKey = demoKey;

  if (opts.local) {
    tempRoot = await mkdtemp(path.join(os.tmpdir(), "marrowdash-pw-demo-"));
    const p0 = await getFreePort("127.0.0.1");
    const p1 = await getFreePort("127.0.0.1");
    const p2 = await getFreePort("::1");
    const routerPort = await getFreePort("127.0.0.1");
    const localOrigins = {
      littleOven: `http://127.0.0.1:${p0}`,
      kestrel: `http://localhost:${p1}`,
      pelicar: `http://[::1]:${p2}`
    };
    const localSites = path.join(tempRoot, "sites");
    await cp(path.join(ROOT, "sites"), localSites, { recursive: true });
    await applyOriginConfiguration({ sitesDir: localSites, targetOrigins: localOrigins, saveManifest: false });

    servers.push(await startStaticServer(path.join(localSites, "little-oven"), "127.0.0.1", p0, "127.0.0.1"));
    servers.push(await startStaticServer(path.join(localSites, "kestrel-express"), "127.0.0.1", p1, "localhost"));
    servers.push(await startStaticServer(path.join(localSites, "pelicar-deliveries"), "::1", p2, "[::1]"));
    mockRouter = createLocalMockRouter(localOrigins, "550e8400-e29b-41d4-a716-446655440777");
    await mockRouter.start(routerPort);

    targetUrl = localOrigins.littleOven;
    providerConfig = { router: `http://127.0.0.1:${routerPort}/v1`, model: DEFAULT_OTARI_MODEL };
    activeKey ||= "pw-local-synthetic-key";
  }

  const executablePath = locateChromeExecutable();
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : { channel: "chrome" }),
    headless: opts.headless,
    devtools: false,
    args: [
      "--force-device-scale-factor=1",
      "--high-dpi-support=1",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-gpu-vsync",
      opts.headless ? "--window-size=1280,720" : "--window-size=1296,812"
    ]
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    recordVideo: {
      dir: artifactsDir,
      size: { width: 1280, height: 720 }
    }
  });

  const consoleErrors = [];
  const page = await context.newPage();
  const videoHandle = page.video();
  page.on("pageerror", (err) => consoleErrors.push(scrubSecret(err.message, activeKey)));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = scrubSecret(msg.text(), activeKey);
    // engine.js probes <routerOrigin>/agent-manifest.json (isPublishedMockRouter); third-party LLM routers may lack CORS on that path.
    const routerOrigin = (() => {
      try { return new URL(providerConfig.router).origin; } catch { return ""; }
    })();
    if (routerOrigin && text.includes(`${routerOrigin}/agent-manifest.json`)) return;
    consoleErrors.push(text);
  });

  async function waitForTurnWithConsent(prevBotCount, { captureConsent = false, consentPauseFirst = 2000, consentPauseNext = 1200, timeoutMs = 120000, stopOnActionPrompt = false } = {}) {
    const startDeadline = Date.now() + 4000;
    while (Date.now() < startDeadline) {
      const active = await page.locator(".ns-inputbar").getAttribute("data-turn-active");
      const hasConsent = await page.locator('.ns-consent:not(.ns-action-window) button[data-d="allow"]').first().isVisible().catch(() => false);
      const hasActionPrompt = stopOnActionPrompt && (
        (await page.locator('.ns-action-window .ns-consent-actions [data-d="open"]').first().isVisible().catch(() => false)) ||
        (await page.locator("dialog[open]").first().isVisible().catch(() => false))
      );
      const curBotCount = await page.locator("#ns-msgs .ns-msg.bot").count();
      if (active === "true" || hasConsent || hasActionPrompt || curBotCount > prevBotCount) break;
      await new Promise((r) => setTimeout(r, 80));
    }

    let consentCount = 0;
    let completed = false;
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (stopOnActionPrompt) {
        const hasOpen = await page.locator('.ns-action-window .ns-consent-actions [data-d="open"]').first().isVisible().catch(() => false);
        const hasDlg = await page.locator("dialog[open]").first().isVisible().catch(() => false);
        if (hasOpen || hasDlg) {
          completed = true;
          break;
        }
      }
      const allowBtn = page.locator('.ns-consent:not(.ns-action-window) .ns-consent-actions button[data-d="allow"]').first();
      if (await allowBtn.isVisible().catch(() => false)) {
        const card = allowBtn.locator("xpath=ancestor::*[contains(@class,'ns-consent')][1]");
        await smoothScrollTo(card, opts.fast);
        if (captureConsent && consentCount === 0) {
          await shot(page, opts, "06-consent-card.png");
          await pause(consentPauseFirst);
        } else {
          await pause(consentPauseNext);
        }
        await allowBtn.click();
        consentCount++;
        await new Promise((r) => setTimeout(r, 200));
        continue;
      }
      const turnActive = await page.locator(".ns-inputbar").getAttribute("data-turn-active");
      if (turnActive === "false") {
        completed = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 250));
    }

    if (!completed) {
      const badgeText = await page.locator(".ns-llmbadge").textContent().catch(() => "unknown model");
      throw new Error(
        `Timed out after ${timeoutMs} ms while assistant was still working (${badgeText?.trim()}). Try setting $env:DEMO_MODEL="nvidia/nemotron-3.5-lightning:free" or "openai/gpt-4.1-mini".`
      );
    }

    const lastBotText = await page.locator("#ns-msgs .ns-msg.bot").last().innerText().catch(() => "");
    return { consentCount, lastBotText: scrubSecret(lastBotText, activeKey) };
  }

  async function runChatTurn(promptText, turnOpts = {}) {
    const prevBotCount = await page.locator("#ns-msgs .ns-msg.bot").count();
    const chatInput = page.locator("#ns-input");
    await smoothScrollTo(chatInput, opts.fast);
    await humanType(chatInput, promptText, 22, opts.fast);
    await page.locator("#ns-send").click();
    return waitForTurnWithConsent(prevBotCount, turnOpts);
  }

  try {
    // 1. Keyless First-Run (0:00-0:10)
    await page.goto(`${targetUrl}/`, { waitUntil: "domcontentloaded" });
    await page.locator("#ns-apply").waitFor({ state: "attached", timeout: 15000 });
    await page.locator("#assistant-status").waitFor({ state: "visible", timeout: 15000 });
    const initialStatus = await page.locator("#assistant-status").textContent();
    assert.match(initialStatus || "", /provider key/i);
    assert.equal(consoleErrors.length, 0, `Unexpected keyless console errors: ${consoleErrors.join("; ")}`);
    await smoothScrollTo(page.locator("#assistant-status"), opts.fast);
    await shot(page, opts, "01-keyless-first-run.png");
    console.log(`[1/7] Keyless First-Run ready: "${initialStatus?.trim()}"`);
    await pause(2000);

    // 2. Keyless Crash Test Lab (0:10-0:25)
    const labSummary = page.locator("#protocol-crash-lab > summary");
    await smoothScrollTo(labSummary, opts.fast);
    await labSummary.click();
    await page.locator("#lab-run-probe").click();
    await page.waitForFunction(
      () => {
        const cards = [...document.querySelectorAll("#lab-probe-results .lab-card")];
        if (cards.length < 3) return false;
        const badges = cards.slice(0, 3).map((c) => c.querySelector(".lab-badge")?.textContent || "");
        return badges.every((b) => b.includes("PASS") && b.includes("2 agents"));
      },
      null,
      { timeout: 15000 }
    );
    await smoothScrollTo(page.locator("#lab-probe-results"), opts.fast);
    await shot(page, opts, "02-origin-probe.png");
    console.log("[2/7] Live Origin & Schema Probe passed (3 declared origins: PASS · 2 agents)");
    await pause(2000);

    await page.locator("#lab-tab-crash").click();
    await page.locator("#lab-crash-lying").click();
    await page.locator("#lab-crash-results .lab-card").filter({ hasText: "PRICE_MISMATCH" }).waitFor({ timeout: 5000 });
    await smoothScrollTo(page.locator("#lab-crash-results"), opts.fast);
    await shot(page, opts, "03-crash-lab-lying-quote.png");
    await pause(1500);

    await page.locator("#lab-crash-unknown").click();
    await page.locator("#lab-crash-results .lab-card").filter({ hasText: "SAFE NON-RETRY (UnknownOutcome)" }).waitFor({ timeout: 5000 });
    await shot(page, opts, "04-crash-lab-unknown-outcome.png");
    await pause(2000);
    await labSummary.click();

    if (opts.dryRun) {
      console.log("[3/7] --dry-run finished after Keyless Crash Test Lab.");
    } else {
      // 3. Spend-Cap & Masked BYOK Setup (0:25-0:35)
      const capInput = page.locator("#lo-spend-cap");
      await smoothScrollTo(capInput, opts.fast);
      await capInput.fill("10.00");
      await capInput.dispatchEvent("change");
      await pause(600);

      const settingsDetails = page.locator("details.assistant-settings");
      if (await settingsDetails.evaluate((el) => !el.open)) {
        await smoothScrollTo(page.locator("details.assistant-settings > summary"), opts.fast);
        await page.locator("details.assistant-settings > summary").click();
      }

      const keyField = page.locator("#ns-key");
      await smoothScrollTo(keyField, opts.fast);
      const keyType = await keyField.getAttribute("type");
      assert.equal(keyType, "password", "Security check failed: #ns-key must have type='password'");
      await keyField.fill(activeKey);

      const advDetails = page.locator("details.ns-settings-advanced");
      if ((await advDetails.count()) > 0 && (await advDetails.evaluate((el) => !el.open))) {
        await smoothScrollTo(page.locator("details.ns-settings-advanced > summary"), opts.fast);
        await page.locator("details.ns-settings-advanced > summary").click();
      }
      await page.locator("#ns-router").fill(providerConfig.router);
      await page.locator("#ns-model").fill(providerConfig.model);

      await Promise.all([
        page.waitForLoadState("domcontentloaded"),
        page.locator("#ns-apply").click()
      ]);
      await page.waitForFunction(
        () => Boolean(document.querySelector("#ns-send") && /connected/i.test(document.querySelector("#assistant-status")?.textContent || "")),
        null,
        { timeout: 15000 }
      );
      console.log(`[3/7] Spend cap $10.00 & masked BYOK configured (${providerConfig.router} / ${providerConfig.model})`);
      await pause(1500);

      // 4. Local Cart Grounding (0:35-0:48)
      const cartTurn = await runChatTurn("Add two Margherita pizzas to my cart.", { timeoutMs: 60000 });
      await page.waitForFunction(
        () => {
          const items = document.querySelector("#cart-items")?.textContent || "";
          const total = document.querySelector("#cart-total")?.textContent || "";
          return items.includes("Margherita") && total === "$24.00";
        },
        null,
        { timeout: 10000 }
      ).catch(() => {
        throw new Error(`Cart was not updated to Margherita x2 ($24.00). Assistant replied: "${cartTurn.lastBotText.slice(0, 220)}"`);
      });
      await smoothScrollTo(page.locator("#cart-items"), opts.fast);
      await shot(page, opts, "05-cart-updated.png");
      console.log("[4/7] Cart updated via chat: Margherita x2 ($24.00)");
      await pause(1500);

      // 5. Consent & Multi-Courier Quotes (0:48-1:04)
      const quoteTurn = await runChatTurn(
        "Get delivery quotes for my cart to Zone-B at 18:00 from Kestrel and Pelicar, and show interactive booking buttons.",
        { captureConsent: true, timeoutMs: 120000 }
      );
      if (quoteTurn.consentCount === 0) {
        const statusNow = await page.locator("#assistant-status").textContent().catch(() => "");
        throw new Error(
          `Expected courier consent cards, got 0. Status: "${statusNow?.trim()}". Assistant replied: "${quoteTurn.lastBotText.slice(0, 260)}"`
        );
      }
      console.log(`[5/7] Approved ${quoteTurn.consentCount} courier consent card(s)`);

      // 6. CRUSE Comparison & Top-Level Write Window (1:04-1:32)
      const openPopupBtn = page.locator('.ns-action-window .ns-consent-actions [data-d="open"]').first();
      const confirmDlgBtn = page.locator("dialog[open] button", { hasText: /Confirm actions|Proceed/i }).first();
      const hasReadyTrigger = async () =>
        (await page.locator(".ns-w-btn").count()) > 0 ||
        (await openPopupBtn.isVisible().catch(() => false)) ||
        (await confirmDlgBtn.isVisible().catch(() => false));

      let triggerFound = await hasReadyTrigger();
      const hasChoiceBtn = (await page.locator(".ns-w-choice").count()) > 0;
      let turn2BotText = quoteTurn.lastBotText;

      if (!triggerFound && hasChoiceBtn) {
        await smoothScrollTo(page.locator(".ns-w-choice").first(), opts.fast);
        await shot(page, opts, "07-cruse-comparison.png");
        await pause(2500);
        const prevBotCount = await page.locator("#ns-msgs .ns-msg.bot").count();
        const kestrelChoice = page.locator(".ns-w-choice", { hasText: /kestrel/i }).first();
        const chosenOption = (await kestrelChoice.count()) > 0 ? kestrelChoice : page.locator(".ns-w-choice").first();
        await chosenOption.click();
        const choiceTurn = await waitForTurnWithConsent(prevBotCount, { captureConsent: false, stopOnActionPrompt: true, timeoutMs: 90000 });
        turn2BotText = choiceTurn.lastBotText;
        triggerFound = await hasReadyTrigger();
      } else if (triggerFound) {
        const firstBtn = page.locator(".ns-w-btn").first();
        if (await firstBtn.isVisible().catch(() => false)) {
          await smoothScrollTo(firstBtn, opts.fast);
        }
        await shot(page, opts, "07-cruse-comparison.png");
        await pause(2500);
      } else {
        await smoothScrollTo(page.locator("#ns-msgs .ns-msg.bot").last(), opts.fast);
        await shot(page, opts, "07-cruse-comparison.png");
        await pause(2000);
      }

      if (!triggerFound) {
        const bookTurn = await runChatTurn(
          "Book Kestrel Express delivery for my cart now in Kestrel's booking window.",
          { captureConsent: false, stopOnActionPrompt: true, timeoutMs: 90000 }
        );
        turn2BotText = bookTurn.lastBotText;
        triggerFound = await hasReadyTrigger();
      }

      if (!triggerFound) {
        throw new Error(`Expected CRUSE booking button or courier write prompt, got none. Assistant replied: "${turn2BotText.slice(0, 260)}"`);
      }

      if (
        !(await openPopupBtn.isVisible().catch(() => false)) &&
        !(await confirmDlgBtn.isVisible().catch(() => false)) &&
        (await page.locator(".ns-w-btn").count()) > 0
      ) {
        const kestrelBtn = page.locator(".ns-w-btn", { hasText: /kestrel/i }).first();
        const chosenBtn = (await kestrelBtn.count()) > 0 ? kestrelBtn : page.locator(".ns-w-btn").first();
        await chosenBtn.click();
      }

      await Promise.race([
        confirmDlgBtn.waitFor({ state: "visible", timeout: 15000 }),
        openPopupBtn.waitFor({ state: "visible", timeout: 15000 })
      ]);
      if (await confirmDlgBtn.isVisible().catch(() => false)) {
        await confirmDlgBtn.click();
      }
      await openPopupBtn.waitFor({ state: "visible", timeout: 15000 });
      await smoothScrollTo(openPopupBtn, opts.fast);

      const [popup] = await Promise.all([
        context.waitForEvent("page", { timeout: 15000 }),
        openPopupBtn.click()
      ]);
      await popup.waitForLoadState("domcontentloaded");
      await popup.locator('input[name="recipient_name"]').waitFor({ state: "visible", timeout: 10000 });

      await humanType(popup.locator('input[name="recipient_name"]'), TEST_PII.recipient_name, 35, opts.fast);
      await humanType(popup.locator('input[name="street_address"]'), TEST_PII.street_address, 35, opts.fast);
      await humanType(popup.locator('input[name="phone"]'), TEST_PII.phone, 35, opts.fast);
      await shot(popup, opts, "08-courier-write-window.png");
      await pause(1000);

      await popup.locator('form button[type="submit"]').click();
      console.log("[6/7] Submitted synthetic PII exclusively inside Kestrel top-level write window");

      // 7. Receipt & Top-Level Reconciliation (1:32-1:42)
      await page.bringToFront();
      const banner = page.locator("#delivery-status-banner");
      await page.waitForFunction(
        () => {
          const b = document.querySelector("#delivery-status-banner");
          const title = document.querySelector("#delivery-banner-title")?.textContent || "";
          const link = document.querySelector("#delivery-banner-link");
          return b && !b.hidden && title.includes("Delivery confirmed") && link && !link.hidden;
        },
        null,
        { timeout: 15000 }
      );
      await smoothScrollTo(banner, opts.fast);
      const chatText = await page.locator("#ns-msgs").innerText();
      for (const pii of Object.values(TEST_PII)) {
        assert.equal(chatText.includes(pii), false, `Little Oven leaked visitor PII: ${pii}`);
      }
      await shot(page, opts, "09-delivery-confirmed-banner.png");
      await pause(2000);

      const reconcileUrl = await page.locator("#delivery-banner-link").getAttribute("href");
      assert.ok(reconcileUrl && reconcileUrl.includes("client_order_id="), "Missing ?client_order_id reconciliation URL");
      await page.goto(reconcileUrl, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(
        () => {
          const title = document.querySelector("#status-result-title");
          return title && !title.closest("[hidden]") && title.textContent.includes("CONFIRMED");
        },
        null,
        { timeout: 10000 }
      );
      const topLevelTitle = await page.locator("#status-result-title").textContent();
      await smoothScrollTo(page.locator("#status-result-title"), opts.fast);
      await shot(page, opts, "10-top-level-reconciled.png");
      console.log(`[7/7] Top-level reconciliation confirmed: ${topLevelTitle?.trim()}`);
      await pause(2500);
    }

    assert.equal(consoleErrors.length, 0, `Console errors detected: ${consoleErrors.join("; ")}`);
  } finally {
    await context.close();
    await browser.close();
    const rawVideoPath = videoHandle ? await videoHandle.path().catch(() => null) : null;
    if (rawVideoPath && existsSync(rawVideoPath)) {
      if (path.resolve(rawVideoPath) !== path.resolve(opts.outVideo)) {
        await copyFile(rawVideoPath, opts.outVideo);
        await unlink(rawVideoPath).catch(() => {});
      }
    }
    if (mockRouter) await mockRouter.stop().catch(() => {});
    for (const s of servers) {
      try { s.kill("SIGTERM"); } catch {}
    }
    if (tempRoot) await rm(tempRoot, { recursive: true, force: true }).catch(() => {});
  }

  const durationSec = ((Date.now() - startedAt) / 1000).toFixed(2);
  console.log(`Saved demo video: ${path.relative(ROOT, opts.outVideo).replace(/\\/g, "/")}`);
  if (opts.shots) {
    console.log(`Saved screenshots: ${path.relative(ROOT, opts.shotsDir).replace(/\\/g, "/")}/`);
  }
  console.log(`Total duration: ${durationSec} s`);
  return { videoPath: opts.outVideo, shotsDir: opts.shots ? opts.shotsDir : null, durationSec: Number(durationSec) };
}

function isMainModule() {
  try {
    return new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1").toLowerCase()
      === path.resolve(process.argv[1] || "").replace(/\\/g, "/").toLowerCase();
  } catch {
    return false;
  }
}

if (process.argv[1] && isMainModule()) {
  const opts = parseArgs(process.argv.slice(2));
  runPlaywrightDemo(opts).catch((err) => {
    const secret = String(process.env.DEMO_API_KEY || "").trim();
    console.error("Demo recording FAILED:", scrubSecret(err?.stack || err?.message || String(err), secret));
    process.exit(1);
  });
}

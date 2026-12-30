#!/usr/bin/env node
/**
 * Dev-only local OpenAI-compatible CORS & protocol translator relay (http://127.0.0.1:8787/v1).
 * Never deployed into static site bundles (sites/*). Keeps keys strictly in transit
 * from browser Authorization headers to upstream APIs with zero disk persistence.
 *
 * Supports:
 *   - Google keys starting with "AQ." (and "AIza"): OpenAI /chat/completions <-> Gemini :generateContent (X-goog-api-key)
 *   - NVIDIA NIM keys starting with "nvapi-": CORS proxy -> https://integrate.api.nvidia.com/v1/*
 */
import http from "node:http";

const PORT = Number(process.env.MARROWDASH_PROXY_PORT || 8787);
const HOST = "127.0.0.1";
const thoughtSignatures = new Map();

const GEMINI_ALLOWED_KEYS = new Set([
  "type",
  "title",
  "description",
  "nullable",
  "properties",
  "required",
  "items",
  "minItems",
  "maxItems",
  "minimum",
  "maximum"
]);

export function sanitizeGeminiSchema(schema) {
  if (!schema || typeof schema !== "object") return schema;
  if (Array.isArray(schema)) return schema.map(sanitizeGeminiSchema);
  const out = {};
  let extraDesc = "";

  for (const [k, v] of Object.entries(schema)) {
    if (k === "enum" && Array.isArray(v)) {
      if (v.length > 0 && v.every((item) => typeof item === "string")) {
        out.enum = v;
      } else if (v.length > 0) {
        extraDesc = `Allowed value(s): ${v.join(", ")}.`;
      }
      continue;
    }
    if (!GEMINI_ALLOWED_KEYS.has(k)) continue;
    if (k === "properties" && v && typeof v === "object") {
      out.properties = {};
      for (const [pk, pv] of Object.entries(v)) {
        out.properties[pk] = sanitizeGeminiSchema(pv);
      }
      continue;
    }
    if (k === "items") {
      out.items = sanitizeGeminiSchema(v);
      continue;
    }
    out[k] = v;
  }

  if (extraDesc) {
    out.description = out.description ? `${out.description} ${extraDesc}` : extraDesc;
  }
  return out;
}

function parseJsonSafe(raw) {
  if (typeof raw !== "string") return raw ?? {};
  try {
    return JSON.parse(raw);
  } catch {
    return { text: raw };
  }
}

export function openaiToGeminiRequest(body) {
  const messages = Array.isArray(body?.messages) ? body.messages : [];
  const systemParts = [];
  const contents = [];
  const toolNameById = new Map();

  for (const msg of messages) {
    if (!msg || !msg.role) continue;
    if (msg.role === "system") {
      const txt = typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content || "");
      if (txt) systemParts.push({ text: txt });
      continue;
    }
    if (msg.role === "user") {
      const txt = typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content || "");
      contents.push({ role: "user", parts: [{ text: txt }] });
      continue;
    }
    if (msg.role === "assistant") {
      const parts = [];
      if (typeof msg.content === "string" && msg.content.length > 0) {
        parts.push({ text: msg.content });
      }
      for (const tc of msg.tool_calls || []) {
        const name = tc?.function?.name;
        if (!name) continue;
        if (tc.id) toolNameById.set(tc.id, name);
        const args = parseJsonSafe(tc.function.arguments || "{}");
        const fcPart = { functionCall: { name, args } };
        const sig = tc.id ? thoughtSignatures.get(tc.id) : null;
        if (sig) fcPart.thoughtSignature = sig;
        parts.push(fcPart);
      }
      if (parts.length > 0) contents.push({ role: "model", parts });
      continue;
    }
    if (msg.role === "tool") {
      const name = msg.name || toolNameById.get(msg.tool_call_id) || "tool_result";
      const parsed = parseJsonSafe(msg.content);
      const responseObj = parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : { result: msg.content ?? "" };
      const part = { functionResponse: { name, response: responseObj } };
      const prev = contents[contents.length - 1];
      if (prev && prev.role === "user" && prev.parts.every((p) => p.functionResponse)) {
        prev.parts.push(part);
      } else {
        contents.push({ role: "user", parts: [part] });
      }
    }
  }

  const req = { contents };
  if (systemParts.length > 0) {
    req.systemInstruction = { parts: systemParts };
  }
  if (Array.isArray(body?.tools) && body.tools.length > 0) {
    req.tools = [{
      functionDeclarations: body.tools
        .map((t) => t?.function)
        .filter((fn) => fn?.name)
        .map((fn) => ({
          name: fn.name,
          description: fn.description || "",
          parameters: sanitizeGeminiSchema(fn.parameters || { type: "object", properties: {} })
        }))
    }];
  }
  return req;
}

export function geminiToOpenaiSse(geminiJson, model) {
  const candidate = geminiJson?.candidates?.[0] || {};
  const parts = candidate?.content?.parts || [];
  let textContent = "";
  const toolCalls = [];

  for (const part of parts) {
    if (typeof part.text === "string" && !part.thought) {
      textContent += part.text;
    }
    if (part.functionCall) {
      const idx = toolCalls.length;
      const callId = `call_gemini_${Date.now()}_${idx}`;
      if (part.thoughtSignature) {
        thoughtSignatures.set(callId, part.thoughtSignature);
        if (thoughtSignatures.size > 500) {
          thoughtSignatures.delete(thoughtSignatures.keys().next().value);
        }
      }
      toolCalls.push({
        index: idx,
        id: callId,
        type: "function",
        function: {
          name: part.functionCall.name,
          arguments: JSON.stringify(part.functionCall.args || {})
        }
      });
    }
  }

  const delta = { role: "assistant" };
  if (textContent) delta.content = textContent;
  if (toolCalls.length > 0) delta.tool_calls = toolCalls;
  const finishReason = toolCalls.length > 0 ? "tool_calls" : "stop";

  const id = `chatcmpl-${Date.now()}`;
  const chunk = {
    id,
    object: "chat.completion.chunk",
    model,
    choices: [{ index: 0, delta, finish_reason: finishReason }]
  };

  const lines = [`data: ${JSON.stringify(chunk)}\n\n`];
  const usageMeta = geminiJson?.usageMetadata;
  if (usageMeta) {
    const usageChunk = {
      id,
      object: "chat.completion.chunk",
      model,
      choices: [],
      usage: {
        prompt_tokens: usageMeta.promptTokenCount || 0,
        completion_tokens: usageMeta.candidatesTokenCount || 0,
        total_tokens: usageMeta.totalTokenCount || 0
      }
    };
    lines.push(`data: ${JSON.stringify(usageChunk)}\n\n`);
  }
  lines.push("data: [DONE]\n\n");
  return lines.join("");
}

function corsHeaders(extra = {}, req = null) {
  const requested = req?.headers?.["access-control-request-headers"];
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": requested || "Authorization, Content-Type, X-goog-api-key",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Cache-Control": "no-store",
    ...extra
  };
}

function extractApiKey(req) {
  const auth = req.headers.authorization || "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  const goog = req.headers["x-goog-api-key"];
  return typeof goog === "string" ? goog.trim() : "";
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

async function handleGoogleRequest(req, res, pathname, apiKey) {
  if (pathname === "/v1/models" && req.method === "GET") {
    const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
      headers: { "X-goog-api-key": apiKey }
    });
    const text = await upstream.text();
    if (!upstream.ok) {
      res.writeHead(upstream.status, corsHeaders({ "Content-Type": "application/json" }));
      res.end(text);
      return;
    }
    const parsed = JSON.parse(text);
    const ids = new Set(["gemini-flash-latest", "gemini-2.5-flash"]);
    for (const m of parsed.models || []) {
      if (m.name) {
        ids.add(m.name);
        ids.add(m.name.replace(/^models\//, ""));
      }
    }
    res.writeHead(200, corsHeaders({ "Content-Type": "application/json" }));
    res.end(JSON.stringify({ object: "list", data: [...ids].map((id) => ({ id, object: "model" })) }));
    return;
  }

  if (pathname === "/v1/chat/completions" && req.method === "POST") {
    const raw = await readBody(req);
    const openaiReq = JSON.parse(raw);
    const modelName = String(openaiReq.model || "gemini-flash-latest").replace(/^models\//, "");
    const geminiPayload = openaiToGeminiRequest(openaiReq);
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-goog-api-key": apiKey
        },
        body: JSON.stringify(geminiPayload)
      }
    );
    const respText = await upstream.text();
    if (!upstream.ok) {
      res.writeHead(upstream.status, corsHeaders({ "Content-Type": "application/json" }));
      res.end(respText);
      return;
    }
    const geminiJson = JSON.parse(respText);
    if (openaiReq.stream !== false) {
      res.writeHead(200, corsHeaders({ "Content-Type": "text/event-stream; charset=utf-8" }));
      res.end(geminiToOpenaiSse(geminiJson, openaiReq.model || modelName));
    } else {
      const candidate = geminiJson?.candidates?.[0] || {};
      const parts = candidate?.content?.parts || [];
      const content = parts.filter((p) => typeof p.text === "string").map((p) => p.text).join("");
      res.writeHead(200, corsHeaders({ "Content-Type": "application/json" }));
      res.end(JSON.stringify({
        id: `chatcmpl-${Date.now()}`,
        object: "chat.completion",
        model: openaiReq.model || modelName,
        choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }]
      }));
    }
    return;
  }

  res.writeHead(404, corsHeaders({ "Content-Type": "application/json" }));
  res.end(JSON.stringify({ error: "Unsupported proxy endpoint" }));
}

async function handleNvidiaRequest(req, res, pathname, apiKey) {
  const target = `https://integrate.api.nvidia.com${pathname}`;
  const init = {
    method: req.method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      ...(req.headers["content-type"] ? { "Content-Type": req.headers["content-type"] } : {})
    }
  };
  if (req.method === "POST") {
    init.body = await readBody(req);
  }
  const upstream = await fetch(target, init);
  const contentType = upstream.headers.get("content-type") || "application/json";
  res.writeHead(upstream.status, corsHeaders({ "Content-Type": contentType }));
  if (!upstream.body) {
    res.end();
    return;
  }
  const reader = upstream.body.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    res.write(value);
  }
  res.end();
}

export function startProxyServer(port = PORT) {
  const server = http.createServer(async (req, res) => {
    try {
      if (req.method === "OPTIONS") {
        res.writeHead(204, corsHeaders({}, req));
        res.end();
        return;
      }
      const pathname = new URL(req.url, `http://${HOST}`).pathname;
      const apiKey = extractApiKey(req);
      if (!apiKey) {
        res.writeHead(401, corsHeaders({ "Content-Type": "application/json" }));
        res.end(JSON.stringify({ error: "Missing Authorization Bearer key" }));
        return;
      }
      if (apiKey.startsWith("nvapi-")) {
        await handleNvidiaRequest(req, res, pathname, apiKey);
      } else {
        await handleGoogleRequest(req, res, pathname, apiKey);
      }
    } catch (err) {
      res.writeHead(502, corsHeaders({ "Content-Type": "application/json" }));
      res.end(JSON.stringify({ error: String(err?.message || err) }));
    }
  });
  return new Promise((resolve) => {
    server.listen(port, HOST, () => {
      resolve(server);
    });
  });
}

if (process.argv[1] && pathResolveSelf()) {
  const srv = await startProxyServer();
  const addr = srv.address();
  console.log(`Dev LLM CORS/Gemini relay listening at http://${HOST}:${addr.port}/v1 (memory-only, no keys saved)`);
}

function pathResolveSelf() {
  try {
    return new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1").toLowerCase()
      === process.argv[1].replace(/\\/g, "/").toLowerCase();
  } catch {
    return false;
  }
}


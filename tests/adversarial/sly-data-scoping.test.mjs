import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { validateAgainstSchema } from "../../schemas/v1/validator.mjs";
import { Engine } from "../../sites/little-oven/runtime/engine.js";
import { redactSlyData } from "../../sites/little-oven/runtime/kernel.js";
import { ExampleWeb } from "../linking/example_web.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");

test("T-011/sly-data-scoping: zero sly_data leaks across origins and nested secrets are redacted", async () => {
  // 1. Recursive sly_data redaction on nested objects
  const scrubbed = redactSlyData({
    apiKey: "sk-secret-value-123456",
    nested: { authorization: "Bearer secret-token", safeField: "ok" }
  });
  assert.notEqual(JSON.stringify(scrubbed).includes("sk-secret-value-123456"), true);
  assert.notEqual(JSON.stringify(scrubbed).includes("secret-token"), true);
  assert.equal(scrubbed.apiKey, "<redacted>");
  assert.equal(scrubbed.nested, "<redacted>");

  // 2. Cross-origin peer call must NOT forward caller slyData (e.g. backend_token) to peer agents
  const capturedBodies = [];
  const sseReply = (content) => ({
    status: 200,
    type: "text/event-stream; charset=utf-8",
    body: `data: ${JSON.stringify({
      id: "c1",
      object: "chat.completion.chunk",
      model: "alibaba/qwen3.8-flash",
      choices: [{ index: 0, delta: { role: "assistant", content }, finish_reason: "stop" }]
    })}\n\ndata: [DONE]\n\n`
  });

  let step = 0;
  const router = {
    respond(method, pathname, headers, rawBody) {
      capturedBodies.push(rawBody);
      const body = JSON.parse(rawBody);
      const sys = body.messages?.[0]?.content || "";
      if (sys.includes("dispatch assistant on Kestrel Express")) {
        return sseReply("Kestrel answer without sly_data.");
      }
      step++;
      if (step === 1) {
        return {
          status: 200,
          type: "text/event-stream; charset=utf-8",
          body: `data: ${JSON.stringify({
            id: "c0",
            object: "chat.completion.chunk",
            model: "alibaba/qwen3.8-flash",
            choices: [
              {
                index: 0,
                delta: {
                  role: "assistant",
                  tool_calls: [
                    {
                      index: 0,
                      id: "k1",
                      type: "function",
                      function: { name: "kestrel", arguments: JSON.stringify({ request: "Quote 1 Margherita Zone-B" }) }
                    }
                  ]
                },
                finish_reason: "tool_calls"
              }
            ]
          })}\n\ndata: [DONE]\n\n`
        };
      }
      return sseReply("Done.");
    }
  };

  const web = new ExampleWeb(router, "https://api.otari.ai", "test-fake-key");
  web.setPage("http://127.0.0.1:8080");
  web.serve("http://127.0.0.1:8080", path.join(ROOT, "sites/little-oven"));
  web.serve("http://localhost:8081", path.join(ROOT, "sites/kestrel-express"));
  const manifest = JSON.parse(await readFile(path.join(ROOT, "sites/little-oven/agent-manifest.json"), "utf8"));
  delete manifest.actions;
  web.replace("http://127.0.0.1:8080/agent-manifest.json", manifest);

  web.install();
  try {
    const engine = new Engine({
      originUrl: "http://127.0.0.1:8080",
      byokKey: "test-fake-key",
      routerOverride: "https://api.otari.ai/api/v1"
    });
    engine.onConsent = async () => "allow";
    await engine.runTurn("Get quote", {
      slyData: { backend_token: "SECRET_CALLER_TOKEN_XYZ", customer_ssn: "000-00-0000" }
    });

    // Verify no slyData secret leaked into any peer model request or trace
    const allPayloads = capturedBodies.join("\n") + JSON.stringify(engine.trace.events);
    assert.equal(allPayloads.includes("SECRET_CALLER_TOKEN_XYZ"), false);
    assert.equal(allPayloads.includes("000-00-0000"), false);
  } finally {
    web.restore();
  }

  // 3. order.receipt schema blocks extra PII properties
  const receiptSchema = JSON.parse(await readFile(path.join(ROOT, "schemas/v1/order.receipt.schema.json"), "utf8"));
  const check = validateAgainstSchema(receiptSchema, {
    order_ref: "KES-8821",
    client_order_id: "550e8400-e29b-41d4-a716-446655440000",
    status: "confirmed",
    accepted_window: "2026-11-25T18:30:00Z",
    courier_contact: "https://kestrel-express.pages.dev/index.html",
    street_address: "123 Main St"
  });
  assert.equal(check.valid, false);
});

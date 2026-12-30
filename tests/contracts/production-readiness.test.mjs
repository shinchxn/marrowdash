import assert from "node:assert/strict";
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { applyOriginConfiguration } from "../../scripts/configure_origins.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");

async function collectAllSiteFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectAllSiteFiles(full)));
    } else if (/\.(js|mjs|html|json|hocon|css)$/i.test(entry.name) || entry.name === "_headers") {
      files.push(full);
    }
  }
  return files;
}

test("Production static site files have 0 dev_llm_proxy dependencies and route Otari & OpenRouter directly on HTTPS", async () => {
  const allSiteFiles = await collectAllSiteFiles(path.join(ROOT, "sites"));
  assert.ok(allSiteFiles.length >= 30, "Expected full scan across all shipped site files");

  for (const fullPath of allSiteFiles) {
    const rel = path.relative(ROOT, fullPath).replace(/\\/g, "/");
    const content = await readFile(fullPath, "utf8");
    assert.equal(/8787|dev_llm_proxy/i.test(content), false, `${rel} must not reference local dev_llm_proxy or 8787`);
  }

  for (const siteName of ["little-oven", "kestrel-express", "pelicar-deliveries"]) {
    const hdr = await readFile(path.join(ROOT, `sites/${siteName}/_headers`), "utf8");
    assert.ok(hdr.includes("/agent-mcp.json"), `${siteName}/_headers missing /agent-mcp.json`);
    assert.ok(hdr.includes("/runtime/sandbox-worker.js"), `${siteName}/_headers missing /runtime/sandbox-worker.js`);
  }

  for (const manifestRel of [
    "sites/little-oven/agent-manifest.json",
    "sites/kestrel-express/agent-manifest.json",
    "sites/pelicar-deliveries/agent-manifest.json"
  ]) {
    const manifest = JSON.parse(await readFile(path.join(ROOT, manifestRel), "utf8"));
    assert.equal(manifest.llm_router.base_url, "https://api.otari.ai/api/v1");
    assert.equal(manifest.llm_router.byok_router, "https://api.otari.ai/api/v1");
    assert.equal(manifest.llm_router.mock, false);
    assert.equal(manifest.coded_tools, undefined);
  }

  // On production HTTPS origins (isLoopback: false), Hosted Otari and OpenRouter route straight to upstream with zero proxy
  const prevDoc = globalThis.document;
  globalThis.document = { querySelector: () => null };
  let AssistantMount;
  try {
    ({ AssistantMount } = await import("../../sites/little-oven/site.js"));
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }

  const otari = AssistantMount.resolveProviderPair({
    key: "otk_prod_key_123",
    router: "",
    model: "",
    isLoopback: false
  });
  assert.equal(otari.nextRouter, "https://api.otari.ai/api/v1");
  assert.equal(otari.nextModel, "alibaba/qwen3.8-flash");

  const openrouter = AssistantMount.resolveProviderPair({
    key: "sk-or-v1-prod_key_123",
    router: "https://api.otari.ai/api/v1",
    model: "alibaba/qwen3.8-flash",
    isLoopback: false
  });
  assert.equal(openrouter.nextRouter, "https://openrouter.ai/api/v1");
  assert.equal(openrouter.nextModel, "nvidia/nemotron-3.5-lightning:free");

  // AQ./nvapi- never fall back to local proxy or api.otari.ai on HTTPS origins
  const aqProd = AssistantMount.resolveProviderPair({
    key: "AQ.ProdKey",
    router: "https://api.otari.ai/api/v1",
    model: "alibaba/qwen3.8-flash",
    isLoopback: false
  });
  assert.equal(aqProd.nextRouter, "");
});

test("configure_origins.mjs atomically switches all 3 origins dev -> HTTPS -> dev and builds with 0 warnings", async () => {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "marrowdash-origins-"));
  const tempSites = path.join(tempRoot, "sites");
  try {
    await cp(path.join(ROOT, "sites"), tempSites, { recursive: true });

    const prod = {
      littleOven: "https://little-oven.pages.dev",
      kestrel: "https://kestrel-express.pages.dev",
      pelicar: "https://pelicar-deliveries.pages.dev"
    };

    const res = await applyOriginConfiguration({ sitesDir: tempSites, targetOrigins: prod });
    assert.deepEqual(res.origins, prod);
    assert.equal(res.buildReports.length, 3);
    for (const rep of res.buildReports) {
      assert.equal(/works only on this machine/i.test(rep.checkOut), false, `${rep.hoconRel} retained loopback warning`);
    }

    const loManifest = JSON.parse(await readFile(path.join(tempSites, "little-oven/agent-manifest.json"), "utf8"));
    assert.deepEqual(loManifest.allowed_peers, [prod.kestrel, prod.pelicar]);

    const loLinks = await readFile(path.join(tempSites, "little-oven/links.json"), "utf8");
    const loLinksJson = JSON.parse(loLinks);
    assert.equal(loLinksJson.version, 1);
    assert.equal(/127\.0\.0\.1|localhost|\[::1\]/.test(loLinks), false);

    const loHocon = await readFile(path.join(tempSites, "little-oven/little_oven.hocon"), "utf8");
    assert.ok(loHocon.includes(`${prod.kestrel}/kestrel`));
    assert.ok(loHocon.includes(`${prod.pelicar}/pelicar`));
    assert.equal(/127\.0\.0\.1|localhost|\[::1\]/.test(loHocon), false);

    const loNetworkRaw = await readFile(path.join(tempSites, "little-oven/little_oven.network.json"), "utf8");
    assert.ok(loNetworkRaw.includes(`${prod.kestrel}/kestrel`));
    assert.ok(loNetworkRaw.includes(`${prod.pelicar}/pelicar`));
    assert.equal(/127\.0\.0\.1|localhost|\[::1\]/.test(loNetworkRaw), false);

    const loHeaders = await readFile(path.join(tempSites, "little-oven/_headers"), "utf8");
    assert.ok(loHeaders.includes("Access-Control-Allow-Origin: *"));
    assert.ok(loHeaders.includes("/runtime/sandbox-worker.js"));

    const restDomain = await readFile(path.join(tempSites, "little-oven/domain/restaurant-domain.js"), "utf8");
    assert.ok(restDomain.includes(`${prod.kestrel}/index.html`));
    assert.ok(restDomain.includes(`${prod.pelicar}/index.html`));

    for (const courier of ["kestrel-express", "pelicar-deliveries"]) {
      const ba = await readFile(path.join(tempSites, `${courier}/bridge/bridge-actions.js`), "utf8");
      const ww = await readFile(path.join(tempSites, `${courier}/bridge/write-window.js`), "utf8");
      const hdr = await readFile(path.join(tempSites, `${courier}/_headers`), "utf8");
      assert.ok(ba.includes(`"${prod.littleOven}"`));
      assert.ok(ww.includes(`"${prod.littleOven}"`));
      assert.ok(hdr.includes(`frame-ancestors 'self' ${prod.littleOven}`));
      assert.ok(hdr.includes("Access-Control-Allow-Origin: *"));
      assert.ok(hdr.includes("/runtime/sandbox-worker.js"));
      assert.equal(/127\.0\.0\.1|localhost|\[::1\]/.test(hdr), false, `${courier}/_headers retained loopback URL`);
    }

    // Switching back to dev loopback origins works cleanly too
    const devRes = await applyOriginConfiguration({
      sitesDir: tempSites,
      targetOrigins: {
        littleOven: "http://127.0.0.1:8080",
        kestrel: "http://localhost:8081",
        pelicar: "http://[::1]:8082"
      }
    });
    assert.equal(devRes.origins.littleOven, "http://127.0.0.1:8080");
    assert.equal(devRes.buildReports.length, 3);
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
});

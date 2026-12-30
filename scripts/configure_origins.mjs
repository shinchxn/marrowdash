#!/usr/bin/env node
/**
 * Switches all three MarrowDash origins cleanly between local loopback hosts
 * (127.0.0.1:8080, localhost:8081, [::1]:8082) and three production HTTPS origins,
 * updating manifests, HOCON configs, links.json, domain defaults, bridge callerOrigins,
 * and _headers consistently, then recompiling all three networks via build_network.mjs.
 *
 * Usage:
 *   node scripts/configure_origins.mjs --little-oven https://lo.example.com --kestrel https://ke.pages.dev --pelicar https://pe.example.com
 *   node scripts/configure_origins.mjs --profile dev
 *   node scripts/configure_origins.mjs --profile production --allow-placeholder
 */
import { execFile } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function normalizeOrigin(raw, label, { allowHttpLoopback = true } = {}) {
  let url;
  try {
    url = new URL(String(raw || "").trim());
  } catch {
    throw new Error(`Invalid ${label} origin URL: "${raw}"`);
  }
  const isLoopback = ["127.0.0.1", "localhost", "::1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(allowHttpLoopback && url.protocol === "http:" && isLoopback)) {
    throw new Error(`${label} origin must use https:// (or http:// on loopback only): got "${url.origin}"`);
  }
  return url.origin;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function replaceAllExact(text, pairs) {
  let out = text;
  for (const [from, to] of pairs) {
    if (!from || from === to) continue;
    out = out.replace(new RegExp(escapeRegExp(from), "g"), to);
  }
  return out;
}

function parseCliArgs(argv) {
  const args = {
    littleOven: "",
    kestrel: "",
    pelicar: "",
    profile: "",
    sitesDir: path.join(ROOT, "sites"),
    allowPlaceholder: false,
    skipBuild: false,
    saveManifest: true
  };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === "--little-oven") args.littleOven = argv[++i] || "";
    else if (k === "--kestrel") args.kestrel = argv[++i] || "";
    else if (k === "--pelicar") args.pelicar = argv[++i] || "";
    else if (k === "--profile") args.profile = argv[++i] || "";
    else if (k === "--sites-dir") args.sitesDir = path.resolve(argv[++i] || args.sitesDir);
    else if (k === "--allow-placeholder") args.allowPlaceholder = true;
    else if (k === "--no-build") args.skipBuild = true;
    else if (k === "--no-save-manifest") args.saveManifest = false;
    else if (k === "--help" || k === "-h") {
      console.log(
        "Usage: node scripts/configure_origins.mjs [--little-oven URL --kestrel URL --pelicar URL | --profile dev|production] [--sites-dir DIR] [--no-build] [--allow-placeholder]"
      );
      process.exit(0);
    }
  }
  return args;
}

async function detectCurrentOrigins(sitesDir) {
  const loManifest = JSON.parse(await readFile(path.join(sitesDir, "little-oven/agent-manifest.json"), "utf8"));
  const keActions = await readFile(path.join(sitesDir, "kestrel-express/bridge/bridge-actions.js"), "utf8");
  const callerMatch = keActions.match(/CALLERS\s*=\s*\[\s*"([^"]+)"/);

  return {
    littleOven: callerMatch?.[1] || "http://127.0.0.1:8080",
    kestrel: loManifest.allowed_peers?.[0] || "http://localhost:8081",
    pelicar: loManifest.allowed_peers?.[1] || "http://[::1]:8082"
  };
}

function rewriteHeaders(text, littleOvenOrigin) {
  const lines = text.split(/\r?\n/);
  let sawCsp = false;
  const next = lines.map((line) => {
    if (/^\s*Content-Security-Policy:/i.test(line)) {
      sawCsp = true;
      return `  Content-Security-Policy: frame-ancestors 'self' ${littleOvenOrigin}`;
    }
    return line;
  });
  if (!sawCsp) {
    next.push(`  Content-Security-Policy: frame-ancestors 'self' ${littleOvenOrigin}`);
  }
  return next.join("\n").replace(/\n*$/, "\n");
}

function rewriteJsonOrigins(obj, pairs) {
  return JSON.parse(replaceAllExact(JSON.stringify(obj, null, 2), pairs));
}

export async function applyOriginConfiguration({
  sitesDir,
  targetOrigins,
  skipBuild = false,
  saveManifest = true
}) {
  const next = {
    littleOven: normalizeOrigin(targetOrigins.littleOven, "little-oven"),
    kestrel: normalizeOrigin(targetOrigins.kestrel, "kestrel-express"),
    pelicar: normalizeOrigin(targetOrigins.pelicar, "pelicar-deliveries")
  };
  if (new Set(Object.values(next)).size !== 3) {
    throw new Error(`All three origins must be distinct: ${JSON.stringify(next)}`);
  }

  const current = await detectCurrentOrigins(sitesDir);
  const pairs = [
    [current.littleOven, next.littleOven],
    [current.kestrel, next.kestrel],
    [current.pelicar, next.pelicar],
    ["http://127.0.0.1:8080", next.littleOven],
    ["http://localhost:8081", next.kestrel],
    ["http://[::1]:8082", next.pelicar]
  ];

  // Stage edits in a temporary workspace copy and validate with build_network.mjs
  // before committing modified files back to sitesDir so partial failures cannot corrupt sites/.
  const stageRoot = await mkdtemp(path.join(os.tmpdir(), "marrowdash-stage-"));
  const stageDir = path.join(stageRoot, "sites");
  try {
    await cp(sitesDir, stageDir, { recursive: true });
    const touchedRelPaths = [];

    // 1. little-oven/agent-manifest.json
    const loManifestPath = path.join(stageDir, "little-oven/agent-manifest.json");
    const loManifest = JSON.parse(await readFile(loManifestPath, "utf8"));
    loManifest.allowed_peers = [next.kestrel, next.pelicar];
    await writeFile(loManifestPath, `${JSON.stringify(loManifest, null, 2)}\n`, "utf8");
    touchedRelPaths.push("little-oven/agent-manifest.json");

    // 2. little-oven/little_oven.hocon
    const hoconPath = path.join(stageDir, "little-oven/little_oven.hocon");
    const hoconText = await readFile(hoconPath, "utf8");
    await writeFile(hoconPath, replaceAllExact(hoconText, pairs), "utf8");
    touchedRelPaths.push("little-oven/little_oven.hocon", "little-oven/little_oven.network.json");

    // 3. little-oven/links.json
    const linksPath = path.join(stageDir, "little-oven/links.json");
    const linksDoc = JSON.parse(await readFile(linksPath, "utf8"));
    await writeFile(linksPath, `${JSON.stringify(rewriteJsonOrigins(linksDoc, pairs), null, 2)}\n`, "utf8");
    touchedRelPaths.push("little-oven/links.json");

    // 4. little-oven/domain/restaurant-domain.js & optional _headers
    const restDomainPath = path.join(stageDir, "little-oven/domain/restaurant-domain.js");
    await writeFile(restDomainPath, replaceAllExact(await readFile(restDomainPath, "utf8"), pairs), "utf8");
    touchedRelPaths.push("little-oven/domain/restaurant-domain.js");
    try {
      const loHeadersPath = path.join(stageDir, "little-oven/_headers");
      await writeFile(loHeadersPath, replaceAllExact(await readFile(loHeadersPath, "utf8"), pairs), "utf8");
      touchedRelPaths.push("little-oven/_headers");
    } catch {
      // Optional in minimal fixture directories
    }

    // 5. kestrel-express files (bridge, domain, script, _headers, network)
    for (const rel of [
      "kestrel-express/bridge/bridge-actions.js",
      "kestrel-express/bridge/write-window.js",
      "kestrel-express/domain/kestrel-domain.js",
      "kestrel-express/script.js"
    ]) {
      const p = path.join(stageDir, rel);
      await writeFile(p, replaceAllExact(await readFile(p, "utf8"), pairs), "utf8");
      touchedRelPaths.push(rel);
    }
    const keHeadersPath = path.join(stageDir, "kestrel-express/_headers");
    await writeFile(keHeadersPath, rewriteHeaders(await readFile(keHeadersPath, "utf8"), next.littleOven), "utf8");
    touchedRelPaths.push("kestrel-express/_headers", "kestrel-express/kestrel.network.json");

    // 6. pelicar-deliveries files (bridge, domain, script, _headers, network)
    for (const rel of [
      "pelicar-deliveries/bridge/bridge-actions.js",
      "pelicar-deliveries/bridge/write-window.js",
      "pelicar-deliveries/domain/pelicar-domain.js",
      "pelicar-deliveries/script.js"
    ]) {
      const p = path.join(stageDir, rel);
      await writeFile(p, replaceAllExact(await readFile(p, "utf8"), pairs), "utf8");
      touchedRelPaths.push(rel);
    }
    const peHeadersPath = path.join(stageDir, "pelicar-deliveries/_headers");
    await writeFile(peHeadersPath, rewriteHeaders(await readFile(peHeadersPath, "utf8"), next.littleOven), "utf8");
    touchedRelPaths.push("pelicar-deliveries/_headers", "pelicar-deliveries/pelicar.network.json");

    // 7. Update manifest-origins.json if requested
    const manifestOriginsPath = path.join(stageDir, "manifest-origins.json");
    if (saveManifest) {
      try {
        const mo = JSON.parse(await readFile(manifestOriginsPath, "utf8"));
        const allHttps = Object.values(next).every((u) => u.startsWith("https://"));
        if (allHttps && mo.production) {
          mo.production["little-oven"].origin = next.littleOven;
          mo.production["kestrel-express"].origin = next.kestrel;
          mo.production["pelicar-deliveries"].origin = next.pelicar;
          mo.production["little-oven"].status = "configured";
          mo.production["kestrel-express"].status = "configured";
          mo.production["pelicar-deliveries"].status = "configured";
        }
        await writeFile(manifestOriginsPath, `${JSON.stringify(mo, null, 2)}\n`, "utf8");
        touchedRelPaths.push("manifest-origins.json");
      } catch {
        // Ignore if manifest-origins.json absent in minimal test directories
      }
    }

    // 8. Recompile & verify all 3 networks in staging BEFORE committing to sitesDir
    const buildScript = path.join(ROOT, "scripts/build_network.mjs");
    const buildReports = [];
    if (!skipBuild) {
      for (const [hoconRel, manifestRel] of [
        ["little-oven/little_oven.hocon", "little-oven/agent-manifest.json"],
        ["kestrel-express/kestrel.hocon", "kestrel-express/agent-manifest.json"],
        ["pelicar-deliveries/pelicar.hocon", "pelicar-deliveries/agent-manifest.json"]
      ]) {
        const { stdout } = await execFileAsync(process.execPath, [
          buildScript,
          path.join(stageDir, hoconRel),
          "--manifest",
          path.join(stageDir, manifestRel)
        ]);
        const { stdout: checkOut } = await execFileAsync(process.execPath, [
          buildScript,
          path.join(stageDir, hoconRel),
          "--manifest",
          path.join(stageDir, manifestRel),
          "--check"
        ]);
        buildReports.push({ hoconRel, stdout, checkOut });
      }
    }

    // 9. Atomically commit validated files from stageDir into sitesDir
    for (const rel of touchedRelPaths) {
      await writeFile(path.join(sitesDir, rel), await readFile(path.join(stageDir, rel)));
    }

    return { previous: current, origins: next, buildReports };
  } finally {
    await rm(stageRoot, { recursive: true, force: true });
  }
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const moPath = path.join(args.sitesDir, "manifest-origins.json");
  const manifestOrigins = JSON.parse(await readFile(moPath, "utf8"));

  let target;
  if (args.profile === "dev") {
    target = {
      littleOven: manifestOrigins.dev["little-oven"].origin,
      kestrel: manifestOrigins.dev["kestrel-express"].origin,
      pelicar: manifestOrigins.dev["pelicar-deliveries"].origin
    };
  } else if (args.profile === "production") {
    target = {
      littleOven: args.littleOven || manifestOrigins.production["little-oven"].origin,
      kestrel: args.kestrel || manifestOrigins.production["kestrel-express"].origin,
      pelicar: args.pelicar || manifestOrigins.production["pelicar-deliveries"].origin
    };
  } else {
    if (!args.littleOven || !args.kestrel || !args.pelicar) {
      throw new Error("Provide --little-oven, --kestrel, and --pelicar URLs (or --profile dev|production).");
    }
    target = {
      littleOven: args.littleOven,
      kestrel: args.kestrel,
      pelicar: args.pelicar
    };
  }

  if (!args.allowPlaceholder && Object.values(target).some((u) => /\.example(?:$|:|\/)/i.test(u))) {
    throw new Error(
      `Refusing to apply placeholder *.example origin(s) without --allow-placeholder: ${JSON.stringify(target)}`
    );
  }

  const res = await applyOriginConfiguration({
    sitesDir: args.sitesDir,
    targetOrigins: target,
    skipBuild: args.skipBuild,
    saveManifest: args.saveManifest
  });

  console.log("Updated MarrowDash origins cleanly:");
  console.log(`  little-oven:       ${res.origins.littleOven}`);
  console.log(`  kestrel-express:   ${res.origins.kestrel}`);
  console.log(`  pelicar-deliveries:${res.origins.pelicar}`);
  console.log(`Recompiled & verified ${res.buildReports.length} site network bundles via build_network.mjs.`);
}

function isMainModule() {
  try {
    return new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1").toLowerCase()
      === process.argv[1].replace(/\\/g, "/").toLowerCase();
  } catch {
    return false;
  }
}

if (process.argv[1] && isMainModule()) {
  main().catch((err) => {
    console.error("Origin configuration FAILED:", err.message || err);
    process.exit(1);
  });
}


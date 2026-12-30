#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const MANIFEST_PATH = path.join(__dirname, "runtime-manifest.sha256.json");
const TARGETS = [
  { label: "root", dir: path.join(ROOT, "runtime") },
  { label: "little-oven", dir: path.join(ROOT, "sites", "little-oven", "runtime") },
  { label: "kestrel-express", dir: path.join(ROOT, "sites", "kestrel-express", "runtime") },
  { label: "pelicar-deliveries", dir: path.join(ROOT, "sites", "pelicar-deliveries", "runtime") }
];

async function walkFiles(dir, base = dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...await walkFiles(full, base));
    } else if (entry.isFile()) {
      const rel = path.relative(base, full).replace(/\\/g, "/");
      results.push({ rel, full });
    }
  }
  return results.sort((a, b) => a.rel.localeCompare(b.rel));
}

async function hashDir(dir) {
  const files = await walkFiles(dir);
  const map = {};
  for (const { rel, full } of files) {
    const buf = await readFile(full);
    map[rel] = createHash("sha256").update(buf).digest("hex");
  }
  return map;
}

async function main() {
  const writeManifest = process.argv.includes("--write-manifest");
  if (writeManifest) {
    const baseMap = await hashDir(TARGETS[1].dir);
    const { writeFile } = await import("node:fs/promises");
    await writeFile(MANIFEST_PATH, JSON.stringify(baseMap, null, 2) + "\n", "utf8");
    console.log(`Wrote ${Object.keys(baseMap).length} file hashes to ${MANIFEST_PATH}`);
    return;
  }

  const expected = JSON.parse(await readFile(MANIFEST_PATH, "utf8"));
  const expectedKeys = Object.keys(expected).sort();
  let failures = 0;

  for (const target of TARGETS) {
    const actual = await hashDir(target.dir);
    const actualKeys = Object.keys(actual).sort();

    for (const k of expectedKeys) {
      if (!(k in actual)) {
        console.error(`FAIL [${target.label}] missing runtime file: ${k}`);
        failures++;
      } else if (actual[k] !== expected[k]) {
        console.error(`FAIL [${target.label}] byte-integrity mismatch on ${k} (expected ${expected[k]}, got ${actual[k]})`);
        failures++;
      }
    }
    for (const k of actualKeys) {
      if (!(k in expected)) {
        console.error(`FAIL [${target.label}] unexpected extra runtime file: ${k}`);
        failures++;
      }
    }
  }

  if (failures > 0) {
    console.error(`L8 runtime integrity check FAILED (${failures} issue(s)).`);
    process.exit(1);
  }
  console.log(`L8 runtime integrity check PASSED (${expectedKeys.length} files x ${TARGETS.length} copies byte-identical).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});


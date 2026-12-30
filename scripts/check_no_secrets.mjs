#!/usr/bin/env node
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const IGNORE_DIRS = new Set([".git", "node_modules", ".agents", "Docs"]);
const SECRET_PATTERNS = [
  { name: "OpenAI/OpenRouter sk- key", regex: /\bsk-(?:or-v1-|proj-)?[A-Za-z0-9_-]{20,}\b/g },
  { name: "GitHub PAT", regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g },
  { name: "AWS Access Key", regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: "Private Key Block", regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g }
];

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...await walk(full));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

async function main() {
  const files = await walk(ROOT);
  const findings = [];

  for (const file of files) {
    const rel = path.relative(ROOT, file).replace(/\\/g, "/");
    if (rel === "scripts/check_no_secrets.mjs") continue;
    if (!/\.(?:js|mjs|cjs|json|hocon|html|css|md|yml|yaml|txt|patch)$/i.test(rel)) continue;
    const content = await readFile(file, "utf8");
    for (const { name, regex } of SECRET_PATTERNS) {
      regex.lastIndex = 0;
      if (regex.test(content)) {
        findings.push(`${rel}: matched ${name}`);
      }
    }
  }

  if (findings.length > 0) {
    console.error("Secret scan FAILED:");
    for (const f of findings) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(`Secret scan PASSED (${files.length} files scanned, 0 secrets found).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});


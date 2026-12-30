#!/usr/bin/env node
/**
 * Launches all three MarrowDash static origins on distinct loopback hostnames
 * (127.0.0.1:8080, localhost:8081, [::1]:8082) to avoid C7 loopback BYOK cookie sharing.
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SERVE = path.join(ROOT, "scripts/serve_site.mjs");
const PROXY = path.join(ROOT, "scripts/dev_llm_proxy.mjs");

const sites = [
  { name: "little-oven", dir: "sites/little-oven", port: "8080", host: "127.0.0.1", openAs: "127.0.0.1" },
  { name: "kestrel-express", dir: "sites/kestrel-express", port: "8081", host: "127.0.0.1", openAs: "localhost" },
  { name: "pelicar-deliveries", dir: "sites/pelicar-deliveries", port: "8082", host: "::1", openAs: "[::1]" }
];

const children = [
  ...sites.map((s) => {
    const child = spawn(
      process.execPath,
      [SERVE, path.join(ROOT, s.dir), "--port", s.port, "--host", s.host, "--open-as", s.openAs],
      { stdio: "inherit" }
    );
    child.on("exit", (code) => {
      if (code && code !== 0) {
        console.error(`${s.name} exited with code ${code}`);
      }
    });
    return child;
  }),
  spawn(process.execPath, [PROXY], { stdio: "inherit" })
];

function shutdown() {
  for (const c of children) c.kill("SIGTERM");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);


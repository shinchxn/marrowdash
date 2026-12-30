# MarrowDash — Community Registry Entry

**Category:** Agentic Static HTTPS Reference Implementation  
**Profile:** Open Agentic Web MVP Profile 0.2  
**Status:** Local Multi-Origin Dev (HTTPS deployment pending)

---

## Site Description

MarrowDash is a fully static, browser-only demonstration of a **three-origin agentic delivery network**:

| Origin | Role | Key Capability |
| :--- | :--- | :--- |
| `little-oven` | Restaurant (Caller) | Menu, cart, CRUSE-based multi-courier quote comparison |
| `kestrel-express` | Courier A | Flat-rate quote + write-window booking bridge |
| `pelicar-deliveries` | Courier B | Zone-tiered pricing, two-agent sub-network |

No backend server, no payment rail, no persistent PII storage. All logic runs in the visitor's browser.

---

## Network Discovery

| Endpoint | URL (local dev) | HTTPS (production) |
| :--- | :--- | :--- |
| little-oven manifest | `http://127.0.0.1:8080/agent-manifest.json` | `https://little-oven.pages.dev/agent-manifest.json` |
| kestrel-express manifest | `http://localhost:8081/agent-manifest.json` | `https://kestrel-express.pages.dev/agent-manifest.json` |
| pelicar-deliveries manifest | `http://[::1]:8082/agent-manifest.json` | `https://pelicar-deliveries.pages.dev/agent-manifest.json` |

---

## Interoperability

Any agentic caller implementing MVP Profile 0.2 may:
1. Fetch `agent-manifest.json` from kestrel-express or pelicar-deliveries.
2. Use `agent-mcp.json` for courier network discovery.
3. Call `get_delivery_quote` and (with visitor consent) `request_delivery` via the bridge protocol.

**Courier Onboarding Guide:** `docs/courier-onboarding.md`  
**Schemas:** `schemas/v1/` — JSON Schema Draft 2020-12 for all quote/order/status envelopes.

---

## BYOK / LLM Provider

Visitors bring their own API key. Supported providers:
- **Otari** (`otk_` prefix → `https://api.otari.ai/api/v1`, model `alibaba/qwen3.8-flash`)
- **OpenRouter** (`sk-or-` → `https://openrouter.ai/api/v1`, model `openrouter/free`)
- **Google AI Studio** (`AIza` → `https://generativelanguage.googleapis.com/v1beta/openai`)

No keys are ever stored on disk, in URLs, or transmitted to peers.


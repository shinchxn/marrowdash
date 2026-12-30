# Data & Contract Design: MarrowDash (Open Agentic Web Reference)

**File Path:** `architecture/DATA_AND_CONTRACT_DESIGN.md`  
**Conformance Target:** Open Agentic Web MVP Profile 0.2 (tag `0.1.0`, commit `e4a8727`), maintained 0.3-compatible  
**JSON Schema Standards:** Draft 2020-12 (standalone Order-Envelope contracts) + Neuro SAN HOCON Flat-Object Subset (agent `parameters`)  
**Companion Document:** `architecture/INTEROPERABILITY_DESIGN.md`

---

## 1. Contract & JSON Schema Design Rules

Every data contract in MarrowDash adheres to strict schema hygiene and runtime-compatibility rules:

1. **Two-Tier Schema Discipline (`[CONFIRMED PROTOCOL REQUIREMENT]` vs. `[OPTIONAL DESIGN CHOICE]`):**
   * **Tier A — Neuro SAN HOCON Agent `parameters` (`[CONFIRMED]`):** Per the official Neuro SAN HOCON reference, agent tool `parameters` **must use only the flat `type: "object"` + `properties` + `required` subset**. Keywords such as `additionalProperties`, `anyOf`, and `$ref` are rejected (when used without `properties`) or silently ignored (when used alongside `properties`).
   * **Tier B — Standalone Order-Envelope Schemas (`/schemas/*.schema.json`, `[OPTIONAL DESIGN CHOICE]`):** Published as JSON Schema Draft 2020-12 for external validation, contract tests, and third-party courier onboarding.
2. **Exact Property Names & Ordering:** Every field list uses identical `snake_case` property names in the exact same order across schemas, bridge adapters, CRUSE payloads, and tests.
3. **Closed vs. Open Strictness:** `additionalProperties: false` is enforced only on **closed** MarrowDash envelope contracts (`quote.request`, `order.request`, `order.receipt`, `order.status`); open or extensible partner metadata omits `additionalProperties: false` so non-breaking partner fields are not rejected.
4. **Confirmed `required` & `enum` Values Only:** Only explicitly confirmed mandatory fields appear in `required`; `enum` is used solely for closed state taxonomies (`status`, `state`). Nullability is disallowed unless a source distinguishes `null` from omitted—optional fields are simply omitted.
5. **Zero Secrets & Zero Real PII:** No API keys, tokens, passwords, or real personal data ever appear as defaults, examples, or bridge arguments. All monetary values use integer minor units (`price_minor`) paired with ISO-4217 `currency` to avoid floating-point drift.

---

## 2. Canonical MVP Profile 0.2 Publication Contracts (`[CONFIRMED PROTOCOL REQUIREMENT]`)

### 2.1 `agent-manifest.json` (Caller Example: `sites/little-oven/agent-manifest.json`)
```json
{
  "name": "little_oven",
  "front_man": "little_oven_host",
  "hocon": "./little_oven.network.json",
  "peer_policy": {
    "mode": "closed"
  },
  "allowed_peers": [
    "https://kestrel-express.pages.dev",
    "https://pelicar-deliveries.github.io"
  ],
  "actions": {
    "module": "./restaurant-actions.js",
    "agentTools": [
      "website_get_restaurant_state",
      "website_add_to_cart",
      "website_set_cart",
      "website_checkout_demo_order"
    ]
  }
}
```

### 2.2 `links.json` (Publisher-Owned Peer Bindings & Consent Labels)
```json
{
  "peers": [
    {
      "url": "https://kestrel-express.pages.dev/kestrel_delivery",
      "label": "Kestrel Express Delivery",
      "purpose": "Request grounded delivery quotes and open a courier-owned booking window"
    },
    {
      "url": "https://pelicar-deliveries.github.io/pelicar_delivery",
      "label": "Pelicar Deliveries",
      "purpose": "Request grounded delivery quotes and open a courier-owned booking window"
    }
  ]
}
```

### 2.3 Resolved `*.network.json` Excerpt (Data-Only, Zero Paths/Env Vars)
```json
{
  "metadata": {
    "description": "Little Oven restaurant assistant coordinating local ordering and cross-origin courier quotes."
  },
  "tools": [
    {
      "name": "little_oven_host",
      "function": {
        "description": "Assists visitors with menu, cart, local demo checkout, and consented delivery quote comparison."
      },
      "instructions": "Ground all menu and price answers in live site state. Never fabricate or alter courier prices. Format peer delivery requests under 120 characters with zero visitor PII. Never retry a cross-site write whose outcome is unknown.",
      "tools": [
        "website_get_restaurant_state",
        "website_add_to_cart",
        "website_set_cart",
        "website_checkout_demo_order",
        "render_cruse",
        "https://kestrel-express.pages.dev/kestrel_delivery",
        "https://pelicar-deliveries.github.io/pelicar_delivery"
      ]
    }
  ]
}
```

---

## 3. Local Website Action Contracts (`little-oven/restaurant-actions.js`)

*Classification:* **`[CONFIRMED PROTOCOL REQUIREMENT]`** (Site actions pattern) + **`[OPTIONAL DESIGN CHOICE]`** (`cart_version` optimistic concurrency guard).

| Tool Name | Effect | Input Parameters (Flat HOCON Schema) | Output Contract | Error Codes |
| :--- | :--- | :--- | :--- | :--- |
| `website_get_restaurant_state` | `read` | `{}` | `{ ok: true, menu[], cart[], subtotal_minor, currency, cart_version, active_client_order_id?, active_order_ref? }` | None |
| `website_add_to_cart` | `write` (reversible) | `{ item_id: string, qty: integer }` (`required: ["item_id", "qty"]`) | `{ ok: true, cart[], subtotal_minor, cart_version }` | `UNKNOWN_ITEM_ID`, `INVALID_QTY` |
| `website_set_cart` | `write` (reversible) | `{ items: [{ item_id, qty }] }` (`required: ["items"]`) | `{ ok: true, cart[], subtotal_minor, cart_version }` | `UNKNOWN_ITEM_ID`, `INVALID_QTY` |
| `website_checkout_demo_order` | `write` (**irreversible**, site dialog) | `{ cart_version: integer, fulfillment_type: "pickup"\|"delivery" }` (`required: ["cart_version", "fulfillment_type"]`) | `{ ok: true, local_order_id, subtotal_minor, currency, status: "confirmed"\|"cancelled" }` | `STALE_CART_VERSION`, `EMPTY_CART`, `VISITOR_CANCELLED` |

---

## 4. The Five Order-Envelope JSON Schemas (`[OPTIONAL DESIGN CHOICE]` — Published Language)

These five schemas ride inside native bridge action arguments and CRUSE outputs. Baseline fields come from Phase 1 ADR §15.5; reconciled v2 hardening fields (`client_order_id`, `expected_price_minor`, `currency` in `order.request`, and `client_order_id` in `order.receipt`) are explicitly annotated.

### 4.1 `schemas/quote.request.schema.json` (Zero PII)
```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://marrowdash.example/schemas/v1/quote.request.schema.json",
  "title": "quote_request",
  "type": "object",
  "required": ["pickup", "dropoff", "ready_at", "window", "items"],
  "additionalProperties": false,
  "properties": {
    "pickup": { "type": "string", "minLength": 1 },
    "dropoff": { "type": "string", "minLength": 1 },
    "ready_at": { "type": "string", "format": "date-time" },
    "window": { "type": "string", "format": "date-time" },
    "items": {
      "type": "array",
      "minItems": 1,
      "items": {
        "type": "object",
        "required": ["name", "qty"],
        "additionalProperties": false,
        "properties": {
          "name": { "type": "string", "minLength": 1 },
          "qty": { "type": "integer", "minimum": 1 }
        }
      }
    },
    "notes": { "type": "string", "maxLength": 120 }
  }
}
```

### 4.2 `schemas/quote.offer.schema.json`
```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://marrowdash.example/schemas/v1/quote.offer.schema.json",
  "title": "quote_offer",
  "type": "object",
  "required": ["quote_ref", "courier", "currency", "price_minor", "eta_minutes", "window", "valid_until", "constraints"],
  "additionalProperties": false,
  "properties": {
    "quote_ref": { "type": "string", "minLength": 1 },
    "courier": { "type": "string", "format": "uri" },
    "currency": { "type": "string", "pattern": "^[A-Z]{3}$" },
    "price_minor": { "type": "integer", "minimum": 0 },
    "eta_minutes": { "type": "integer", "minimum": 1 },
    "window": { "type": "string", "format": "date-time" },
    "valid_until": { "type": "string", "format": "date-time" },
    "constraints": {
      "type": "array",
      "items": { "type": "string" }
    }
  }
}
```

### 4.3 `schemas/order.request.schema.json` (Zero PII; Includes v2 `client_order_id` & Price Binding)
```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://marrowdash.example/schemas/v1/order.request.schema.json",
  "title": "order_request",
  "type": "object",
  "required": [
    "client_order_id",
    "quote_ref",
    "expected_price_minor",
    "currency",
    "pickup",
    "dropoff_zone",
    "contact_mode",
    "items"
  ],
  "additionalProperties": false,
  "properties": {
    "client_order_id": { "type": "string", "format": "uuid" },
    "quote_ref": { "type": "string", "minLength": 1 },
    "expected_price_minor": { "type": "integer", "minimum": 0 },
    "currency": { "type": "string", "pattern": "^[A-Z]{3}$" },
    "pickup": { "type": "string", "minLength": 1 },
    "dropoff_zone": { "type": "string", "minLength": 1 },
    "contact_mode": { "const": "visitor-types-in-window" },
    "items": {
      "type": "array",
      "minItems": 1,
      "items": {
        "type": "object",
        "required": ["name", "qty"],
        "additionalProperties": false,
        "properties": {
          "name": { "type": "string", "minLength": 1 },
          "qty": { "type": "integer", "minimum": 1 }
        }
      }
    }
  }
}
```

### 4.4 `schemas/order.receipt.schema.json` (Reference-Only, Zero PII)
```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://marrowdash.example/schemas/v1/order.receipt.schema.json",
  "title": "order_receipt",
  "type": "object",
  "required": ["order_ref", "client_order_id", "status", "accepted_window", "courier_contact"],
  "additionalProperties": false,
  "properties": {
    "order_ref": { "type": "string", "minLength": 1 },
    "client_order_id": { "type": "string", "format": "uuid" },
    "status": { "type": "string", "enum": ["confirmed", "declined", "cancelled"] },
    "accepted_window": { "type": "string", "format": "date-time" },
    "courier_contact": { "type": "string", "format": "uri" }
  }
}
```

### 4.5 `schemas/order.status.schema.json`
```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://marrowdash.example/schemas/v1/order.status.schema.json",
  "title": "order_status",
  "type": "object",
  "required": ["order_ref", "state", "as_of"],
  "additionalProperties": false,
  "properties": {
    "order_ref": { "type": "string", "minLength": 1 },
    "client_order_id": { "type": "string", "format": "uuid" },
    "state": { "type": "string", "enum": ["confirmed", "in_transit", "delivered", "not_found"] },
    "as_of": { "type": "string", "format": "date-time" }
  }
}
```

---

## 5. Shared Bridge Action Contracts & Standardized Error Envelope

Both `kestrel-express` and `pelicar-deliveries` expose the exact same four bridge actions (folding zone coverage into `get_delivery_quote` to avoid `L6` 1-call-per-partner skips):

| Action | Effect & Transport | Input Schema | Success Output | Typed Error Codes |
| :--- | :--- | :--- | :--- | :--- |
| `get_delivery_quote` | `read` (bridge iframe) | `quote.request` | `{ ok: true, serviceable: true, quote_offer }` | `INVALID_SCHEMA`, `OUT_OF_ZONE`, `CAPACITY_FULL`, `INVALID_WINDOW` |
| `request_delivery` | **`write`** (top-level courier window, 3-min timeout) | `order.request` | `{ ok: true, order_receipt }` | `INVALID_SCHEMA`, `QUOTE_EXPIRED`, `PRICE_MISMATCH`, `VISITOR_CANCELLED`, `WINDOW_TIMEOUT` |
| `get_delivery_status` | `read` (bridge iframe) | `{ order_ref?, client_order_id? }` | `{ ok: true, order_status }` | `INVALID_SCHEMA`, `NOT_FOUND`, `UNREACHABLE` |
| `cancel_delivery` | **`write`** (top-level courier window) | `{ order_ref: string }` | `{ ok: true, order_ref, status: "cancelled"\|"too_late" }` | `NOT_FOUND`, `ALREADY_DISPATCHED`, `VISITOR_CANCELLED` |

### Standardized Error Envelope (Non-Throwing Machine-Readable Failure)
Every local and bridge action returns a consistent JSON error object rather than throwing unhandled exceptions:
```json
{
  "ok": false,
  "error": "OUT_OF_ZONE",
  "message": "Dropoff zone 'Zone-Z' is outside Kestrel Express service coverage.",
  "retryable": false
}
```

---

## 6. Concrete Wire-Level Interaction Examples (Turn 1 & Turn 2)

### Turn 1 — Compact Peer Inquiry (100% Visible on 140-Char Consent Card)
```text
Quote: 2x Margherita, pickup Little Oven Downtown, dropoff Zone-B, ready 2026-12-01T18:00Z, no PII
```
*(98 characters — fits completely inside the reference runtime's 140-character consent card preview.)*

### Turn 1 — Bridge Read Response (`kestrel-express` → `little-oven`)
```json
{
  "ok": true,
  "serviceable": true,
  "quote_offer": {
    "quote_ref": "KES-Q-94A2",
    "courier": "https://kestrel-express.pages.dev/kestrel_delivery",
    "currency": "USD",
    "price_minor": 799,
    "eta_minutes": 25,
    "window": "2026-12-01T18:30:00Z",
    "valid_until": "2026-12-01T18:15:00Z",
    "constraints": ["no-hot-soup"]
  }
}
```

### Turn 2 — Write Window Launch (`order.request` → Reference-Only `order.receipt`)
```json
// Input to courier write window (zero visitor PII):
{
  "client_order_id": "550e8400-e29b-41d4-a716-446655440000",
  "quote_ref": "KES-Q-94A2",
  "expected_price_minor": 799,
  "currency": "USD",
  "pickup": "Little Oven - Downtown",
  "dropoff_zone": "Zone-B",
  "contact_mode": "visitor-types-in-window",
  "items": [{ "name": "Margherita", "qty": 2 }]
}

// Reference-only receipt returned after visitor types address/phone inside courier window & clicks Confirm:
{
  "ok": true,
  "order_receipt": {
    "order_ref": "KES-8821",
    "client_order_id": "550e8400-e29b-41d4-a716-446655440000",
    "status": "confirmed",
    "accepted_window": "2026-12-01T18:30:00Z",
    "courier_contact": "https://kestrel-express.pages.dev/?client_order_id=550e8400-e29b-41d4-a716-446655440000"
  }
}
```

---

## 7. Schema Versioning, Compatibility & Contract Testing

* **URI-Path Major Versioning:** Schemas use major-version URIs (`/schemas/v1/*.schema.json`). Additive optional fields are minor-compatible; renaming fields, tightening `required`, or changing types requires `/schemas/v2/`.
* **Automated Contract Verification in CI:**
  1. `build_network.mjs --check` validates all three manifests, resolved networks, flat HOCON `parameters`, `allowed_peers`, and `links.json` consent labels.
  2. Node contract tests validate every positive and negative fixture (missing required fields, wrong currency pattern, negative `price_minor`, PII-rejection checks, `PRICE_MISMATCH`, and `STALE_CART_VERSION`).
  3. Headless Chrome `C10`/`C11` assertions verify that zero visitor-typed contact details appear in any model request or returned `order_receipt`.
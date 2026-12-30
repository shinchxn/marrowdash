# Order-Envelope JSON Schemas (`/schemas/v1/`)

Canonical Draft 2020-12 Published Language for static multi-origin food-and-delivery coordination under Open Agentic Web MVP Profile 0.2.

## Schemas

| File | Direction | Purpose | Compatibility / Privacy Rule |
| :--- | :--- | :--- | :--- |
| [quote.request.schema.json](file:///d:/projects/marrowdash/schemas/v1/quote.request.schema.json) | Caller -> Courier (`read`) | Pickup, dropoff zone, `ready_at`, `window`, `items[]`, optional `notes` (`<= 120` chars) | Zero PII; `additionalProperties: false` |
| [quote.offer.schema.json](file:///d:/projects/marrowdash/schemas/v1/quote.offer.schema.json) | Courier -> Caller (`read`) | `quote_ref`, `courier` URI, `currency` (ISO-4217), integer `price_minor`, `eta_minutes`, `window`, `valid_until`, `constraints[]` | Tolerant Reader: omits `additionalProperties: false` for v1.x additive fields |
| [order.request.schema.json](file:///d:/projects/marrowdash/schemas/v1/order.request.schema.json) | Caller -> Courier (`write`) | Binds `client_order_id` (UUID v4), `quote_ref`, `expected_price_minor`, `currency`, `pickup`, `dropoff_zone`, `contact_mode: "visitor-types-in-window"`, `items[]` | `additionalProperties: false`; zero PII |
| [order.receipt.schema.json](file:///d:/projects/marrowdash/schemas/v1/order.receipt.schema.json) | Courier -> Caller (`write`) | Reference-only confirmation (`order_ref`, `client_order_id`, `status`, `accepted_window`, `courier_contact`) | **`additionalProperties: false`** blocks accidental PII leakage |
| [order.status.schema.json](file:///d:/projects/marrowdash/schemas/v1/order.status.schema.json) | Courier -> Caller (`read`) | `order_ref`, optional `client_order_id`, `state`, `as_of` | Tolerant Reader for v1.x additive fields |
| [hocon-parameters.json](file:///d:/projects/marrowdash/schemas/v1/hocon-parameters.json) | Neuro SAN HOCON | Flat `type: "object" + properties + required` parameter templates | Strictly flat Neuro SAN subset (no `additionalProperties`, `anyOf`, `oneOf`, or `$ref`) |

## Standardized Error Codes
All actions return non-throwing JSON envelopes (`{ ok: false, error, message, retryable: false }`):
- `INVALID_SCHEMA`, `PII_NOT_ALLOWED`, `OUT_OF_ZONE`, `CAPACITY_FULL`, `INVALID_WINDOW`
- `QUOTE_EXPIRED`, `PRICE_MISMATCH`, `VISITOR_CANCELLED`, `WINDOW_TIMEOUT` (`UnknownOutcome` — **0 auto-retries** per Spec §3.1)
- `STALE_CART_VERSION`, `UNKNOWN_ITEM_ID`, `INVALID_QTY`, `NOT_FOUND`, `ALREADY_DISPATCHED`

## Validation Commands
```bash
node --test "tests/contracts/*.test.mjs"
```


# Courier Onboarding Guide (< 1 Hour)

Any independent static website can join the MarrowDash Order-Envelope ecosystem in under an hour with zero backend servers or databases.

## Prerequisites
- Node.js 22+ (`node --version`)
- Static HTTPS hosting (GitHub Pages, Cloudflare Pages, Netlify, etc.)
- The MarrowDash repository cloned locally

## Step 1: Copy Runtime & Template (~10 min)
1. Copy `runtime/` **verbatim** into your site folder (`your-courier/runtime/`). Do not modify any file inside `runtime/` (`L8` byte-integrity rule).
2. Copy `templates/courier-partner.hocon` to `your-courier/<network>.hocon` and customize `site_name` and agent instructions.
3. Copy `sites/kestrel-express/agent-manifest.json` and `sites/kestrel-express/links.json`, updating `name`, `front_man`, `hocon`, and `brand`.

## Step 2: Implement Your Pure Domain & 4 Bridge Actions (~25 min)
Expose the exact 4 canonical bridge actions in `your-courier/bridge/bridge-actions.js`:
1. `get_delivery_quote` (`effect: "read"`, `availability: "bridge"`): Fold zone coverage check (`OUT_OF_ZONE`) and pricing into this single read so callers stay within the `L6` 1-call-per-peer-per-message budget. Return a `quote_offer` matching [quote.offer.schema.json](file:///d:/projects/marrowdash/schemas/v1/quote.offer.schema.json).
2. `request_delivery` (`effect: "irreversible"`, `availability: "bridge"`, `confirmsInWindow: true`): Verify `expected_price_minor`, `valid_until`, and deduplicate by `client_order_id` in your origin's `localStorage`. Collect visitor street address and phone **only inside your top-level window**, and return a reference-only `order_receipt` matching [order.receipt.schema.json](file:///d:/projects/marrowdash/schemas/v1/order.receipt.schema.json) (`additionalProperties: false`, zero PII).
3. `get_delivery_status` (`effect: "read"`, `availability: "bridge"`): Return `order.status` (`confirmed | in_transit | delivered | not_found`).
4. `cancel_delivery` (`effect: "irreversible"`, `availability: "bridge"`, `confirmsInWindow: true`): Cancel un-dispatched orders after visitor confirmation.

Also add `?client_order_id=...` lookup to your top-level `index.html` so callers recovering from `UnknownOutcome` (Spec §3.1) can verify order state in unpartitioned top-level storage.

## Step 3: Build & Validate (~10 min)
1. Build and validate your bundle:
   ```bash
   node scripts/build_network.mjs your-courier/<network>.hocon --manifest your-courier/agent-manifest.json --check
   ```
2. Run the contract suite (`CT-01`–`CT-10`) against your domain/bridge store:
   ```bash
   node --test "tests/contracts/*.test.mjs"
   ```
3. Serve locally on a distinct loopback hostname (`localhost` or `[::1]`) and verify with `check_partner.mjs`:
   ```bash
   node scripts/serve_site.mjs your-courier --port 8083 --open-as localhost
   node scripts/check_partner.mjs http://localhost:8083/<network> --origin http://127.0.0.1:8080
   ```

## Step 4: Configure Static Headers & Join (~10 min)
Ensure your CDN sends:
- `Access-Control-Allow-Origin: *` on `/agent-manifest.json`, `/*.network.json`, `/links.json`, and `/.well-known/*`
- `Content-Security-Policy: frame-ancestors 'self' <caller-origins>` (no `X-Frame-Options: DENY`) on `/bridge/*`
- `Cross-Origin-Opener-Policy: unsafe-none` on `/bridge/*`


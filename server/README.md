# gameofperfumes API (Node.js + Express)

Standalone Node.js backend for the gameofperfumes storefront. It powers the catalog,
journal, wearer quotes, olfactory survey, checkout, newsletter, accounts, product
reviews, order tracking, and an admin studio for managing products, orders, and reviews.
The React app talks to a normal HTTP API instead of Supabase.

It runs independently and does **not** modify the Lovable-managed `supabase/` or
`drizzle/` files.

## Requirements

- Node.js 18+ (tested on Node 23)

## Setup

```sh
cd server
npm install
cp .env.example .env   # then edit AUTH_SECRET
npm run dev            # tsx watch, http://localhost:4000
```

Production:

```sh
npm run build
npm start
```

Typecheck:

```sh
npm run typecheck
```

## Configuration

| Variable           | Default              | Purpose                                    |
| ------------------ | -------------------- | ------------------------------------------ |
| `PORT`             | `4000`               | HTTP port                                  |
| `CORS_ORIGIN`      | `*`                  | Allowed origin(s), comma separated         |
| `AUTH_SECRET`      | dev placeholder      | HMAC secret for auth tokens (change it)    |
| `TOKEN_TTL_SECONDS`| `604800` (7 days)    | Auth token lifetime                        |
| `DATA_FILE`        | `./data/db.json`     | JSON store for products, orders, users, reviews, subscribers |
| `ADMIN_EMAIL`      | `admin@gameofperfumes.com` | Seeded administrator email          |
| `ADMIN_PASSWORD`   | `admin12345`         | Seeded administrator password (change it) |
| `ADMIN_NAME`       | `Atelier Admin`      | Seeded administrator display name          |
| `OTP_TTL_SECONDS`  | `600`                | Login OTP lifetime                         |
| `OTP_DEV_CODE`     | unset                | Set to `false` to hide the OTP from API responses |
| `CLOUDINARY_CLOUD_NAME` | unset           | Cloudinary cloud name (enables product photo uploads) |
| `CLOUDINARY_API_KEY` | unset              | Cloudinary API key                         |
| `CLOUDINARY_API_SECRET` | unset           | Cloudinary API secret (server-side only)   |
| `CLOUDINARY_FOLDER` | `gameofperfumes/products` | Cloudinary folder for uploaded product photos |
| `TRUST_PROXY` | `false` | Trust `X-Forwarded-For` (set when behind a reverse proxy) |
| `RATE_LIMIT_DISABLED` | `false` | Bypass the rate limiter (load tests only) |
| `LOG_REQUESTS` | `true` | Log method, path, status and duration per request |

## Rate limiting & hardening

Sensitive endpoints use an in-memory fixed-window limiter keyed by client IP and route:
login (10/15 min), registration (10/hour), OTP request (5/15 min), OTP verify (10/15 min),
order creation (30/hour), order lookup/tracking (30/15 min), reviews (10/hour), newsletter
(5/hour) and admin uploads (30/hour). Over-limit requests return `429` with a `Retry-After`
header and `rate_limited` error code. State is per process; use a shared store if you run
multiple instances. Set `RATE_LIMIT_DISABLED=true` only for load tests.

Responses include `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`,
`Permissions-Policy` and (in production) HSTS. JSON bodies are capped at 1 MB except the
admin upload route, which accepts up to 16 MB and is parsed only after admin auth.

## Data & persistence

The five territories from `src/data/seed.ts` seed the product catalog on first run. After
that the catalog is mutable: products added, edited, published/drafted, or deleted in the
Admin Studio persist. Orders, users, reviews, and newsletter subscribers persist to the
JSON file configured by `DATA_FILE` (created automatically, git-ignored).

An administrator account is created on startup from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
Passwords are hashed with scrypt; auth uses HMAC-signed bearer tokens. No secrets are
stored in source.

## Admin studio

Sign in at `/account` with the admin credentials, then open `/admin` (or the **Admin**
link in the header) to:

- create, edit, publish/draft, and delete products and their details/pricing/notes;
- upload product photos to Cloudinary (signed uploads; the API secret never reaches the browser; replaced or removed photos are deleted from Cloudinary);
- update any order's status, carrier, and tracking number;
- remove reviews.

Product photos use `image_url` when set and fall back to the bundled `image_key` art
otherwise. Uploads require the `CLOUDINARY_*` variables above.

The default local account is `admin@gameofperfumes.com` / `admin12345`. Override it with
`ADMIN_EMAIL` and `ADMIN_PASSWORD` before deploying.

## OTP sign-in

Email OTP is supported alongside passwords. The API has no mail provider wired up, so in
development `POST /auth/otp/request` returns the 6-digit code as `code` (and logs it).
Set `OTP_DEV_CODE=false` to stop returning it once a mail provider is connected.

## Endpoints

Base URL: `http://localhost:4001/api`

### Health

- `GET /health` → `{ status, uptime }`

### Catalog

- `GET /territories?terrain=Coastal|Woodland|Mineral|Floral` → `Territory[]`
- `GET /territories/:slug` → `Territory`
- `GET /journal` → `JournalPost[]`
- `GET /journal/:slug` → `JournalPost`
- `GET /worn-quotes` → `WornQuote[]`

Only published products appear publicly; drafts are visible to admins.

### Storefront content

- `GET /site-content` → `SiteContent` (brand, announcements, navigation, terrain metadata,
  hero/category/deal copy, trust strip, footer columns, and commerce settings such as the
  free-shipping threshold and discovery-set price).

The storefront has no hard-coded marketing/card data; these sections are rendered from this
payload.

### Reviews

- `GET /products/:slug/reviews` → `{ reviews: Review[], summary }` where `summary` is
  `{ averageRating, totalReviews, distribution: { "1".."5": number } }`
- `POST /products/:slug/reviews` body
  `{ rating: 1-5, title, body, authorName?, email? }` → `{ review, summary }`

Signed-in users publish under their account name/email (send the bearer token).
Guests must include `authorName` and `email`.

### Survey

- `GET /survey` → `{ totalSteps, steps: SurveyStep[] }`
- `POST /survey/recommend` body `{ "answers": ["coast","wet-slate","skin-veil"] }`
  → `{ territory: Territory }`

Answers are validated against each step, then weighted to the closest territory.

### Orders

- `POST /orders` — create an order. Works for guests or signed-in users
  (send `Authorization: Bearer <token>` to attach it to the account). Pricing is
  always recomputed server-side from the catalog. Guest orders are linked to the
  account that owns the email, and signing up/signing in with that email claims any
  earlier guest orders, so they appear in order history.
- `POST /orders/lookup` body `{ orderNumber, email }` — guest order summary.
- `POST /orders/track` body `{ orderNumber, email }` — full tracking payload with
  `status`, `statusHistory[{ status, at, note }]`, `carrier`, `trackingNumber`,
  `estimatedDelivery`, items, totals, and shipping address.
- `GET /orders/me` (auth) — order history for the signed-in user.
- `GET /orders/:orderNumber` (auth, owner or admin) — a single order.

Order statuses: `Confirmed`, `Processing`, `Packed`, `Shipped`, `Out for delivery`,
`Delivered`, `Cancelled`.

Create-order body:

```json
{
  "email": "ada@example.com",
  "fullName": "Ada Lovelace",
  "line1": "1 Stone Road",
  "line2": "",
  "city": "Pune",
  "region": "MH",
  "postalCode": "411001",
  "country": "India",
  "items": [
    { "slug": "malabar-salt", "size": "50ml", "quantity": 1 },
    { "slug": "discovery-set", "size": "5x5ml", "quantity": 1 }
  ]
}
```

Valid sizes: `50ml`, `100ml`, `5ml`, `5x5ml`. `5x5ml` is only valid for the
`discovery-set` SKU. Shipping is free on subtotals `>= 18000` cents, otherwise
`1500` cents.

### Newsletter

- `POST /newsletter` body `{ "email": "..." }`
  → `{ subscribed: true, alreadyRegistered: boolean }`

### Auth

- `POST /auth/register` body `{ email, password, fullName? }`
  → `{ token, user }`
- `POST /auth/login` body `{ email, password }` → `{ token, user }`
- `POST /auth/otp/request` body `{ email }` → `{ sent, expiresInSeconds, code? }`
- `POST /auth/otp/verify` body `{ email, code, fullName? }` → `{ token, user }`
  (creates the account if it does not exist)
- `GET /auth/me` (auth) → `{ user }`

`user.role` is `customer` or `admin`. Send the token as `Authorization: Bearer <token>`.

### Admin (all require an admin token)

- `GET /admin/summary` → counts and non-cancelled revenue
- `GET /admin/products` → all products including drafts
- `POST /admin/products` → create a product
- `PATCH /admin/products/:slug` → update a product (partial body allowed)
- `DELETE /admin/products/:slug` → delete a product
- `POST /admin/uploads/product-image` body `{ dataUrl }` → `{ url, publicId, width, height }`
  (signed Cloudinary upload; `dataUrl` is a base64 image data URL, max 8 MB decoded)
- `GET /admin/orders` → all orders
- `PATCH /admin/orders/:orderNumber` body
  `{ status, note?, trackingNumber?, carrier? }` → appends to the tracking timeline
- `GET /admin/reviews` → all reviews
- `DELETE /admin/reviews/:id` → delete a review

Product create body fields: `name`, `terrain_type`, `one_liner`, `price_50ml_cents`,
`price_100ml_cents`, `price_sample_cents` are required; `slug` (derived from name if
omitted), `story`, `perfumer_note`, `coordinates`, `elevation_range`, `concentration`,
`batch_number`, `maceration_weeks`, `harvest_season`, `topo_seed`, `image_key`,
`image_url`, `image_public_id`, `top_notes`/`heart_notes`/`base_notes`
(`{ name, percentage, origin }[]`), `sort_order`, and `is_active` are optional. Send
`image_url: ""` to remove a custom photo and fall back to `image_key`.

## Response conventions

- Success: JSON payload (`201` on create).
- Errors: `{ "error": { "message", "code", "details"? } }`.
- Validation errors return `400` with per-field `details`.

## Example requests (PowerShell)

```powershell
Invoke-RestMethod http://localhost:4001/api/territories

Invoke-RestMethod http://localhost:4001/api/orders -Method Post -ContentType application/json `
  -Body '{"email":"ada@example.com","fullName":"Ada Lovelace","line1":"1 Stone Road","city":"Pune","region":"MH","postalCode":"411001","country":"India","items":[{"slug":"malabar-salt","size":"50ml","quantity":1}]}'
```

## Frontend integration

The frontend is already wired to this API:

- `src/lib/apiRoutes.ts` — single registry of every API endpoint (static paths + builders).
- `src/lib/apiConnector.ts` — the one network client (`get`/`post`/`patch`/`delete`/`blob`) all
  frontend calls go through.
- `src/lib/api.ts` — axios instance + bearer-token storage (`VITE_API_BASE_URL`, default
  `http://localhost:4001`; endpoint paths include the `/api` prefix).
- `src/lib/content.ts` — backend-driven storefront content/settings (`useSiteContent`).
- `src/lib/catalog.ts` — territories, journal, worn-quote, and survey-step queries call the API.
- `src/lib/orders.functions.ts` — `submitOrder` and `subscribeNewsletter` now POST here.
- `src/lib/commerce.ts` — reviews, tracking, admin, and OTP request calls.
- `src/hooks/useAuth.tsx` — email/password and email-OTP auth via `/auth/*`.
- `src/routes/account.tsx` — password/OTP sign-in, role badge, order history, track links.
- `src/routes/atlas.$slug.tsx` + `src/components/ProductReviews.tsx` — review summary,
  list, and submission form on each product.
- `src/routes/track.tsx` — public order tracking with status timeline.
- `src/routes/admin.tsx` — admin studio for products, orders, and reviews.
- `src/start.ts` — Supabase auth middleware removed.

To point at a different API host, set this in the frontend `.env`:

```sh
VITE_API_BASE_URL=http://localhost:4001
```

Run the API and the frontend together: `cd server && npm run dev` in one terminal and
`npm run dev` in the project root in another.

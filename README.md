# Restaurant ordering app

This repository contains an Expo customer app, an admin dashboard route, and a Supabase backend for one restaurant. The backend uses Supabase Auth, Postgres/RLS, Storage and Edge Functions. Paystack is configured for ZAR. Do not put service role or Paystack secret keys in the app or commit them.

## Local backend setup

Install Docker Desktop and the Supabase CLI first. On Windows, install Docker Desktop, then in the repository run `npm install --save-dev supabase` to add the CLI locally (the CLI is not currently installed in this workspace). Start Docker, then from the repository root:

```sh
npm install
npx supabase --workdir backend start
npx supabase --workdir backend status -o env
npm run db:reset
```

`db:reset` recreates the local database, applies migrations in order and loads `backend/seed.sql`. The seed creates one restaurant, six categories, 15 menu items and sample option groups/options.

Copy `.env.test.example` to `.env.test.local`. Fill `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` using the **local** values printed by `npx supabase --workdir backend status -o env`. Keep the fake local Paystack values from the example for webhook tests. The test runner refuses non-loopback Supabase URLs and never loads `.env` or any production secret file. The Supabase CLI uses `--workdir backend` because its project configuration lives in `backend/`.

## Google sign-in

The app uses Supabase Auth OAuth with PKCE. The app opens the Supabase authorization URL in an Expo AuthSession browser and exchanges the returned `code` with `exchangeCodeForSession`. Expo Go uses its development URL; a built app returns to `reactnativerestaurantapp://auth/callback`. The cart and pending checkout intent are persisted locally while the browser is open. SDK 58's `expo-linking` exposes `createURL` for building this redirect (rather than `makeRedirectUri`).

For local Supabase, put `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from a Google **Web application** OAuth client into the ignored `backend/.env` file. The example variable names are in [backend/.env.example](backend/.env.example); do not put the client secret in an `EXPO_PUBLIC_` variable or app config. After editing `backend/config.toml` or the provider credentials, restart the local stack:

```powershell
npx supabase --workdir backend stop
npx supabase --workdir backend start
```

In Supabase Auth's allowed redirect URLs, allow the Expo Go callback pattern `exp://**/--/auth/callback` (or the exact URL printed by the active Expo development server, such as `exp://192.168.1.20:8081/--/auth/callback`) and the built-app callback `reactnativerestaurantapp://auth/callback`. The Expo Go host/port can change; the app constructs it with `Linking.createURL`.

Google Cloud and Supabase setup:

1. Create or choose a Google Cloud project. Configure the OAuth consent screen as External and add your Google account as a test user while testing.
2. Create an OAuth client ID with application type **Web application**.
3. Add the authorized redirect URI `http://127.0.0.1:54321/auth/v1/callback` for local Supabase. For hosted Supabase use `https://<project-ref>.supabase.co/auth/v1/callback`.
4. Put the client ID and secret in ignored `backend/.env` for local testing, or enter them in the hosted Supabase dashboard under **Authentication → Providers → Google**.
5. Add the app callbacks above to Supabase's allowed redirect URLs.

If Google reports `redirect_uri_mismatch`, make the Google authorized URI match the Supabase provider callback exactly (not the app callback). If it says `access blocked: app not verified`, keep the consent screen in Testing and add your account as a test user; production use requires Google's verification. If the browser returns to the app but no session is created, confirm the app callback is in Supabase's allowlist and that the app is using the PKCE callback code; restart local Supabase after provider configuration changes.

Supabase automatically links a Google identity to an existing account when the email matches. The user sees the usual Google account picker/consent, then returns signed into the existing profile—there is no separate merge prompt. A customer stays a customer; an account whose exact profile email was promoted to admin gets the admin route. New Google profiles are customers and must complete delivery/contact fields before checkout.

The user can browse and build a cart without signing in. Checkout prompts for sign-in; checkout intent and cart survive the OAuth browser round-trip/restart. Incomplete profiles are routed through **Complete your profile** before payment. Adding/saving a card is optional; the user can enter a new card in Paystack checkout.

The local SQL regression test is [backend/tests/google_profile_and_checkout.sql](backend/tests/google_profile_and_checkout.sql). After the database is running and reset, run `npm run test:backend-google` to verify Google metadata handling and the `place_order` completeness gate.

In another terminal run local Edge Functions:

```sh
npm run functions:serve
```

Then run the authenticated API suite:

```sh
npm run test:backend
```

The suite creates confirmed test identities with the local Auth Admin API, signs in through the local password grant, reports each assertion as PASS/FAIL, and cleans up users/orders/cards in `finally`. Tests that require the Edge Functions server (foreign-card rejection and webhook signature/idempotency) need `functions:serve` running. Do not use hosted project keys. Docker and the Supabase CLI are required; without them the suite cannot be run against a database.

## Create and manage admin accounts

Admin accounts are operator-provisioned; public signup always creates a customer. There is no admin signup or invite route. The signup trigger does not read `role` from metadata, and authenticated users cannot update `profiles.role`. The app uses the same `/login` page for admins and customers.

For local development, the provisioner reads the ignored repository-root `.env.admin.local` file. The template is [backend/.env.example](backend/.env.example); this repository's Supabase CLI project lives in `backend/`. Do not overwrite an existing `.env.admin.local` with the template. If you need a new file, run this from PowerShell:

```powershell
if (!(Test-Path .env.admin.local)) { Copy-Item backend/.env.example .env.admin.local }
```

Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (at least 12 characters), `ADMIN_NAME`, `ADMIN_SURNAME`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env.admin.local`. Use only the local URL and service-role key from `npx supabase --workdir backend status -o env`. The service-role key is read only by `scripts/create-admin.mjs`; it must never be copied into an app environment or committed. Then run:

```powershell
npm run admin:create
```

The script confirms the email with Supabase Auth's Admin API, creates or updates the profile as `admin`, and reuses an existing Auth user on repeat runs. For an existing user, `ADMIN_PASSWORD` may be omitted to keep the current password; if supplied, it resets the password. Passwords are never printed unless `--show-password` is explicitly passed. The script refuses non-local URLs by default. Only for a deliberate hosted operation, inspect the target and use `npm run admin:create -- --allow-remote`; it prints a warning before changing that project. Prefer the hosted project's SQL editor for one-off role changes, and never keep hosted service-role credentials in the app.

Manual alternative: in Supabase Studio, open **Authentication → Users → Add user**, enter the admin email and password, and tick **Auto Confirm User**. Then run this in the SQL editor for that same project, replacing the email:

```sql
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users
  where lower(email) = lower('admin@example.com')
);
```

To demote an account, run the same update with `role = 'customer'`. To remove an account, delete it through **Authentication → Users** in Studio or the Auth Admin API; deleting the Auth user cascades to its profile. For a hosted project, use a trusted operator session with MFA and verify the project URL before changing roles.

After provisioning, sign in at the normal `/login` page; web admins go to the dashboard. On native, the app offers a link to the web dashboard. To create a local admin after `npm run db:reset`, run `npm run admin:create` again; no password is seeded in SQL or app code.

Customer and admin app calls share a typed Supabase endpoint layer in `src/api/index.ts`; the endpoint inventory and role matrix are in [docs/ENDPOINTS.md](docs/ENDPOINTS.md). The admin screens no longer call a separate `/api` server. Apply `backend/migrations/202612150005_admin_endpoint_support.sql` after the existing analytics migration to add customer listing, analytics summary, guarded category deletion, restaurant logo storage, and Auth email/profile sync.

To inspect local tables, open Supabase Studio at `http://127.0.0.1:54323`. Stop the stack with `npx supabase --workdir backend stop`.

## Paystack local and hosted setup

For production/staging, set `PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET`, and optional `PAYSTACK_CALLBACK_URL` with Supabase secrets (or the project dashboard). The webhook signing secret is generated in Paystack under Developers → API configuration. The endpoint is `https://<project-ref>.supabase.co/functions/v1/paystack-webhook`. For a local stack, use only fake/test credentials in the ignored `.env.test.local` file. Do not copy production keys there.

For a local Paystack webhook delivery experiment, expose only the local webhook endpoint with a tunnel, for example `ngrok http 54321`, then configure Paystack's test webhook URL to `https://<tunnel-host>/functions/v1/paystack-webhook`. This manual tunnel step is not needed by the authenticated test script and is not run automatically.

For hosted deployment, apply the reviewed migration set and seed strategy to the intended project, set secrets via `npx supabase --workdir backend secrets set`, deploy functions with `npx supabase --workdir backend functions deploy <function-name>`, and configure the Paystack test webhook URL. This repository work does not deploy to a hosted project.

## Data model

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : has
  PROFILES ||--o{ PAYMENT_METHODS : saves
  PROFILES ||--o{ ORDERS : places
  RESTAURANT_INFO ||--o{ ORDERS : configures
  CATEGORIES ||--o{ FOOD_ITEMS : groups
  FOOD_ITEMS ||--o{ FOOD_OPTION_GROUPS : offers
  FOOD_OPTION_GROUPS ||--o{ FOOD_OPTIONS : contains
  ORDERS ||--|{ ORDER_ITEMS : snapshots
  ORDERS ||--o| PAYMENT_TRANSACTIONS : paid_by
  ORDERS ||--o{ ORDER_STATUS_HISTORY : records
  PAYMENT_TRANSACTIONS ||--o{ PAYMENT_WEBHOOK_EVENTS : receives
```

Auth user deletion sets `orders.customer_id` to NULL but preserves customer name, surname, phone, item, option and price snapshots for order history. Card rows contain provider authorization tokens and masked display fields only; never a full PAN or CVV.

## Backend API reference

All database tables are in `public`. RLS is enabled; service-role access is limited to Edge Functions and local test setup. Supabase Auth uses email/password sessions. `is_admin()` reads the trusted profile role; signup metadata cannot set it.

| Table | Purpose | Client access |
|---|---|---|
| `profiles` | Auth-linked customer/admin profile and contact snapshots | Signed-in user reads own; may update name, surname, contact number and address. Admin role is not client-writable. |
| `payment_methods` | Provider authorization token plus masked card metadata | User reads masked columns, changes default through RPC, deletes own. Insert/token is Edge Function only. |
| `restaurant_info` | Singleton restaurant settings, open state, currency and delivery fee | Public reads open restaurant; admins manage. |
| `categories` | Menu groups | Public reads active; admins manage. |
| `food_items` | Menu items/prices/images/availability | Public reads available; admins manage. |
| `food_option_groups` | Per-item required/optional option rules and selection bounds | Public reads groups for available food; admins manage. |
| `food_options` | Option names and server-priced extras/sides | Public reads available options; admins manage. |
| `orders` | Order lifecycle, customer snapshots, totals and idempotency key | Customer reads own, admin reads all. No client insert or direct update. |
| `order_items` | Immutable item, option, category and price snapshots | Customer reads own, admin reads all. No client insert/update. |
| `payment_transactions` | Paystack reference, amount, status, checkout link and optional saved-card relation | Customer reads own transaction; server updates only. |
| `order_status_history` | Status transition audit trail | Customer reads own, admin reads all; trigger writes. |
| `payment_webhook_events` | Webhook event deduplication ledger | No client access; service role only. |

| RPC / function | Inputs → output | Caller |
|---|---|---|
| `is_admin()` | none → boolean | Authenticated/anon safe helper |
| `place_order(p_items,p_idempotency_key,p_fulfillment_type,p_delivery_address,p_notes)` | JSON item list → order id/number and server totals | Signed-in customer |
| `set_default_payment_method(p_payment_method_id)` | card UUID → void | Signed-in owner |
| `cancel_my_order(p_order_id)` | order UUID → void | Owner, only pending/unpaid |
| `admin_update_order_status(p_order_id,p_status)` | order UUID/status → void | Admin; validates allowed lifecycle and paid cancellation |
| `mark_order_payment(p_order_id,p_provider_reference,p_status,p_amount,p_currency)` | verified payment fields → void | Service role only |
| `admin_sales_per_day(p_days)` | 1–90 days → date/revenue rows | Admin only; non-admin gets no rows; Johannesburg calendar |
| `admin_orders_per_day(p_days)` | 1–90 days → date/count rows | Admin only; non-admin gets no rows |
| `admin_best_selling_items(p_days,p_limit)` | range/limit → item/count rows | Admin only; non-admin gets no rows |
| `admin_revenue_by_category(p_days)` | days → category/revenue rows | Admin only; non-admin gets no rows; successful payments only |
| `admin_orders_by_status()` | none → status/count rows | Admin only; non-admin gets no rows |
| `create_profile_for_new_user()` | Auth trigger → profile row | Auth trigger only |
| `set_updated_at()` / `enforce_order_status_transition()` / `prevent_restaurant_singleton_delete()` | trigger inputs → updated record or guarded deletion | Database triggers only |

| Edge Function | Input → output | Caller |
|---|---|---|
| `paystack-initialize` | `{order_id,payment_method_id?,idempotency_key?}` → checkout URL or charge result | Signed-in owner of order |
| `paystack-verify` | `{reference}` → verified provider status | Signed-in owner of transaction |
| `paystack-webhook` | Paystack signed raw event → acknowledgement | Paystack; signature required |
| `paystack-add-card` | `{reference,set_default?}` → masked saved card | Signed-in owner with verified successful charge |
| `delete-my-account` | no body → `{deleted:true}` | Signed-in user; preserves order snapshots |

Paystack initializes/charges on the server, compares amount in minor units and currency, verifies success with Paystack before marking paid, and deduplicates webhook event IDs. The webhook uses the timestamped `Paystack-Signature` when configured and supports legacy `x-paystack-signature` while the secret key is active. Card data is never accepted from the client.

## Auth abuse and account notes

Use Supabase Auth's configured email/password rate limits and CAPTCHA/abuse controls for public sign-up, keep local and hosted rate limits aligned, and do not expose service-role credentials. The test suite creates disposable confirmed accounts only in the local stack. Email changes should use the Supabase Auth update-user flow and its verification policy, not a direct profile email update. Sign-out is handled by the Auth client; account deletion is an explicit Edge Function.

## Project scripts

- `npm run db:reset` — local destructive reset/reseed; never points at hosted project.
- `npm run admin:create` — create or update an operator-managed admin from ignored `.env.admin.local`; refuses remote Supabase URLs unless explicitly allowed.
- `npm run test:admin-script` — unit tests for provisioner behavior and remote-target protection.
- `npm run test:auth` — auth routing, mocked Google OAuth outcomes, and Complete Profile validation tests.
- `npm run test:backend-google` — local SQL regression test for Google profile creation and the order completeness gate.
- `npm run functions:serve` — serve functions using ignored local test env file.
- `npm run test:backend` — local authenticated tests for signup role isolation, admin provisioning/idempotency, customer denials, and demotion, plus the existing backend checks.

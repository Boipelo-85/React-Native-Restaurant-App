# Supabase setup

The admin backend uses Supabase Auth, Postgres, Storage, and Row Level Security (RLS). The app uses only the project URL and publishable key; never put a Supabase secret/service-role key in `EXPO_PUBLIC_*`, app config, or client code.

## Connect a Supabase project

1. Create a Supabase project in the region you want to use.
2. Copy the project URL and publishable key into a local `.env.local` using `.env.example` as the template. `.env.local` is ignored by Git.
3. Apply `supabase/migrations/202612080001_restaurant_admin.sql` using the Supabase SQL Editor or Supabase CLI.
4. Invite the first administrator account from Supabase Auth, then promote that exact account from SQL Editor:

   ```sql
   update public.profiles
   set role = 'admin'
   where email = 'the-invited-admin@example.com';
   ```

5. Restart Expo after setting environment variables.

The migration creates profiles, a single restaurant profile, categories, menu items, orders, order item snapshots, payments, and an append-only order status history. It adds admin-only management policies, public read access for active catalog content, and a `menu-images` Storage bucket whose writes are admin-only. Dashboard functions return paid revenue, order counts, daily revenue, and popular items in the restaurant's configured timezone.

New accounts receive the `customer` role. Only a trusted database operator can assign `admin`; users cannot change their own role. Customer order creation and payment writes are intentionally withheld until server-side price validation and payment processing are implemented.

## Admin endpoint flow

The client uses the Supabase API over HTTPS with the signed-in user's access token:

- **Sign in:** Supabase Auth password grant (`POST /auth/v1/token?grant_type=password`), called through `supabase.auth.signInWithPassword`.
- **Verify admin:** read only the signed-in user's `profiles.role`; the `is_admin()` Postgres function and RLS policies independently enforce authorization on protected data.
- **Load restaurant:** `GET /rest/v1/restaurants?select=*&limit=1`.
- **Create or edit restaurant:** upsert against the unique `singleton` key at `/rest/v1/restaurants?on_conflict=singleton`; the database returns the saved row. Only an authenticated admin can do this.

These are Supabase's generated Auth and PostgREST endpoints, not a custom password endpoint. Password verification stays with Supabase Auth; the client never receives a database secret key.

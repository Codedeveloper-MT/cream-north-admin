# Cream North Owner Dashboard

The owner portal uses Supabase Auth for email/password sign-in and reads staff, menu, sales, and booking records through the authenticated Supabase client. Row-level security remains enabled; the browser uses only the Supabase publishable key.

## Configure Supabase

Set these public values in `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Keep the Supabase service-role key and payment-provider secrets server-only. Never prefix them with `NEXT_PUBLIC_` or import them into client components.

The owner must have a Supabase Auth account and a matching `profiles` row whose `id` is the Auth user ID and whose `role` is `owner` or `admin`. Account creation is intentionally not exposed in the portal.

Allow the app’s reset-password callback in Supabase Auth URL configuration, for example `http://localhost:3000/reset-password` for local development and the corresponding production URL.

Apply each migration in `supabase/migrations/` once, in timestamp order, using the Supabase SQL Editor. If the staff migration was already applied, apply only the newer profile grant migration. Its grant allows authenticated users to query `profiles`; the existing own-profile RLS policy still limits visible rows. The staff migration allows active admins, as determined by `is_active_staff_admin()`, to read staff rows; it does not grant writes or bypass RLS.

## Run locally

```bash
npm install
npm run dev
```

Run `npm run lint` and `npm run build -- --webpack` to validate changes on Windows.

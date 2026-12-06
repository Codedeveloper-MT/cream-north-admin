# Cream North Owner Dashboard

The owner portal uses Supabase Auth for email/password sign-in and reads staff, orders, price requests, and booking records through the authenticated Supabase client. Menu items load through the owner-verified `/api/owner/menu` endpoint so browser row-level security policies cannot silently hide them. The Orders page shows customer orders; Sales includes staff-created specials and menu price requests. Approving a menu item also sets it available to customers; rejecting it marks it unavailable. Owners can approve or reject specials, price requests, and bookings waiting for approval. Booking approval moves the customer workflow to `waiting_call`; rejection moves it to `cancelled`. Approving a price request atomically updates the menu price and sale details. Owners can create and edit staff records, set an optional new password, disable logins, and remove staff from the roster while retaining their linked account and historical records. Reports load all records in pages, support date and status filters, and can be printed or saved to PDF. Row-level security remains enabled; the browser uses only the Supabase publishable key.

## Configure Supabase

Set these public values in `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Keep the Supabase service-role key and payment-provider secrets server-only. Never prefix them with `NEXT_PUBLIC_` or import them into client components.

The owner must have a Supabase Auth account and a matching `profiles` row whose `id` is the Auth user ID and whose `role` is `owner` or `admin`. Account creation is intentionally not exposed in the portal.

Allow the app’s reset-password callback in Supabase Auth URL configuration, for example `http://localhost:3000/reset-password` for local development and the corresponding production URL.

Run the reviewed migrations in `supabase/migrations/` using the Supabase SQL Editor. To fix profile reads and enable the required staff address field, run `20261206081500_profiles_read_and_staff_address.sql`. It grants the browser `SELECT` on owner-read tables, grants the server-only `service_role` the specific profile/staff/menu/booking operations used by the API, and adds `staff_profiles.address`. To load and approve menu price requests in Sales, also run `20261206163000_booking_and_price_request_reviews.sql`. To allow the owner API to remove staff roster rows, run `20261206164500_owner_staff_deletion.sql`. To normalize legacy booking review statuses (so approved bookings use the customer workflow's `waiting_call` value), run `20261206170000_normalize_legacy_booking_review_statuses.sql`. RLS remains enabled and still controls authenticated users' rows.

Do not run `20261205205000_grant_authenticated_profile_read.sql`: it contains legacy account creation and password-reset SQL in addition to the profile grant. Do not use a bulk migration push until that legacy migration has been reviewed. The owner business-data migration lets authenticated users whose `profiles.role` is `owner` or `admin` read staff profiles, customer orders, order items, menu items, and bookings. It does not grant writes or bypass RLS. The staff migration also allows active admins, as determined by `is_active_staff_admin()`, to read staff rows.

Owner-only endpoints verify the caller's Supabase access token and owner/admin role before using `SUPABASE_SERVICE_ROLE_KEY`; that key must remain server-only. Saving a staff member requires a password and creates a linked Supabase Auth account without sending an email. The owner can edit the staff login email, required address, and optionally set a new password; email edits update Supabase Auth and the related database profiles. Disabling a staff member keeps the record and bans that Auth user; removing a staff member bans the login and deletes only the `staff_profiles` row, retaining the linked account for historical references. “Disable all staff” only affects rows in `staff_profiles`. Dashboard and report reads paginate staff, orders, order items, menu items, price requests, and bookings so reports are not limited to the latest 500 records.

## Run locally

```bash
npm install
npm run dev
```

Run `npm run lint` and `npm run build -- --webpack` to validate changes on Windows.

Dashboard and authentication UI components live under `components/`; Supabase dashboard queries and row formatting live in `services/owner-dashboard-data.ts`, with shared dashboard types in `lib/owner-dashboard/types.ts`.

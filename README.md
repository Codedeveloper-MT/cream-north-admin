# Cream North Owner Dashboard

Cream North Owner Dashboard is a private restaurant management portal for Cream North owners and administrators. It provides a central workspace for monitoring restaurant operations and reviewing data maintained in Supabase.

The dashboard is designed for:

- viewing the current restaurant overview and weekly order performance;
- managing staff accounts and access;
- monitoring customer orders and payments;
- reviewing menu items, sales, specials, and price requests;
- managing customer bookings and approval workflows;
- creating paginated reports that can be exported or printed.

## Features

- Owner and administrator authentication with Supabase Auth
- Password reset flow for authorized accounts
- Staff creation, editing, activation, disabling, and removal
- Staff login management through server-verified owner APIs
- Customer order and order-item reports
- Menu publishing and availability controls
- Approval or rejection of menu items, specials, and price requests
- Booking approval with customer workflow status updates
- Date and status filters, search, CSV export, and print/PDF reports
- Row-level security for protected Supabase data
- Paginated loading for large staff, order, menu, request, and booking datasets

## Technology

- Next.js 16 and React 19
- TypeScript
- Supabase Auth, database, and Row Level Security
- Tailwind CSS
- Supabase migrations for schema and access-control changes

## Application structure

- `app/` - Next.js pages and server route handlers
- `components/owner-dashboard/` - authentication and dashboard UI
- `services/owner-dashboard-data.ts` - Supabase queries and dashboard formatting
- `lib/owner-dashboard/` - shared dashboard types
- `lib/supabase/` - Supabase client and generated database types
- `app/api/owner/` - owner-verified server API endpoints
- `supabase/migrations/` - database schema, policies, and security migrations

## Prerequisites

- Node.js and npm
- A Supabase project
- An owner or administrator account with a matching `profiles` row

## Environment configuration

Create `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

For owner-only API mutations, also configure this server-side value:

```env
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Keep `SUPABASE_SERVICE_ROLE_KEY` server-only. Never prefix it with `NEXT_PUBLIC_`, expose it to client components, or commit it to source control.

The owner account must exist in Supabase Auth and have a matching `profiles` row where:

- `id` is the Auth user ID;
- `role` is `owner` or `admin`.

Account creation is not exposed in the dashboard.

## Supabase setup

Run the reviewed migrations in `supabase/migrations/` using the Supabase SQL Editor. Apply them in filename order. Relevant migrations cover profile reads, staff data and addresses, owner access to business records, booking and price-request reviews, staff removal, and legacy booking status normalization.

Do not run `20261205205000_grant_authenticated_profile_read.sql` until it has been reviewed: it contains legacy account creation and password-reset SQL in addition to a profile grant.

Before bulk migration pushes or deployments, confirm that:

- the required profile, staff, menu, booking, order, and review migrations have been applied;
- Row Level Security remains enabled;
- owner and administrator access policies match the account roles;
- the reset-password callback is registered in Supabase Auth.

Example local callback:

```text
http://localhost:3000/reset-password
```

Use the corresponding production URL in deployed environments.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Validation

```bash
npm run lint
npm run build -- --webpack
```

## Security behavior

The browser uses the Supabase publishable key and authenticated session. Owner-only API endpoints verify the caller's access token and owner or administrator role before using the service-role key for privileged operations.

The dashboard retains staff history where required: disabling a staff account deactivates login access, while removing a staff roster row blocks the login and retains historical database references.

Owner email
owner1@creamnorth.com
Password
Forgot password?
Mp1l03n#l3

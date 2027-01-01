# Amara Resort & Hotel

A fictional El Nido hotel built with Next.js, React and PostgreSQL. Use sample information only. Photos are illustrative. See photos.txt for the [Unsplash](https://unsplash.com/license) sources.

## Run locally

Use Node 26 and npm. Run `npm ci` on a fresh checkout. Set ADMIN_PASSWORD to a long random value in .env.local. Staff access is disabled if omitted. Run `npm run dev` and open http://localhost:3000. For a production preview use `npm run build` followed by `npm start`. Run only one server against the local .hotel directory at a time. It stores bookings and contact details on disk using PGlite. Keep it private.

## Try it

Choose dates and a party size. Each listing represents one physical room. Availability refreshes every 20 seconds and after edits. Checkout dates are exclusive, so another guest can arrive on the same date. Manila dates apply. Reservations lock in the displayed nightly rate. Save the confirmation reference and email for My booking. Guests can cancel pending requests. Once confirmed, only staff can cancel before check-in. Staff mark guests as checked in during their stay. Checked-in and ended stays cannot be cancelled. No emails or charges are sent.

Open Staff access in the footer. Sign in with ADMIN_PASSWORD to inspect reservations, change rates, block dates and release bookings or blocks. The dashboard shows occupied rooms today and the total value of all uncancelled bookings across all dates, including past stays. This is not payment reporting.

Run `npm test` for isolated in-memory booking and access checks. With the site running on port 3000 and Chrome installed, run `node preview.mjs` for responsive captures and a checkout smoke test.

## Connect Supabase

1. Create or choose a Supabase project and run schema.sql in its SQL editor as the database owner. It creates a private amara schema with three rooms and overlap protection.
2. Set DATABASE_URL in .env.local or your host's server environment to the project's Postgres connection URI from Connect. Use the schema owner and URL-encode the password. Use the transaction pooler for serverless hosting. Keep both environment variables server-only.
3. Restart and check room availability. Local data stays local. This switch starts with the remote database's inventory. No automatic data migration is performed.

Before public use, replace the shared staff password with individual staff authentication, add request throttling and abuse controls, configure backups and privacy terms, and replace the fictional contact information and stock photos. Use a hosted database for multi-instance deployments. Never commit .env.local or .hotel.


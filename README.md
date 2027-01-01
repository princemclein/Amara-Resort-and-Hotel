# Amara Resort & Hotel

A fictional El Nido hotel built with Next.js, React and PostgreSQL. Use sample information only. Photos are illustrative. See photos.txt for the [Unsplash](https://unsplash.com/license) sources.

## Run locally

Use Node 26 and npm. Run `npm ci` on a fresh checkout. Run `npm run dev` and open http://localhost:3000. For a production preview use `npm run build` followed by `npm start`. Without a database URL the local guest demo uses PGlite in .hotel and staff access stays disabled. Run only one server against the local .hotel directory at a time. Keep it private.

## Try it

Choose dates and a party size. Each listing represents one physical room. Availability refreshes every 20 seconds and after edits. Checkout dates are exclusive, so another guest can arrive on the same date. Manila dates apply. Reservations lock in the displayed nightly rate. Save the confirmation reference and email for My booking. Guests can cancel pending requests. Once confirmed, only staff can cancel before check-in. Staff mark guests as checked in during their stay. Checked-in and ended stays cannot be cancelled. No emails or charges are sent.

Open Staff access in the footer. Enter your approved email and password. On first use scan the QR code with an authenticator app, then enter its six-digit code. Confirmed bookings contribute to booked value. Only checked-in guests count toward occupancy.

Run `npm test` for isolated in-memory booking and access checks. With the site running on port 3000 and Chrome installed, run `node preview.mjs` for responsive captures and a checkout smoke test.

## Connect Supabase

1. Create or choose a Supabase project and run schema.sql in its SQL editor as the database owner. It creates a private amara schema with three rooms and overlap protection.
2. Use a dedicated amara_app login with USAGE on amara, SELECT on rooms and stays, INSERT on stays and UPDATE only on rooms.rate and stays.confirmed, checked_in and cancelled. Add RLS policies for that role. Run staff.sql and then staff-grants.sql once as owner. Set DATABASE_URL to the Supabase transaction pooler URI with username amara_app.PROJECT_REF and a URL-encoded password. Set SUPABASE_PUBLISHABLE_KEY for the same project. Use server environment variables only.
3. Restart and check room availability. Local data stays local. This switch starts with the remote database's inventory. No automatic data migration is performed.

## Staff access

Create a confirmed email/password account in Supabase Auth. In the SQL editor grant access with `insert into amara.staff(user_id) values ('USER_UUID');` using the exact Auth user UUID. To revoke access and invalidate all sessions immediately use `delete from amara.staff where user_id='USER_UUID';`. Revoke access before resetting a lost authenticator or responding to suspected compromise. Verify the employee's identity before restoring access.

Each login requires TOTP. A challenge expires in five minutes. Sessions expire after 15 minutes without a staff request or eight hours total. Closing the panel signs out. The server limits password attempts per email and verification attempts per challenge to five per 15-minute window. A source can make 20 sign-in or verification requests per window. Successful verification clears the account and challenge counters. The source bucket uses Vercel's forwarded client IP in production and a shared bucket locally.

Review `select * from amara.login_events order by happened_at desc limit 100;` in Supabase SQL Editor. Events contain a time, outcome, hashed source and user UUID when available. Set an audit retention policy before processing real guest data. The app role can append events only. Keep guest abuse prevention, backups, privacy terms and accurate property information on the pre-launch checklist. Never commit .env files or .hotel.


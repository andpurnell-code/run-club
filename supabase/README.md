# Good Few backend (Supabase)

1. Create a project at supabase.com (free tier is fine).
2. SQL editor: paste and run `migrations/0001_core.sql`.
3. Authentication > URL configuration: set Site URL to where the app runs (e.g. http://localhost:5173) and add it to Redirect URLs.
4. Authentication > Email templates > Magic link: include `{{ .Token }}` if you want people to be able to type a code as well as click the link.
5. Copy `.env.example` to `.env.local` and add the project URL and anon key (the anon key is safe to ship; row-level security protects the data).
6. `npm run dev`. With the variables set, the app asks people to sign in. Without them it runs in local demo mode.

## What is synced
Profiles (name), groups, memberships, runs, run sharing and kudos. Goals, race events, planned runs, posts and nudges are still stored on the device only.

## Privacy model
A run belongs to its owner. Others see it only through `run_groups`, and only if they belong to that group. Group codes cannot be listed; they are checked server-side by `join_group()`.

## Tests
`node supabase/tests/rls.test.mjs` runs the policies against an in-memory Postgres (needs `npm i -D @electric-sql/pglite`). It checks ownership, sharing, unsharing, leaving a group, and kudos rules for three users.

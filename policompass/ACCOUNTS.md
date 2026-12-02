# Turning on Policompass accounts

The account code ships switched off. To launch it:

1. Create a Supabase project and run `supabase/migrations/0001_accounts.sql` in its SQL editor.
   That creates `profiles` and `results`, both with row-level security (users only see their own rows),
   and a trigger that makes a profile on sign-up.
2. In Supabase → Authentication → URL configuration, set the Site URL to the live site and add
   `https://<your-domain>/#/account` as a redirect URL (used by the email confirmation link).
3. Put the project URL and anon/publishable key in `js/config.js`.
4. Test privately: open the site once with `?accounts=beta` (undo with `?accounts=off`).
5. Launch for everyone: set `accountsEnabled: true` in `js/config.js` and redeploy.

What users get: email + password sign-up, a "My account" page listing saved results (with delete),
and a "Save to my account" button on checkpoint and results pages. Raw answers are stored so scores
can be recomputed if the scoring model changes.

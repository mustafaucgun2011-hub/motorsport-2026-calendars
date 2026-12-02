/* Policompass runtime config.
   Accounts stay "under construction" until supabaseUrl and supabaseAnonKey are filled in
   AND accountsEnabled is true. The anon (publishable) key is safe to ship to browsers;
   row-level security in supabase/migrations/0001_accounts.sql protects the data.
   Preview the account UI before launch by opening the site with ?accounts=beta once. */
window.PC_CONFIG = {
  supabaseUrl: "",
  supabaseAnonKey: "",
  accountsEnabled: false,
};

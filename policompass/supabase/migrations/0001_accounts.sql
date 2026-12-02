-- Policompass accounts: profiles + saved results, locked down with row-level security.
-- Apply to a fresh Supabase project (SQL editor or `supabase db push`).

-- Profiles: one row per auth user, created automatically on sign-up.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 40),
  created_at timestamptz not null default now()
);

-- Saved results: one row per completed checkpoint/test the user chooses to save.
create table if not exists public.results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  economy     smallint not null check (economy     between -100 and 100),
  authority   smallint not null check (authority   between -100 and 100),
  ethics      smallint not null check (ethics      between -100 and 100),
  sovereignty smallint not null check (sovereignty between -100 and 100),
  geopolitics smallint not null check (geopolitics between -100 and 100),
  questions_answered smallint not null check (questions_answered between 0 and 500),
  ideology text check (char_length(ideology) <= 80),
  answers jsonb -- raw answer array, kept so scoring can be recomputed if the model changes
);
create index if not exists results_user_created_idx on public.results (user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.results  enable row level security;

-- Users can only see and change their own data.
create policy "profiles: read own"   on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: update own" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "results: read own"   on public.results for select to authenticated using ((select auth.uid()) = user_id);
create policy "results: insert own" on public.results for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "results: delete own" on public.results for delete to authenticated using ((select auth.uid()) = user_id);

-- Create a profile row whenever someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)), 40));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

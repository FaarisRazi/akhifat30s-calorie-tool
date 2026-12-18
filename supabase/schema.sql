-- kcalsay.com -- weight + diary persistence.
-- Run once in the Supabase SQL editor (Project -> SQL Editor -> New query).
--
-- Before running this: Authentication -> Sign In / Providers -> enable
-- "Allow anonymous sign-ins". The app signs each visitor in anonymously (no
-- email/password) so there's no signup wall, while still giving each device
-- a stable id to attach its own rows to -- RLS below makes sure nobody can
-- read or write another user's rows.

create table if not exists public.weigh_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  weight_kg numeric not null,
  logged_at timestamptz not null default now()
);

create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  meal text not null default 'meal_1',
  name text not null,
  amount numeric not null,
  unit text not null,
  calories numeric not null,
  protein numeric not null,
  carbs numeric not null,
  fat numeric not null,
  source text,
  logged_at timestamptz not null default now()
);

create index if not exists weigh_ins_user_logged_idx on public.weigh_ins (user_id, logged_at desc);
create index if not exists diary_entries_user_logged_idx on public.diary_entries (user_id, logged_at desc);

alter table public.weigh_ins enable row level security;
alter table public.diary_entries enable row level security;

drop policy if exists "own weigh_ins" on public.weigh_ins;
create policy "own weigh_ins" on public.weigh_ins
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own diary_entries" on public.diary_entries;
create policy "own diary_entries" on public.diary_entries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- RLS alone isn't enough: Postgres also requires the base GRANT before a
-- policy is even considered. The Table Editor's "New table" UI adds this
-- automatically; a table created via raw SQL (like this file) doesn't get
-- it, and every request fails with "permission denied for table ..." until
-- it's added explicitly.
grant select, insert, update, delete on public.weigh_ins to authenticated;
grant select, insert, update, delete on public.diary_entries to authenticated;

-- Per-user daily counter for the Claude-calling endpoints (/api/calc,
-- /api/photo). Every real AI parse costs us real money; without this, anyone
-- who finds the endpoint (not just the UI) can call it in a loop for free.
-- increment_api_usage() is the only way a client touches this table -- one
-- atomic upsert, no read-then-write race under concurrent requests.
create table if not exists public.api_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  count int not null default 0,
  primary key (user_id, day)
);

alter table public.api_usage enable row level security;

drop policy if exists "own api_usage" on public.api_usage;
create policy "own api_usage" on public.api_usage
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on public.api_usage to authenticated;

create or replace function public.increment_api_usage()
returns int
language plpgsql
security invoker
as $$
declare
  new_count int;
begin
  insert into public.api_usage (user_id, day, count)
  values (auth.uid(), current_date, 1)
  on conflict (user_id, day) do update set count = public.api_usage.count + 1
  returning count into new_count;
  return new_count;
end;
$$;

grant execute on function public.increment_api_usage() to authenticated;

-- Waitlist: email captured unconditionally on join (never held hostage by
-- the questionnaire below it), the 4 quick questions are a pure bonus
-- update on the same row afterward -- skippable, and skipping never costs
-- the lead. Scoped to the visitor's own anonymous user_id so one visitor
-- can never read or overwrite another's row, the same pattern as every
-- other table here.
create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  goal text,
  current_tracker text,
  quit_reason text,
  wants_weight_tracking text,
  other_notes text,
  created_at timestamptz not null default now()
);

create index if not exists waitlist_user_idx on public.waitlist (user_id);

alter table public.waitlist enable row level security;

drop policy if exists "own waitlist row" on public.waitlist;
create policy "own waitlist row" on public.waitlist
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update on public.waitlist to authenticated;

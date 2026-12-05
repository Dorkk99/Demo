-- Lunu Mirisa reservations: website -> Supabase -> manager dashboard.
-- Paste into Supabase > SQL Editor > New snippet > Run. Safe to run more than once.
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null,
  phone text not null,
  branch text,
  party int not null default 2,
  kind text default 'Dine in',
  occasion text,
  note text,
  requested_at timestamptz not null,
  status text not null default 'pending',   -- pending | confirmed | declined | seated | noshow | cancelled
  table_name text,
  confirmed_at timestamptz,
  handled_by text
);
create index if not exists reservations_req on public.reservations (requested_at);
alter table public.reservations enable row level security;
grant select, insert, update on public.reservations to anon;
drop policy if exists "rsv insert" on public.reservations;
drop policy if exists "rsv read"   on public.reservations;
drop policy if exists "rsv update" on public.reservations;
create policy "rsv insert" on public.reservations for insert to anon with check (status = 'pending');
-- Demo-grade (same as the rest of this project): anyone with the public key can read/update. Phone numbers are readable.
-- Before real launch, move staff access behind Supabase Auth and tighten these two policies.
create policy "rsv read"   on public.reservations for select to anon using (true);
create policy "rsv update" on public.reservations for update to anon using (true) with check (true);

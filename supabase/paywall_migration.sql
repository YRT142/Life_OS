-- ============================================================================
-- Not Another Planner — Life OS 2.0
-- Paid-Only Paywall Migration: paid_licenses + strict RLS + has_active_license()
-- Run this in the Supabase SQL Editor (idempotent).
-- ============================================================================

-- 1. Paid Licenses Table
create table if not exists public.paid_licenses (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  user_id uuid references auth.users(id) on delete set null,
  license_key text unique,
  plan text not null default 'lifetime',
  status text not null default 'active' check (status in ('active', 'revoked', 'refunded')),
  payment_provider text not null default 'razorpay',
  payment_id text unique,
  order_id text,
  amount_paise integer,
  active_session_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Normalize email to lowercase on insert/update
create or replace function public.normalize_paid_license_email()
returns trigger
language plpgsql
as $$
begin
  new.email = lower(trim(new.email));
  return new;
end;
$$;

drop trigger if exists trg_paid_licenses_normalize_email on public.paid_licenses;
create trigger trg_paid_licenses_normalize_email
  before insert or update on public.paid_licenses
  for each row execute function public.normalize_paid_license_email();

drop trigger if exists trg_paid_licenses_updated_at on public.paid_licenses;
create trigger trg_paid_licenses_updated_at
  before update on public.paid_licenses
  for each row execute function public.set_updated_at();

-- Fast lookup indexes
create index if not exists idx_paid_licenses_email_lower
  on public.paid_licenses (lower(email));

create index if not exists idx_paid_licenses_user_id
  on public.paid_licenses (user_id);

-- 2. Helper function for fast RLS checks (SECURITY DEFINER)
create or replace function public.has_active_license()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.paid_licenses
    where status = 'active'
      and (
        user_id = auth.uid()
        or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      )
  );
$$;

-- 3. Strict RLS on paid_licenses (SELECT only for owner; zero client writes)
alter table public.paid_licenses enable row level security;

drop policy if exists "paid_licenses_select_own" on public.paid_licenses;
create policy "paid_licenses_select_own"
  on public.paid_licenses for select
  using (
    auth.uid() = user_id
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- Explicitly revoke client mutations (only service_role writes licenses)
revoke insert, update, delete on public.paid_licenses from anon, authenticated;

-- 4. Lock user_life_os_state behind has_active_license()
alter table public.user_life_os_state enable row level security;

drop policy if exists "state_select_own" on public.user_life_os_state;
create policy "state_select_own"
  on public.user_life_os_state for select
  using (auth.uid() = user_id and public.has_active_license());

drop policy if exists "state_insert_own" on public.user_life_os_state;
create policy "state_insert_own"
  on public.user_life_os_state for insert
  with check (auth.uid() = user_id and public.has_active_license());

drop policy if exists "state_update_own" on public.user_life_os_state;
create policy "state_update_own"
  on public.user_life_os_state for update
  using (auth.uid() = user_id and public.has_active_license())
  with check (auth.uid() = user_id and public.has_active_license());

drop policy if exists "state_delete_own" on public.user_life_os_state;
create policy "state_delete_own"
  on public.user_life_os_state for delete
  using (auth.uid() = user_id and public.has_active_license());

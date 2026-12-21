-- ============================================================================
-- Not Another Planner — Life OS 2.0
-- Supabase PostgreSQL Schema, Row-Level Security (RLS) & Triggers
-- Run this entire script inside the Supabase SQL Editor.
-- ============================================================================

-- 1. Helper trigger function for updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Profiles table (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Explorer',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 3. Auto-create profile row on new user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'display_name',
      new.raw_user_meta_data ->> 'full_name',
      split_part(new.email, '@', 1),
      'Explorer'
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4. User Life OS state table (strictly private JSONB state per user)
create table if not exists public.user_life_os_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null,
  schema_version integer not null default 2,
  client_updated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_life_os_state_updated_at on public.user_life_os_state;
create trigger trg_life_os_state_updated_at
  before update on public.user_life_os_state
  for each row execute function public.set_updated_at();

-- 5. Enable Row-Level Security (RLS) on every table
alter table public.profiles enable row level security;
alter table public.user_life_os_state enable row level security;

-- 6. Strict RLS Policies: users can ONLY access their own rows
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete
  using (auth.uid() = id);

drop policy if exists "state_select_own" on public.user_life_os_state;
create policy "state_select_own"
  on public.user_life_os_state for select
  using (auth.uid() = user_id);

drop policy if exists "state_insert_own" on public.user_life_os_state;
create policy "state_insert_own"
  on public.user_life_os_state for insert
  with check (auth.uid() = user_id);

drop policy if exists "state_update_own" on public.user_life_os_state;
create policy "state_update_own"
  on public.user_life_os_state for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "state_delete_own" on public.user_life_os_state;
create policy "state_delete_own"
  on public.user_life_os_state for delete
  using (auth.uid() = user_id);

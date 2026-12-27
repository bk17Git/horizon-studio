-- =============================================================================
-- Horizon Studio — Supabase Auth Schema (Account Only · Local-Only Media)
-- User photos, videos, and project drafts stay strictly on the user's device.
-- No cloud media storage bucket or project-sync table is granted to clients.
-- =============================================================================

-- 1. Profiles table (1:1 with auth.users; never stores auth roles in user_metadata)
create table if not exists public.profiles (
  id uuid references auth.users (id) on delete cascade primary key,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Explicit Data API grants (separate from RLS)
grant select, insert, update on public.profiles to authenticated;
revoke all on public.profiles from anon;

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Safe signup trigger (copies display fields only; never used for authorization)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), nullif(new.raw_user_meta_data ->> 'name', '')),
    nullif(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Restrict trigger function execution from public API roles
revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Append-only tamper-proof security audit log (no media, no emails, no raw IPs)
create table if not exists public.security_audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  event_type text not null,
  device_label text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists security_audit_log_user_created_idx
  on public.security_audit_log (user_id, created_at desc);

revoke all on public.security_audit_log from public, anon, authenticated;
grant select on public.security_audit_log to authenticated;

alter table public.security_audit_log enable row level security;

create policy "Users can view own audit log"
  on public.security_audit_log for select
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'security_audit_log is append-only and cannot be modified or deleted'
    using errcode = '42501';
end;
$$;

revoke execute on function public.prevent_audit_log_mutation() from public, anon, authenticated;

drop trigger if exists security_audit_log_immutable on public.security_audit_log;
create trigger security_audit_log_immutable
  before update or delete on public.security_audit_log
  for each row execute function public.prevent_audit_log_mutation();

-- 3. Authenticated device list RPC (returns caller's own active sessions only; no tokens/IPs)
create or replace function public.get_my_sessions()
returns table (
  session_id text,
  is_current boolean,
  user_agent text,
  created_at timestamptz,
  last_active_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_sid text := nullif(auth.jwt() ->> 'session_id', '');
begin
  if v_uid is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  return query
  select
    left(s.id::text, 8) as session_id,
    (v_sid is not null and s.id::text = v_sid) as is_current,
    left(coalesce(s.user_agent, 'Unknown browser'), 240) as user_agent,
    s.created_at,
    coalesce(s.refreshed_at::timestamptz, s.updated_at, s.created_at) as last_active_at
  from auth.sessions s
  where s.user_id = v_uid
    and (s.not_after is null or s.not_after > now())
  order by is_current desc, last_active_at desc
  limit 20;
end;
$$;

revoke execute on function public.get_my_sessions() from public, anon;
grant execute on function public.get_my_sessions() to authenticated;

create or replace function public.log_other_sessions_revoked()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  insert into public.security_audit_log (user_id, event_type, device_label)
  values (v_uid, 'other_sessions_revoked', 'Signed out other devices');
end;
$$;

revoke execute on function public.log_other_sessions_revoked() from public, anon;
grant execute on function public.log_other_sessions_revoked() to authenticated;

-- 4. Metadata-only cross-device project registry (NO media, NO blobs, NO drafts)
create table if not exists public.project_registry (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  device_id text not null check (char_length(device_id) between 6 and 80),
  device_name text not null check (char_length(device_name) between 1 and 60),
  project_id text not null check (char_length(project_id) between 1 and 120),
  kind text not null check (kind in ('photo', 'carousel', 'video')),
  title text not null default 'Untitled Project' check (char_length(title) between 1 and 120),
  aspect_ratio text not null default '4:5' check (aspect_ratio in ('4:5', '1:1', '9:16', '3:4', '16:9')),
  slide_count integer not null default 0 check (slide_count >= 0 and slide_count <= 20),
  status text not null default 'active' check (status in ('active', 'deleted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint project_registry_user_device_project_key unique (user_id, device_id, project_id)
);

create index if not exists project_registry_user_updated_idx
  on public.project_registry (user_id, updated_at desc);

create or replace function public.touch_project_registry_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.touch_project_registry_updated_at() from public, anon, authenticated;

drop trigger if exists project_registry_touch_updated_at on public.project_registry;
create trigger project_registry_touch_updated_at
  before update on public.project_registry
  for each row execute function public.touch_project_registry_updated_at();

revoke all on public.project_registry from public, anon, authenticated;
grant select, insert, update on public.project_registry to authenticated;

alter table public.project_registry enable row level security;

drop policy if exists "Users can view own project registry" on public.project_registry;
create policy "Users can view own project registry"
  on public.project_registry for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own project registry" on public.project_registry;
create policy "Users can insert own project registry"
  on public.project_registry for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own project registry" on public.project_registry;
create policy "Users can update own project registry"
  on public.project_registry for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

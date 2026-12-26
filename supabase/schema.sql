-- =============================================================================
-- Horizon Studio — Supabase Auth & Cloud Sync Schema (RLS-Hardened)
-- Run this in Supabase SQL Editor (or via Supabase CLI migration) once your
-- Horizon Studio Supabase project is selected/created.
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

-- 2. Cloud Projects table (Photo, Carousel, and Video metadata JSON)
create table if not exists public.projects (
  id text not null,
  user_id uuid references auth.users (id) on delete cascade not null default auth.uid(),
  kind text not null check (kind in ('photo', 'carousel', 'video')),
  title text not null default 'Untitled Project',
  aspect_ratio text not null default '4:5',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create index if not exists projects_user_updated_idx
  on public.projects (user_id, updated_at desc)
  where deleted_at is null;

grant select, insert, update, delete on public.projects to authenticated;
revoke all on public.projects from anon;

alter table public.projects enable row level security;

create policy "Users can view own projects"
  on public.projects for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own projects"
  on public.projects for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own projects"
  on public.projects for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own projects"
  on public.projects for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Private Storage Bucket for future opt-in media backup
insert into storage.buckets (id, name, public)
values ('user-media', 'user-media', false)
on conflict (id) do nothing;

-- Storage upsert requires SELECT + INSERT + UPDATE; DELETE allows cleanup.
create policy "Users can read own media"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can upload own media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can update own media"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'user-media' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can delete own media"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

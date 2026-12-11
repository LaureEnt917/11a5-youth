-- 11A5 Yearbook — additive migration (safe to run more than once).
-- Run in Supabase Dashboard → SQL Editor → New query, on the EXISTING project.
-- It does NOT drop, recreate or reset any table, row, account or Storage object.
--
-- 1. Adds a separate column for the song cover artwork (cover_url stays the profile cover image).
-- 2. Lets anonymous visitors READ only the approved public profile columns.
-- 3. Makes sure anonymous visitors can never write to profiles.
-- Existing authenticated policies (read, insert own, update own) are left untouched.

begin;

-- 1. Song cover artwork --------------------------------------------------------------------
alter table public.profiles
  add column if not exists song_cover_url text not null default '';

-- 2. Public, read-only directory -------------------------------------------------------------
-- Column-level privileges: anon may read ONLY these columns. Anything added to the table later
-- stays private to anon unless it is explicitly added here.
revoke select on table public.profiles from anon;
grant select (
  id, display_name, class_name, relationship, quote,
  avatar_url, cover_url, bio,
  song_title, song_artist, song_url, song_cover_url
) on table public.profiles to anon;

drop policy if exists "Visitors can read public class profiles" on public.profiles;
create policy "Visitors can read public class profiles" on public.profiles
  for select to anon using (true);

-- 3. No anonymous writes, ever ----------------------------------------------------------------
-- No anon INSERT/UPDATE/DELETE policy exists; revoking the privileges as well is defence in depth.
revoke insert, update, delete, truncate, references, trigger on table public.profiles from anon;

-- Keep authenticated members able to read the new column (table-level grant already covers it,
-- repeated here so the migration is self-contained).
grant select, insert, update on table public.profiles to authenticated;

-- 4. Storage: song covers use the existing public "class-photos" bucket and the existing
-- "own folder" policies (uploads go to <auth.uid()>/song_cover_url-<uuid>.<ext>).
-- Restrict nothing, change nothing — existing images remain untouched.

commit;

-- Verification (optional):
--   select column_name from information_schema.column_privileges
--   where table_schema = 'public' and table_name = 'profiles' and grantee = 'anon';
--   select policyname, roles, cmd from pg_policies where tablename = 'profiles';

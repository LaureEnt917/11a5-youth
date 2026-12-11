-- Chạy toàn bộ file này trong Supabase > SQL Editor > New query.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Thành viên 11A5',
  class_name text not null default '11A5 · Trường Tư Thục Nhất Trung',
  relationship text not null default 'Đang viết nên câu chuyện của mình',
  quote text not null default '“Có những ngày bình thường, sau này nhớ lại lại thấy thật rực rỡ.”',
  avatar_url text not null default '',
  cover_url text not null default '',
  song_title text not null default '',
  song_artist text not null default '',
  song_url text not null default '',
  bio text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
grant select, insert, update on table public.profiles to authenticated;
drop policy if exists "Members can read class profiles" on public.profiles;
create policy "Members can read class profiles" on public.profiles
  for select to authenticated using (true);
drop policy if exists "Members can create own profile" on public.profiles;
create policy "Members can create own profile" on public.profiles
  for insert to authenticated with check (auth.uid() = id);
drop policy if exists "Members can update own profile" on public.profiles;
create policy "Members can update own profile" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Tạo bucket ảnh công khai để ảnh bìa/avatar hiển thị cho các thành viên.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('class-photos', 'class-photos', true, 6291456, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 6291456,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "Class photos are viewable by everyone" on storage.objects;
create policy "Class photos are viewable by everyone" on storage.objects
  for select using (bucket_id = 'class-photos');
drop policy if exists "Members upload to own folder" on storage.objects;
create policy "Members upload to own folder" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'class-photos' and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "Members update own photos" on storage.objects;
create policy "Members update own photos" on storage.objects
  for update to authenticated using (
    bucket_id = 'class-photos' and (storage.foldername(name))[1] = auth.uid()::text
  ) with check (
    bucket_id = 'class-photos' and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "Members delete own photos" on storage.objects;
create policy "Members delete own photos" on storage.objects
  for delete to authenticated using (
    bucket_id = 'class-photos' and (storage.foldername(name))[1] = auth.uid()::text
  );

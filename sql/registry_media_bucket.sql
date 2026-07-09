-- Registry media bucket setup
-- Purpose: Publicly viewable images, but only registry owners/editors can upload, update, delete, or list their own files. No public listing.
-- Usage: Run this whole file once in the Supabase SQL editor.

-- 1) Create or update the general media bucket
do $$
begin
  if not exists (select 1 from storage.buckets where id = 'registry-media') then
    -- Create bucket: (id, name, public, file_size_limit, allowed_mime_types)
    perform storage.create_bucket(
      'registry-media',
      'registry-media',
      true,
      null,
      array['image/jpeg','image/jpg','image/png','image/webp','image/avif']
    );
  else
    -- Update bucket row directly to avoid version-specific function signatures
    update storage.buckets
      set public = true,
          allowed_mime_types = array['image/jpeg','image/jpg','image/png','image/webp','image/avif']::text[],
          file_size_limit = null
      where id = 'registry-media';
  end if;
end $$;

-- 2) Ensure RLS is enabled so policies apply (safe if already enabled)
alter table storage.objects enable row level security;

-- 3) Clean up any prior policies with the same names (idempotent)
drop policy if exists "registry media insert" on storage.objects;
drop policy if exists "registry media update" on storage.objects;
drop policy if exists "registry media delete" on storage.objects;
drop policy if exists "registry media list"   on storage.objects;

-- 4) Insert: only owners/editors of the registry in the path may upload
-- Expected object path pattern: <registryId>/<...>
create policy "registry media insert"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'registry-media'
  and exists (
    select 1 from public.registry_members rm
    where rm.user_id = auth.uid()
      and rm.role in ('owner','editor')
      and rm.registry_id::text = split_part(name, '/', 1)
  )
);

-- 5) Update: only owners/editors of that registry may modify their files
create policy "registry media update"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'registry-media'
  and exists (
    select 1 from public.registry_members rm
    where rm.user_id = auth.uid()
      and rm.role in ('owner','editor')
      and rm.registry_id::text = split_part(name, '/', 1)
  )
)
with check (
  bucket_id = 'registry-media'
  and exists (
    select 1 from public.registry_members rm
    where rm.user_id = auth.uid()
      and rm.role in ('owner','editor')
      and rm.registry_id::text = split_part(name, '/', 1)
  )
);

-- 6) Delete: only owners/editors may delete their files
create policy "registry media delete"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'registry-media'
  and exists (
    select 1 from public.registry_members rm
    where rm.user_id = auth.uid()
      and rm.role in ('owner','editor')
      and rm.registry_id::text = split_part(name, '/', 1)
  )
);

-- 7) Select (list): owners/editors can list their own objects; anon cannot list
create policy "registry media list"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'registry-media'
  and exists (
    select 1 from public.registry_members rm
    where rm.user_id = auth.uid()
      and rm.role in ('owner','editor')
      and rm.registry_id::text = split_part(name, '/', 1)
  )
);

-- Notes
-- - Public GETs are allowed because the bucket is public; this does not enable public LIST.
-- - Paths are registry-centric: <registryId>/cover/..., <registryId>/thankyou/..., <registryId>/gifts/<giftId>/...
-- - If editors should not have write access, change role check to = 'owner'.
-- - If you later change the bucket id, update the bucket_id checks above.
-- Elevate permissions inside this session to manage storage objects/policies
-- If this errors in your environment, run the file from the Supabase SQL Editor.
set local role supabase_admin;

-- Revert elevated role for safety
reset role;

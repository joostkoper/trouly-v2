-- Minimal setup: create a general public bucket for images
-- No policies or RLS changes (uploads controlled by your server using service role)
-- Use when you hit permissions creating policies on storage.objects

do $$
begin
  if not exists (select 1 from storage.buckets where id = 'registry-media') then
    perform storage.create_bucket(
      'registry-media',
      'registry-media',
      true,
      null,
      array['image/jpeg','image/jpg','image/png','image/webp','image/avif']
    );
  else
    update storage.buckets
      set public = true,
          allowed_mime_types = array['image/jpeg','image/jpg','image/png','image/webp','image/avif']::text[],
          file_size_limit = null
      where id = 'registry-media';
  end if;
end $$;


insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'Image Bank',
  'Image Bank',
  false,
  1073741824,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

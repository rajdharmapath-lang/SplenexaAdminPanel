insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('PDF', 'PDF', false, 1073741824, array['application/pdf']),
  ('Image Bank', 'Image Bank', false, 1073741824, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.study_files (
  file_id uuid primary key default gen_random_uuid(),
  area_type text not null check (area_type in ('pdf', 'image_bank')),
  subject text not null,
  material_title text not null,
  instructor text not null default '',
  description text not null default '',
  bucket_name text not null check (bucket_name in ('PDF', 'Image Bank')),
  object_path text not null,
  original_file_name text not null,
  mime_type text not null,
  file_size bigint not null check (file_size > 0 and file_size <= 1073741824),
  upload_status text not null default 'pending' check (upload_status in ('pending', 'uploaded')),
  publishing_status text not null default 'Draft' check (publishing_status in ('Draft', 'Published', 'Scheduled')),
  scheduled_at timestamptz,
  allow_download boolean not null default false,
  show_in_curriculum boolean not null default true,
  featured_material boolean not null default false,
  enable_comments boolean not null default false,
  created_by uuid references public.admin_accounts(admin_id) on delete set null,
  created_at timestamptz not null default now(),
  uploaded_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (bucket_name, object_path),
  check ((publishing_status = 'Scheduled') = (scheduled_at is not null))
);

create index if not exists study_files_app_catalog_idx
  on public.study_files (area_type, subject, created_at desc)
  where upload_status = 'uploaded' and show_in_curriculum;

create table if not exists public.study_file_highlights (
  highlight_id uuid primary key default gen_random_uuid(),
  file_id uuid not null references public.study_files(file_id) on delete cascade,
  user_id uuid not null references public."AppUsers"(id) on delete cascade,
  page_number integer not null check (page_number > 0),
  selected_text text not null default '' check (length(selected_text) <= 5000),
  rectangles jsonb not null check (
    jsonb_typeof(rectangles) = 'array' and jsonb_array_length(rectangles) between 1 and 100
  ),
  created_at timestamptz not null default now(),
  unique (highlight_id, file_id, user_id)
);

create index if not exists study_file_highlights_user_file_idx
  on public.study_file_highlights (user_id, file_id, page_number);

alter table public.study_files enable row level security;
alter table public.study_file_highlights enable row level security;

revoke all on table public.study_files, public.study_file_highlights from anon, authenticated;
grant all on table public.study_files, public.study_file_highlights to service_role;

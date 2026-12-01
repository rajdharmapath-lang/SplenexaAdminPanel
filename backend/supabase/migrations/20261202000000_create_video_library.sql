insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'Video',
  'Video',
  false,
  10737418240,
  array[
    'video/mp4',
    'video/quicktime',
    'video/x-msvideo',
    'video/x-matroska',
    'image/jpeg',
    'image/png'
  ]
)
on conflict (id) do update
set
  name = excluded.name,
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.study_videos (
  video_id uuid primary key default gen_random_uuid(),
  subject text not null,
  video_title text not null,
  instructor text not null default '',
  description text not null default '',
  bucket_name text not null default 'Video' check (bucket_name = 'Video'),
  video_object_path text not null,
  original_video_file_name text not null,
  video_mime_type text not null,
  video_file_size bigint not null check (video_file_size > 0 and video_file_size <= 10737418240),
  thumbnail_object_path text not null,
  original_thumbnail_file_name text not null,
  thumbnail_mime_type text not null check (thumbnail_mime_type in ('image/jpeg', 'image/png')),
  thumbnail_file_size bigint not null check (thumbnail_file_size > 0 and thumbnail_file_size <= 10485760),
  duration_seconds integer not null check (duration_seconds between 1 and 7200),
  upload_status text not null default 'pending' check (upload_status in ('pending', 'uploaded')),
  publishing_status text not null default 'Draft' check (publishing_status in ('Draft', 'Published', 'Scheduled')),
  scheduled_at timestamptz,
  allow_download boolean not null default false,
  show_in_curriculum boolean not null default true,
  featured_video boolean not null default false,
  enable_comments boolean not null default false,
  created_by uuid references public.admin_accounts(admin_id) on delete set null,
  created_at timestamptz not null default now(),
  uploaded_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (bucket_name, video_object_path),
  unique (bucket_name, thumbnail_object_path),
  check ((publishing_status = 'Scheduled') = (scheduled_at is not null))
);

create index if not exists study_videos_app_catalog_idx
  on public.study_videos (subject, created_at desc)
  where upload_status = 'uploaded' and show_in_curriculum;

alter table public.study_videos enable row level security;
revoke all on table public.study_videos from anon, authenticated;
grant all on table public.study_videos to service_role;

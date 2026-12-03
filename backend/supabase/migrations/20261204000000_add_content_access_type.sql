alter table public.study_files
  add column if not exists access_type text not null default 'Paid'
  check (access_type in ('Paid', 'Free'));

alter table public.study_videos
  add column if not exists access_type text not null default 'Paid'
  check (access_type in ('Paid', 'Free'));

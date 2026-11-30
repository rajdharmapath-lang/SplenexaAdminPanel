create table if not exists public.app_user_assessment_resets (
  user_id uuid not null references public."AppUsers"(id) on delete cascade,
  assessment_id text not null references public.question_bank_tests(test_id) on delete cascade,
  reset_at timestamptz not null default now(),
  primary key (user_id, assessment_id)
);

alter table public.app_user_assessment_resets enable row level security;
revoke all on table public.app_user_assessment_resets from anon, authenticated;
grant all on table public.app_user_assessment_resets to service_role;

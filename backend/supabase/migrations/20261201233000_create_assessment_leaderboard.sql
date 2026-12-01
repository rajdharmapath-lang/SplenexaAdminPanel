create table if not exists public.question_bank_assessment_results (
  assessment_id text not null references public.question_bank_tests(test_id) on delete cascade,
  user_id uuid not null references public."AppUsers"(id) on delete cascade,
  score numeric(12, 2) not null,
  total_marks numeric(12, 2) not null check (total_marks >= 0),
  percentage numeric(7, 2) not null,
  correct integer not null check (correct >= 0),
  incorrect integer not null check (incorrect >= 0),
  unscored integer not null check (unscored >= 0),
  unanswered integer not null check (unanswered >= 0),
  time_spent_seconds integer not null check (time_spent_seconds between 0 and 86400),
  updated_at timestamptz not null default now(),
  primary key (assessment_id, user_id)
);

create index if not exists question_bank_assessment_results_rank_idx
  on public.question_bank_assessment_results (
    assessment_id,
    score desc,
    percentage desc,
    time_spent_seconds asc,
    updated_at asc
  );

alter table public.question_bank_assessment_results enable row level security;
revoke all on table public.question_bank_assessment_results from anon, authenticated;
grant all on table public.question_bank_assessment_results to service_role;

create or replace function public.get_question_bank_assessment_leaderboard(
  p_assessment_id text,
  p_user_id uuid
)
returns table (
  user_id uuid,
  display_name text,
  score numeric,
  total_marks numeric,
  percentage numeric,
  time_spent_seconds integer,
  leaderboard_rank bigint
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with ranked_results as (
    select
      results.user_id,
      coalesce(nullif(btrim(users.name), ''), 'Student') as display_name,
      results.score,
      results.total_marks,
      results.percentage,
      results.time_spent_seconds,
      row_number() over (
        order by
          results.score desc,
          results.percentage desc,
          results.time_spent_seconds asc,
          results.updated_at asc,
          results.user_id asc
      ) as leaderboard_rank
    from public.question_bank_assessment_results as results
    join public."AppUsers" as users on users.id = results.user_id
    where results.assessment_id = p_assessment_id
  )
  select
    ranked_results.user_id,
    ranked_results.display_name,
    ranked_results.score,
    ranked_results.total_marks,
    ranked_results.percentage,
    ranked_results.time_spent_seconds,
    ranked_results.leaderboard_rank
  from ranked_results
  where ranked_results.leaderboard_rank <= 10
    or ranked_results.user_id = p_user_id
  order by ranked_results.leaderboard_rank;
$$;

revoke all on function public.get_question_bank_assessment_leaderboard(text, uuid)
  from public, anon, authenticated;
grant execute on function public.get_question_bank_assessment_leaderboard(text, uuid)
  to service_role;

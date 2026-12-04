create table if not exists public.admin_product_access_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public."AppUsers"(id) on delete cascade,
  product_id text not null,
  subject_names jsonb,
  test_ids jsonb,
  starts_at timestamptz not null,
  valid_until timestamptz not null,
  created_at timestamptz not null default now(),
  constraint admin_product_access_grants_subject_names_array
    check (subject_names is null or jsonb_typeof(subject_names) = 'array'),
  constraint admin_product_access_grants_test_ids_array
    check (test_ids is null or jsonb_typeof(test_ids) = 'array'),
  constraint admin_product_access_grants_valid_range
    check (valid_until > starts_at)
);

create index if not exists admin_product_access_grants_user_expiry_idx
  on public.admin_product_access_grants (user_id, starts_at, valid_until);

alter table public.admin_product_access_grants enable row level security;
revoke all on table public.admin_product_access_grants from anon, authenticated;
grant all on table public.admin_product_access_grants to service_role;

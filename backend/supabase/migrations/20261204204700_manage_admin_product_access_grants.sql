alter table public.admin_product_access_grants
  add column if not exists revoked_at timestamptz;

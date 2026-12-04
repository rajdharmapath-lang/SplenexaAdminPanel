create or replace function public.reconcile_admin_product_access_grants(
  p_user_id uuid,
  p_grants jsonb
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  grant_item jsonb;
  existing_id uuid;
  changed_count integer := 0;
  revoked_count integer := 0;
begin
  if jsonb_typeof(p_grants) is distinct from 'array' then
    raise exception 'Product grants must be a JSON array.';
  end if;

  update public.admin_product_access_grants existing
  set revoked_at = now()
  where existing.user_id = p_user_id
    and existing.revoked_at is null
    and not exists (
      select 1
      from jsonb_array_elements(p_grants) proposed(value)
      where proposed.value->>'productId' = existing.product_id
    );
  get diagnostics changed_count = row_count;

  for grant_item in
    select value from jsonb_array_elements(p_grants)
  loop
    existing_id := null;
    select id into existing_id
    from public.admin_product_access_grants
    where user_id = p_user_id
      and product_id = grant_item->>'productId'
      and revoked_at is null
    order by created_at desc
    limit 1
    for update;

    if existing_id is null then
      insert into public.admin_product_access_grants (
        user_id,
        product_id,
        subject_names,
        test_ids,
        starts_at,
        valid_until
      ) values (
        p_user_id,
        grant_item->>'productId',
        case when grant_item->'subjectNames' is null or grant_item->'subjectNames' = 'null'::jsonb then null else grant_item->'subjectNames' end,
        case when grant_item->'testIds' is null or grant_item->'testIds' = 'null'::jsonb then null else grant_item->'testIds' end,
        (grant_item->>'startsAt')::timestamptz,
        (grant_item->>'validUntil')::timestamptz
      );
      changed_count := changed_count + 1;
    else
      update public.admin_product_access_grants
      set subject_names = case when grant_item->'subjectNames' is null or grant_item->'subjectNames' = 'null'::jsonb then null else grant_item->'subjectNames' end,
          test_ids = case when grant_item->'testIds' is null or grant_item->'testIds' = 'null'::jsonb then null else grant_item->'testIds' end,
          starts_at = (grant_item->>'startsAt')::timestamptz,
          valid_until = (grant_item->>'validUntil')::timestamptz
      where id = existing_id;
      changed_count := changed_count + 1;

      update public.admin_product_access_grants
      set revoked_at = now()
      where user_id = p_user_id
        and product_id = grant_item->>'productId'
        and revoked_at is null
        and id <> existing_id;
      get diagnostics revoked_count = row_count;
      changed_count := changed_count + revoked_count;
    end if;
  end loop;

  return changed_count;
end;
$$;

revoke all on function public.reconcile_admin_product_access_grants(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.reconcile_admin_product_access_grants(uuid, jsonb) to service_role;

alter function public.save_question_bank_catalog(jsonb, jsonb, jsonb, jsonb)
  rename to save_question_bank_catalog_snapshot;

revoke all on function public.save_question_bank_catalog_snapshot(jsonb, jsonb, jsonb, jsonb)
  from public, anon, authenticated, service_role;

create or replace function public.merge_question_bank_json_array(
  p_existing jsonb,
  p_incoming jsonb,
  p_deleted_ids jsonb
)
returns jsonb
language sql
immutable
set search_path = pg_catalog, public
as $$
  with existing_items as (
    select item.value, item.ordinality, nullif(item.value ->> 'id', '') as item_id
    from jsonb_array_elements(coalesce(p_existing, '[]'::jsonb)) with ordinality as item(value, ordinality)
  ),
  incoming_items as (
    select item.value, item.ordinality, nullif(item.value ->> 'id', '') as item_id
    from jsonb_array_elements(coalesce(p_incoming, '[]'::jsonb)) with ordinality as item(value, ordinality)
  ),
  retained_items as (
    select coalesce(incoming.value, existing.value) as value, existing.ordinality as sort_order
    from existing_items as existing
    left join incoming_items as incoming
      on existing.item_id is not null and incoming.item_id = existing.item_id
    where not exists (
      select 1
      from jsonb_array_elements_text(coalesce(p_deleted_ids, '[]'::jsonb)) as deleted(item_id)
      where deleted.item_id = existing.item_id
    )
  ),
  added_items as (
    select incoming.value,
      (select coalesce(max(existing.ordinality), 0) from existing_items as existing) + incoming.ordinality as sort_order
    from incoming_items as incoming
    where not exists (
      select 1 from existing_items as existing
      where existing.item_id is not null and existing.item_id = incoming.item_id
    )
      and not exists (
        select 1
        from jsonb_array_elements_text(coalesce(p_deleted_ids, '[]'::jsonb)) as deleted(item_id)
        where deleted.item_id = incoming.item_id
      )
  )
  select coalesce(jsonb_agg(items.value order by items.sort_order), '[]'::jsonb)
  from (
    select value, sort_order from retained_items
    union all
    select value, sort_order from added_items
  ) as items;
$$;

create or replace function public.merge_question_bank_subjects(
  p_existing jsonb,
  p_incoming jsonb,
  p_deleted_subject_ids jsonb,
  p_deleted_topics jsonb,
  p_deleted_topic_icons jsonb
)
returns jsonb
language plpgsql
immutable
set search_path = pg_catalog, public
as $$
declare
  v_result jsonb := '[]'::jsonb;
  v_existing jsonb;
  v_incoming jsonb;
  v_merged jsonb;
  v_topics text[];
  v_topic text;
  v_topic_icon text;
  v_topic_icons jsonb;
  v_subject_id text;
  v_seen_ids text[] := array[]::text[];
  v_had_incoming boolean;
begin
  v_had_incoming := false;
  for v_existing in
    select item.value
    from jsonb_array_elements(coalesce(p_existing, '[]'::jsonb)) as item(value)
  loop
    v_subject_id := nullif(v_existing ->> 'id', '');
    if v_subject_id is not null and exists (
      select 1 from jsonb_array_elements_text(coalesce(p_deleted_subject_ids, '[]'::jsonb)) as deleted(id)
      where deleted.id = v_subject_id
    ) then
      continue;
    end if;

    v_incoming := null;
    v_had_incoming := false;
    if v_subject_id is not null then
      select item.value into v_incoming
      from jsonb_array_elements(coalesce(p_incoming, '[]'::jsonb)) as item(value)
      where item.value ->> 'id' = v_subject_id
      limit 1;
      v_had_incoming := found;
    end if;
    v_topics := array[]::text[];

    for v_topic in
      select topics.topic
      from (
        select item.value as topic, item.ordinality as sort_order
        from jsonb_array_elements_text(coalesce(v_existing -> 'topics', '[]'::jsonb)) with ordinality as item(value, ordinality)
        union all
        select item.value, item.ordinality + 1000000
        from jsonb_array_elements_text(coalesce(v_incoming -> 'topics', '[]'::jsonb)) with ordinality as item(value, ordinality)
      ) as topics
      order by topics.sort_order
    loop
      if not exists (
        select 1
        from jsonb_array_elements(coalesce(p_deleted_topics, '[]'::jsonb)) as deleted(value)
        where deleted.value ->> 'subjectId' = v_subject_id
          and deleted.value ->> 'name' = v_topic
      ) and not (v_topic = any(v_topics)) then
        v_topics := array_append(v_topics, v_topic);
      end if;
    end loop;

    v_topic_icons := coalesce(v_existing -> 'topicIcons', '{}'::jsonb);
    if v_had_incoming then
      v_topic_icons := v_topic_icons || coalesce(v_incoming -> 'topicIcons', '{}'::jsonb);
    end if;
    for v_topic_icon in
      select deleted.value ->> 'name'
      from jsonb_array_elements(coalesce(p_deleted_topics, '[]'::jsonb)) as deleted(value)
      where deleted.value ->> 'subjectId' = v_subject_id
      union
      select deleted.value ->> 'name'
      from jsonb_array_elements(coalesce(p_deleted_topic_icons, '[]'::jsonb)) as deleted(value)
      where deleted.value ->> 'subjectId' = v_subject_id
    loop
      v_topic_icons := v_topic_icons - v_topic_icon;
    end loop;

    v_merged := v_existing || case when v_had_incoming then v_incoming else '{}'::jsonb end;
    v_merged := v_merged || jsonb_build_object('topics', to_jsonb(v_topics), 'topicIcons', v_topic_icons);
    v_result := v_result || jsonb_build_array(v_merged);
    if v_subject_id is not null then
      v_seen_ids := array_append(v_seen_ids, v_subject_id);
    end if;
  end loop;

  for v_incoming in
    select item.value
    from jsonb_array_elements(coalesce(p_incoming, '[]'::jsonb)) as item(value)
  loop
    v_subject_id := nullif(v_incoming ->> 'id', '');
    if v_subject_id is not null and (
      v_subject_id = any(v_seen_ids) or exists (
        select 1
        from jsonb_array_elements_text(coalesce(p_deleted_subject_ids, '[]'::jsonb)) as deleted(id)
        where deleted.id = v_subject_id
      )
    ) then
      continue;
    end if;
    v_topics := array[]::text[];
    for v_topic in
      select item.value
      from jsonb_array_elements_text(coalesce(v_incoming -> 'topics', '[]'::jsonb)) as item(value)
    loop
      if not exists (
        select 1
        from jsonb_array_elements(coalesce(p_deleted_topics, '[]'::jsonb)) as deleted(value)
        where deleted.value ->> 'subjectId' = v_subject_id
          and deleted.value ->> 'name' = v_topic
      ) and not (v_topic = any(v_topics)) then
        v_topics := array_append(v_topics, v_topic);
      end if;
    end loop;
    v_topic_icons := coalesce(v_incoming -> 'topicIcons', '{}'::jsonb);
    for v_topic_icon in
      select deleted.value ->> 'name'
      from jsonb_array_elements(coalesce(p_deleted_topics, '[]'::jsonb)) as deleted(value)
      where deleted.value ->> 'subjectId' = v_subject_id
      union
      select deleted.value ->> 'name'
      from jsonb_array_elements(coalesce(p_deleted_topic_icons, '[]'::jsonb)) as deleted(value)
      where deleted.value ->> 'subjectId' = v_subject_id
    loop
      v_topic_icons := v_topic_icons - v_topic_icon;
    end loop;
    v_merged := v_incoming || jsonb_build_object('topics', to_jsonb(v_topics), 'topicIcons', v_topic_icons);
    v_result := v_result || jsonb_build_array(v_merged);
    if v_subject_id is not null then
      v_seen_ids := array_append(v_seen_ids, v_subject_id);
    end if;
  end loop;

  return v_result;
end;
$$;

create or replace function public.merge_question_bank_tests(
  p_existing jsonb,
  p_incoming jsonb,
  p_deleted_test_ids jsonb,
  p_deleted_question_ids jsonb
)
returns jsonb
language plpgsql
immutable
set search_path = pg_catalog, public
as $$
declare
  v_result jsonb := '[]'::jsonb;
  v_existing jsonb;
  v_incoming jsonb;
  v_merged jsonb;
  v_test_id text;
  v_question_id text;
  v_question_ids text[];
  v_seen_ids text[] := array[]::text[];
  v_had_incoming boolean;
begin
  for v_existing in
    select item.value
    from jsonb_array_elements(coalesce(p_existing, '[]'::jsonb)) as item(value)
  loop
    v_test_id := nullif(v_existing ->> 'id', '');
    if v_test_id is not null and exists (
      select 1 from jsonb_array_elements_text(coalesce(p_deleted_test_ids, '[]'::jsonb)) as deleted(id)
      where deleted.id = v_test_id
    ) then
      continue;
    end if;

    v_incoming := null;
    v_had_incoming := false;
    if v_test_id is not null then
      select item.value into v_incoming
      from jsonb_array_elements(coalesce(p_incoming, '[]'::jsonb)) as item(value)
      where item.value ->> 'id' = v_test_id
      limit 1;
      v_had_incoming := found;
    end if;
    v_merged := v_existing || case when v_had_incoming then v_incoming else '{}'::jsonb end;
    v_question_ids := array[]::text[];
    for v_question_id in
      select questions.question_id
      from (
        select item.value as question_id, item.ordinality as sort_order
        from jsonb_array_elements_text(coalesce(v_existing -> 'questionIds', '[]'::jsonb)) with ordinality as item(value, ordinality)
        union all
        select item.value, item.ordinality + 1000000
        from jsonb_array_elements_text(coalesce(v_incoming -> 'questionIds', '[]'::jsonb)) with ordinality as item(value, ordinality)
      ) as questions
      order by questions.sort_order
    loop
      if not exists (
        select 1 from jsonb_array_elements_text(coalesce(p_deleted_question_ids, '[]'::jsonb)) as deleted(id)
        where deleted.id = v_question_id
      ) and not (v_question_id = any(v_question_ids)) then
        v_question_ids := array_append(v_question_ids, v_question_id);
      end if;
    end loop;
    v_merged := v_merged || jsonb_build_object('questionIds', to_jsonb(v_question_ids));
    v_result := v_result || jsonb_build_array(v_merged);
    if v_test_id is not null then
      v_seen_ids := array_append(v_seen_ids, v_test_id);
    end if;
  end loop;

  for v_incoming in
    select item.value
    from jsonb_array_elements(coalesce(p_incoming, '[]'::jsonb)) as item(value)
  loop
    v_test_id := nullif(v_incoming ->> 'id', '');
    if v_test_id is not null and (
      v_test_id = any(v_seen_ids) or exists (
        select 1
        from jsonb_array_elements_text(coalesce(p_deleted_test_ids, '[]'::jsonb)) as deleted(id)
        where deleted.id = v_test_id
      )
    ) then
      continue;
    end if;
    v_question_ids := array[]::text[];
    for v_question_id in
      select item.value
      from jsonb_array_elements_text(coalesce(v_incoming -> 'questionIds', '[]'::jsonb)) as item(value)
    loop
      if not exists (
        select 1 from jsonb_array_elements_text(coalesce(p_deleted_question_ids, '[]'::jsonb)) as deleted(id)
        where deleted.id = v_question_id
      ) and not (v_question_id = any(v_question_ids)) then
        v_question_ids := array_append(v_question_ids, v_question_id);
      end if;
    end loop;
    v_merged := v_incoming || jsonb_build_object('questionIds', to_jsonb(v_question_ids));
    v_result := v_result || jsonb_build_array(v_merged);
    if v_test_id is not null then
      v_seen_ids := array_append(v_seen_ids, v_test_id);
    end if;
  end loop;

  return v_result;
end;
$$;

create or replace function public.save_question_bank_catalog(
  p_products jsonb,
  p_subjects jsonb,
  p_questions jsonb,
  p_tests jsonb,
  p_deletions jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_existing_products jsonb := '[]'::jsonb;
  v_existing_subjects jsonb := '[]'::jsonb;
  v_existing_questions jsonb := '[]'::jsonb;
  v_existing_tests jsonb := '[]'::jsonb;
  v_products jsonb;
  v_subjects jsonb;
  v_questions jsonb;
  v_tests jsonb;
  v_deletions jsonb := coalesce(p_deletions, '{}'::jsonb);
  v_saved jsonb;
  v_key text;
begin
  if coalesce(jsonb_typeof(p_products), '') <> 'array'
    or coalesce(jsonb_typeof(p_subjects), '') <> 'array'
    or coalesce(jsonb_typeof(p_questions), '') <> 'array'
    or (p_tests is not null and coalesce(jsonb_typeof(p_tests), '') <> 'array')
    or coalesce(jsonb_typeof(v_deletions), '') <> 'object' then
    raise exception 'Question Bank data must contain product, subject, and question arrays.';
  end if;
  if p_tests is not null and exists (
    select 1
    from jsonb_array_elements(p_tests) as test(value)
    where coalesce(jsonb_typeof(test.value), '') <> 'object'
      or (
        test.value ? 'questionIds'
        and coalesce(jsonb_typeof(test.value -> 'questionIds'), '') <> 'array'
      )
  ) then
    raise exception 'Every test must be an object with an optional question ID array.';
  end if;

  foreach v_key in array array['products', 'subjects', 'questions', 'tests'] loop
    if v_deletions ? v_key and coalesce(jsonb_typeof(v_deletions -> v_key), '') <> 'array' then
      raise exception 'Question Bank deletion IDs must be arrays.';
    end if;
    if exists (
      select 1
      from jsonb_array_elements(coalesce(v_deletions -> v_key, '[]'::jsonb)) as deleted(value)
      where jsonb_typeof(deleted.value) <> 'string' or nullif(deleted.value #>> '{}', '') is null
    ) then
      raise exception 'Question Bank deletion IDs must be non-empty strings.';
    end if;
  end loop;

  foreach v_key in array array['topics', 'topicIcons'] loop
    if v_deletions ? v_key and coalesce(jsonb_typeof(v_deletions -> v_key), '') <> 'array' then
      raise exception 'Question Bank topic deletions must be arrays.';
    end if;
    if exists (
      select 1
      from jsonb_array_elements(coalesce(v_deletions -> v_key, '[]'::jsonb)) as deleted(value)
      where coalesce(jsonb_typeof(deleted.value), '') <> 'object'
        or nullif(btrim(deleted.value ->> 'subjectId'), '') is null
        or nullif(btrim(deleted.value ->> 'name'), '') is null
    ) then
      raise exception 'Question Bank topic deletions must identify a subject and topic name.';
    end if;
  end loop;

  insert into public.question_bank_catalog (catalog_id)
  values (1)
  on conflict (catalog_id) do nothing;

  select coalesce(catalog.subjects, '[]'::jsonb), coalesce(catalog.questions, '[]'::jsonb)
  into v_existing_subjects, v_existing_questions
  from public.question_bank_catalog as catalog
  where catalog.catalog_id = 1
  for update;
  v_existing_subjects := coalesce(v_existing_subjects, '[]'::jsonb);
  v_existing_questions := coalesce(v_existing_questions, '[]'::jsonb);

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', product_id,
    'name', name,
    'description', description,
    'accessType', access_type,
    'isActive', is_active,
    'supportsTopics', supports_topics,
    'isReviewEnabled', is_review_enabled,
    'iconDataUrl', icon_data_url,
    'iconBootstrapClass', icon_bootstrap_class,
    'showIcon', show_icon
  ) order by display_order, created_at), '[]'::jsonb)
  into v_existing_products
  from public.question_bank_products;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', test_id,
    'productId', product_id,
    'title', title,
    'iconBootstrapClass', icon_bootstrap_class,
    'addTopicUnderTest', add_topic_under_test,
    'subjectId', subject_id,
    'topic', topic,
    'topicIconBootstrapClass', topic_icon_bootstrap_class,
    'questionIds', question_ids,
    'questionSelectionEnabled', question_selection_enabled,
    'totalQuestions', total_questions,
    'totalMarks', total_marks,
    'marksPerQuestion', marks_per_question,
    'marksEnabled', marks_enabled,
    'negativeMarking', negative_marking,
    'negativeMarkingEnabled', negative_marking_enabled,
    'startDateTimeEnabled', start_date_time_enabled,
    'startAt', start_at,
    'endDateTimeEnabled', end_date_time_enabled,
    'endAt', end_at,
    'durationEnabled', duration_enabled,
    'durationMinutes', duration_minutes,
    'isPublished', is_published,
    'createdAt', created_at
  ) order by created_at), '[]'::jsonb)
  into v_existing_tests
  from public.question_bank_tests;

  v_products := public.merge_question_bank_json_array(
    v_existing_products, p_products, coalesce(v_deletions -> 'products', '[]'::jsonb)
  );
  v_subjects := public.merge_question_bank_subjects(
    v_existing_subjects,
    p_subjects,
    coalesce(v_deletions -> 'subjects', '[]'::jsonb),
    coalesce(v_deletions -> 'topics', '[]'::jsonb),
    coalesce(v_deletions -> 'topicIcons', '[]'::jsonb)
  );
  v_questions := public.merge_question_bank_json_array(
    v_existing_questions, p_questions, coalesce(v_deletions -> 'questions', '[]'::jsonb)
  );

  if p_tests is not null then
    v_tests := public.merge_question_bank_tests(
      v_existing_tests,
      p_tests,
      coalesce(v_deletions -> 'tests', '[]'::jsonb),
      coalesce(v_deletions -> 'questions', '[]'::jsonb)
    );
  else
    v_tests := null;
  end if;

  if v_tests is null then
    delete from public.question_bank_tests as stored_test
    where stored_test.test_id in (
      select deleted.value #>> '{}'
      from jsonb_array_elements(coalesce(v_deletions -> 'tests', '[]'::jsonb)) as deleted(value)
    );
    if jsonb_array_length(coalesce(v_deletions -> 'questions', '[]'::jsonb)) > 0 then
      update public.question_bank_tests as stored_test
      set question_ids = coalesce((
        select jsonb_agg(question_id.value order by question_id.ordinality)
        from jsonb_array_elements(coalesce(stored_test.question_ids, '[]'::jsonb))
          with ordinality as question_id(value, ordinality)
        where not exists (
          select 1
          from jsonb_array_elements_text(v_deletions -> 'questions') as deleted(id)
          where deleted.id = question_id.value #>> '{}'
        )
      ), '[]'::jsonb),
      updated_at = now();
    end if;
  end if;

  v_saved := public.save_question_bank_catalog_snapshot(v_products, v_subjects, v_questions, v_tests);
  return v_saved;
end;
$$;

create or replace function public.save_question_bank_catalog(
  p_products jsonb,
  p_subjects jsonb,
  p_questions jsonb,
  p_tests jsonb
)
returns jsonb
language sql
security definer
set search_path = public, pg_temp
as $$
  select public.save_question_bank_catalog(p_products, p_subjects, p_questions, p_tests, '{}'::jsonb);
$$;

create or replace function public.save_question_bank_catalog(
  p_products jsonb,
  p_subjects jsonb,
  p_questions jsonb
)
returns jsonb
language sql
security definer
set search_path = public, pg_temp
as $$
  select public.save_question_bank_catalog(p_products, p_subjects, p_questions, null, '{}'::jsonb);
$$;

revoke all on function public.save_question_bank_catalog(jsonb, jsonb, jsonb, jsonb, jsonb)
  from public, anon, authenticated;
revoke all on function public.save_question_bank_catalog(jsonb, jsonb, jsonb, jsonb)
  from public, anon, authenticated;
revoke all on function public.save_question_bank_catalog(jsonb, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.save_question_bank_catalog(jsonb, jsonb, jsonb, jsonb, jsonb)
  to service_role;
grant execute on function public.save_question_bank_catalog(jsonb, jsonb, jsonb, jsonb)
  to service_role;
grant execute on function public.save_question_bank_catalog(jsonb, jsonb, jsonb)
  to service_role;

alter function public.save_fee_plan(uuid, text, text, jsonb, jsonb, jsonb, text, text, jsonb)
  rename to save_fee_plan_snapshot;

revoke all on function public.save_fee_plan_snapshot(uuid, text, text, jsonb, jsonb, jsonb, text, text, jsonb)
  from public, anon, authenticated, service_role;

create or replace function public.save_fee_plan(
  p_id uuid,
  p_name text,
  p_description text,
  p_product_ids jsonb,
  p_product_subjects jsonb,
  p_product_tests jsonb,
  p_payment_mode text,
  p_status text,
  p_pricing_options jsonb,
  p_deleted_pricing_months jsonb
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_plan_id uuid := coalesce(p_id, gen_random_uuid());
begin
  if nullif(btrim(p_name), '') is null
    or length(btrim(p_name)) > 100
    or coalesce(jsonb_typeof(p_product_ids), '') <> 'array'
    or coalesce(jsonb_typeof(p_product_subjects), '') <> 'object'
    or coalesce(jsonb_typeof(p_product_tests), '') <> 'object'
    or coalesce(jsonb_typeof(p_pricing_options), '') <> 'array'
    or coalesce(jsonb_typeof(p_deleted_pricing_months), '') <> 'array'
    or jsonb_array_length(p_product_ids) = 0
    or jsonb_array_length(p_pricing_options) = 0
    or p_payment_mode not in ('One-time', 'Installments', 'Subscription')
    or p_status not in ('Draft', 'Published') then
    raise exception 'Fee plan details are invalid.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_product_ids) as product(value)
    where jsonb_typeof(product.value) <> 'string'
      or nullif(btrim(product.value #>> '{}'), '') is null
  ) or exists (
    select product.value #>> '{}'
    from jsonb_array_elements(p_product_ids) as product(value)
    group by product.value #>> '{}'
    having count(*) > 1
  ) then
    raise exception 'Fee plan product IDs must be non-empty and unique.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_pricing_options) as price(value)
    where jsonb_typeof(price.value) <> 'object'
      or coalesce(price.value ->> 'months', '') !~ '^[0-9]+$'
      or (price.value ->> 'months')::integer not between 1 and 120
      or coalesce(jsonb_typeof(price.value -> 'actualPrice'), '') <> 'number'
      or coalesce(jsonb_typeof(price.value -> 'offerPrice'), '') <> 'number'
      or (price.value ->> 'actualPrice')::numeric < 0
      or (price.value ->> 'offerPrice')::numeric < 0
      or (price.value ->> 'offerPrice')::numeric > (price.value ->> 'actualPrice')::numeric
      or (p_status = 'Published' and (
        (price.value ->> 'actualPrice')::numeric <= 0
        or (price.value ->> 'offerPrice')::numeric <= 0
      ))
  ) or exists (
    select (price.value ->> 'months')::integer
    from jsonb_array_elements(p_pricing_options) as price(value)
    group by (price.value ->> 'months')::integer
    having count(*) > 1
  ) then
    raise exception 'Fee plan duration and prices are invalid.' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_deleted_pricing_months) as deleted(value)
    where jsonb_typeof(deleted.value) <> 'number'
      or (deleted.value #>> '{}') !~ '^[0-9]+$'
      or (deleted.value #>> '{}')::numeric not between 1 and 120
      or exists (
        select 1
        from jsonb_array_elements(p_pricing_options) as price(value)
        where (price.value ->> 'months')::integer = (deleted.value #>> '{}')::numeric
      )
  ) or exists (
    select deleted.value #>> '{}'
    from jsonb_array_elements(p_deleted_pricing_months) as deleted(value)
    group by deleted.value #>> '{}'
    having count(*) > 1
  ) then
    raise exception 'Deleted fee plan durations must be unique and absent from the saved prices.' using errcode = '22023';
  end if;

  insert into public.fee_plans (
    id, name, description, product_ids, product_subjects, product_tests,
    payment_mode, status, updated_at
  ) values (
    v_plan_id, btrim(p_name), coalesce(p_description, ''), p_product_ids,
    p_product_subjects, p_product_tests, p_payment_mode, p_status, now()
  )
  on conflict (id) do update set
    name = excluded.name,
    description = excluded.description,
    product_ids = excluded.product_ids,
    product_subjects = excluded.product_subjects,
    product_tests = excluded.product_tests,
    payment_mode = excluded.payment_mode,
    status = excluded.status,
    updated_at = excluded.updated_at;

  delete from public.fee_plan_prices
  where fee_plan_id = v_plan_id
    and duration_months in (
      select (deleted.value #>> '{}')::numeric
      from jsonb_array_elements(p_deleted_pricing_months) as deleted(value)
    );

  insert into public.fee_plan_prices (fee_plan_id, duration_months, actual_price, offer_price)
  select
    v_plan_id,
    (price.value ->> 'months')::integer,
    (price.value ->> 'actualPrice')::numeric,
    (price.value ->> 'offerPrice')::numeric
  from jsonb_array_elements(p_pricing_options) as price(value)
  on conflict (fee_plan_id, duration_months) do update set
    actual_price = excluded.actual_price,
    offer_price = excluded.offer_price;

  return v_plan_id;
end;
$$;

create or replace function public.save_fee_plan(
  p_id uuid,
  p_name text,
  p_description text,
  p_product_ids jsonb,
  p_product_subjects jsonb,
  p_product_tests jsonb,
  p_payment_mode text,
  p_status text,
  p_pricing_options jsonb
)
returns uuid
language sql
security definer
set search_path = pg_catalog, public
as $$
  select public.save_fee_plan(
    p_id, p_name, p_description, p_product_ids, p_product_subjects, p_product_tests,
    p_payment_mode, p_status, p_pricing_options, '[]'::jsonb
  );
$$;

revoke all on function public.save_fee_plan(uuid, text, text, jsonb, jsonb, jsonb, text, text, jsonb, jsonb)
  from public, anon, authenticated;
revoke all on function public.save_fee_plan(uuid, text, text, jsonb, jsonb, jsonb, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.save_fee_plan(uuid, text, text, jsonb, jsonb, jsonb, text, text, jsonb, jsonb)
  to service_role;
grant execute on function public.save_fee_plan(uuid, text, text, jsonb, jsonb, jsonb, text, text, jsonb)
  to service_role;

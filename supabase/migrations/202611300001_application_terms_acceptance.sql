-- Store server-validated terms version/hash and database time atomically.
-- Keep legacy callers compatible without retrospectively asserting acceptance.
create or replace function public.finalize_public_application(
  p_draft_id uuid,
  p_actor_key text,
  p_token_hash text,
  p_payload jsonb,
  p_photos jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_draft public.application_drafts;
  v_seller_id uuid;
  v_vehicle_id uuid;
  v_application_id uuid;
  v_reference text;
  v_email text := lower(trim(p_payload#>>'{seller,email}'));
  v_registration text := upper(regexp_replace(coalesce(p_payload#>>'{vehicle,registration}', ''), '[^A-Z0-9]', '', 'g'));
  v_photo record;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_payload ? 'legalAcceptance' and (
    coalesce(p_payload#>>'{legalAcceptance,version}', '') <> '2026-11-30'
    or coalesce(p_payload#>>'{legalAcceptance,sha256}', '') !~ '^[0-9a-f]{64}$'
  ) then raise exception 'invalid_terms_acceptance'; end if;
  if p_actor_key !~ '^[0-9a-f]{64}$' then raise exception 'invalid_security_context'; end if;

  select * into v_draft
  from public.application_drafts
  where id = p_draft_id and token_hash = p_token_hash
  for update;

  if not found or v_draft.expires_at <= now() then raise exception 'invalid_or_expired_draft'; end if;

  if v_draft.finalized_application_id is not null then
    select public_reference into v_reference from public.applications where id = v_draft.finalized_application_id;
    return jsonb_build_object('application_id', v_draft.finalized_application_id, 'reference', v_reference, 'created', false);
  end if;

  if v_registration !~ '^[A-Z0-9]{6,8}$' then raise exception 'invalid_registration'; end if;
  if coalesce(char_length(trim(p_payload#>>'{vehicle,make}')) between 1 and 80, false) is not true then raise exception 'invalid_make'; end if;
  if coalesce(char_length(trim(p_payload#>>'{vehicle,model}')) between 1 and 120, false) is not true then raise exception 'invalid_model'; end if;
  if char_length(coalesce(trim(p_payload#>>'{vehicle,variant}'), '')) > 120 then raise exception 'invalid_variant'; end if;
  if char_length(coalesce(trim(p_payload#>>'{vehicle,fuelType}'), '')) > 60 then raise exception 'invalid_fuel_type'; end if;
  if char_length(coalesce(trim(p_payload#>>'{vehicle,color}'), '')) > 60 then raise exception 'invalid_color'; end if;
  if char_length(coalesce(trim(p_payload#>>'{vehicle,vehicleType}'), '')) > 80 then raise exception 'invalid_vehicle_type'; end if;
  if nullif(p_payload#>>'{vehicle,year}', '') is not null and (p_payload#>>'{vehicle,year}')::integer not between 1900 and extract(year from now())::integer + 1 then raise exception 'invalid_year'; end if;
  if coalesce((p_payload#>>'{condition,mileageKm}')::integer between 0 and 3000000, false) is not true then raise exception 'invalid_mileage'; end if;
  if coalesce((p_payload#>>'{condition,keyCount}')::integer between 0 and 10, false) is not true then raise exception 'invalid_key_count'; end if;
  if char_length(coalesce(p_payload#>>'{condition,damageDescription}', '')) > 2000
    or char_length(coalesce(p_payload#>>'{condition,technicalIssues}', '')) > 2000
    or char_length(coalesce(p_payload#>>'{condition,maintenanceDescription}', '')) > 2000
    or char_length(coalesce(p_payload#>>'{condition,remarks}', '')) > 2000
  then raise exception 'invalid_condition_text'; end if;
  if coalesce(char_length(trim(p_payload#>>'{seller,fullName}')) between 2 and 120, false) is not true then raise exception 'invalid_seller_name'; end if;
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or char_length(v_email) > 254 then raise exception 'invalid_seller_email'; end if;
  if coalesce(char_length(trim(p_payload#>>'{seller,phone}')) between 8 and 30, false) is not true then raise exception 'invalid_seller_phone'; end if;
  if upper(regexp_replace(coalesce(p_payload#>>'{seller,postalCode}', ''), '[[:space:]]', '', 'g')) !~ '^\d{4}[A-Z]{2}$' then raise exception 'invalid_seller_postal_code'; end if;
  if coalesce(jsonb_typeof(p_photos), 'null') <> 'array' or coalesce(jsonb_array_length(p_photos), -1) <> v_draft.photo_count then raise exception 'invalid_photos'; end if;

  insert into public.seller_contacts (full_name, email, phone, postal_code, desired_sale_date)
  values (
    trim(p_payload#>>'{seller,fullName}'), v_email, trim(p_payload#>>'{seller,phone}'),
    upper(regexp_replace(p_payload#>>'{seller,postalCode}', '[[:space:]]', '', 'g')),
    nullif(p_payload#>>'{seller,desiredSaleDate}', '')::date
  ) returning id into v_seller_id;

  insert into public.vehicles (
    registration_normalized, make, model, variant, year, fuel_type, color, vehicle_type,
    rdw_source_data, rdw_fetched_at
  ) values (
    v_registration, trim(p_payload#>>'{vehicle,make}'), trim(p_payload#>>'{vehicle,model}'),
    nullif(trim(p_payload#>>'{vehicle,variant}'), ''), nullif(p_payload#>>'{vehicle,year}', '')::integer,
    nullif(trim(p_payload#>>'{vehicle,fuelType}'), ''), nullif(trim(p_payload#>>'{vehicle,color}'), ''),
    nullif(trim(p_payload#>>'{vehicle,vehicleType}'), ''),
    case when jsonb_typeof(p_payload#>'{vehicle,rdwSourceData}') = 'object' then p_payload#>'{vehicle,rdwSourceData}' else null end,
    nullif(p_payload#>>'{vehicle,rdwFetchedAt}', '')::timestamptz
  ) returning id into v_vehicle_id;

  insert into public.applications (seller_contact_id, vehicle_id, status, submitted_at)
  values (v_seller_id, v_vehicle_id, 'submitted', now())
  returning id, public_reference into v_application_id, v_reference;

  insert into public.condition_reports (
    application_id, mileage_km, damage_description, technical_issues,
    maintenance_description, key_count, remarks
  ) values (
    v_application_id, (p_payload#>>'{condition,mileageKm}')::integer,
    nullif(trim(p_payload#>>'{condition,damageDescription}'), ''),
    nullif(trim(p_payload#>>'{condition,technicalIssues}'), ''),
    nullif(trim(p_payload#>>'{condition,maintenanceDescription}'), ''),
    (p_payload#>>'{condition,keyCount}')::integer,
    nullif(trim(p_payload#>>'{condition,remarks}'), '')
  );

  for v_photo in
    select * from jsonb_to_recordset(p_photos) as x(
      storage_path text, media_type text, size_bytes bigint, sha256 text, sort_order smallint
    )
  loop
    if v_photo.storage_path <> ('applications/' || p_draft_id::text || '/' || v_photo.sort_order::text || '-' || v_photo.sha256 || '.jpg')
      or v_photo.media_type <> 'image/jpeg'
      or v_photo.size_bytes not between 1 and 10485760
      or v_photo.sha256 !~ '^[0-9a-f]{64}$'
      or v_photo.sort_order not between 0 and 11
    then raise exception 'invalid_photo_metadata'; end if;

    insert into public.vehicle_photos (
      application_id, storage_path, media_type, size_bytes, sha256,
      sort_order, review_status, metadata_removed_at
    ) values (
      v_application_id, v_photo.storage_path, v_photo.media_type,
      v_photo.size_bytes, v_photo.sha256, v_photo.sort_order, 'pending', now()
    );
  end loop;

  insert into public.notification_outbox (
    event_type, entity_type, entity_id, recipient, payload, idempotency_key
  ) values (
    'application.received', 'application', v_application_id, v_email,
    jsonb_build_object('reference', v_reference, 'full_name', trim(p_payload#>>'{seller,fullName}')),
    'application.received:' || v_application_id::text
  );

  insert into public.audit_log (action, entity_type, entity_id, after_data, request_id)
  values ('application.submitted', 'application', v_application_id, jsonb_build_object('status', 'submitted') || case when p_payload ? 'legalAcceptance' then jsonb_build_object('termsVersion', p_payload#>>'{legalAcceptance,version}', 'termsSha256', p_payload#>>'{legalAcceptance,sha256}', 'termsAcceptedAt', now()) else '{}'::jsonb end, v_draft.id);

  update public.application_drafts set finalized_application_id = v_application_id where id = v_draft.id;

  insert into private.product_events (event_name, event_key)
  values ('application_completed', v_draft.idempotency_key)
  on conflict (event_name, event_key) do nothing;

  insert into public.request_idempotency (scope, actor_key, idempotency_key, resource_type, resource_id)
  values ('public_application', v_draft.actor_key, v_draft.idempotency_key, 'application', v_application_id)
  on conflict (scope, actor_key, idempotency_key) do nothing;

  return jsonb_build_object('application_id', v_application_id, 'reference', v_reference, 'created', true);
end;
$$;

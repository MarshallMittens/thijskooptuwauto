-- Draft: live amendments keep the listing and the original auction deadline.
-- Existing offers remain immutable; after a substantive change they need
-- confirmation against the current revision before they can win.
create table private.auction_live_revisions (
  bid_round_id uuid primary key references public.bid_rounds(id),
  revision_id uuid not null references public.vehicle_revisions(id),
  changed_at timestamptz not null default clock_timestamp()
);
create table private.auction_bid_revision_confirmations (
  bid_id uuid not null references public.bids(id),
  revision_id uuid not null references public.vehicle_revisions(id),
  confirmed_by uuid not null references public.profiles(id),
  confirmed_at timestamptz not null default clock_timestamp(),
  primary key (bid_id, revision_id)
);
revoke all on private.auction_live_revisions, private.auction_bid_revision_confirmations from public, anon, authenticated;
alter table public.proxy_bid_limits add column vehicle_revision_id uuid references public.vehicle_revisions(id);

create function private.auction_bid_is_current(p_bid uuid, p_round uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists(select 1 from private.auction_live_revisions where bid_round_id = p_round)
    or exists(select 1 from private.auction_live_revisions r
      join private.auction_bid_revision_confirmations c on c.revision_id = r.revision_id and c.bid_id = p_bid
      where r.bid_round_id = p_round);
$$;
revoke all on function private.auction_bid_is_current(uuid,uuid) from public, anon, authenticated;

create function private.record_new_bid_revision() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.auction_bid_revision_confirmations(bid_id, revision_id, confirmed_by)
    select new.id, revision_id, new.placed_by from private.auction_live_revisions where bid_round_id = new.bid_round_id
    on conflict do nothing;
  return new;
end;
$$;
revoke all on function private.record_new_bid_revision() from public, anon, authenticated;
create trigger bids_record_live_revision after insert on public.bids
for each row execute function private.record_new_bid_revision();

-- Patch only reviewed expressions in the current functions; fail on drift.
do $patch$
declare v_before text; v_after text;
begin
  v_before := pg_catalog.pg_get_functiondef('public.place_manual_bid_internal(uuid,bigint,uuid)'::regprocedure);
  v_after := replace(v_before,
    'where bid_round_id = p_bid_round_id
    order by amount_cents desc, created_at, id',
    'where bid_round_id = p_bid_round_id and private.auction_bid_is_current(id, p_bid_round_id)
    order by amount_cents desc, created_at, id');
  if v_after = v_before then raise exception 'live_edit_manual_bid_definition_drift'; end if;
  execute v_after;

  v_before := pg_catalog.pg_get_functiondef('private.close_bid_round_locked(uuid,uuid)'::regprocedure);
  v_after := replace(v_before,
    'where bid_round_id = p_bid_round_id and created_at < v_round.ends_at',
    'where bid_round_id = p_bid_round_id and created_at < v_round.ends_at and private.auction_bid_is_current(id, p_bid_round_id)');
  if v_after = v_before then raise exception 'live_edit_close_definition_drift'; end if;
  execute v_after;

  v_before := pg_catalog.pg_get_functiondef('private.resolve_proxy_bids(uuid)'::regprocedure);
  v_after := replace(v_before, 'where limits.bid_round_id = p_round and c.status = ''approved''',
    'where limits.bid_round_id = p_round and c.status = ''approved''
      and (not exists(select 1 from private.auction_live_revisions where bid_round_id = p_round)
        or limits.vehicle_revision_id = (select revision_id from private.auction_live_revisions where bid_round_id = p_round))');
  if v_after = v_before then raise exception 'live_edit_proxy_resolver_definition_drift'; end if;
  execute v_after;

  v_before := pg_catalog.pg_get_functiondef('public.set_proxy_bid(uuid,bigint)'::regprocedure);
  v_after := replace(v_before,
    'select maximum_cents into old_max from public.proxy_bid_limits where bid_round_id = p_bid_round_id and company_id = company;',
    'select maximum_cents into old_max from public.proxy_bid_limits where bid_round_id = p_bid_round_id and company_id = company
      and vehicle_revision_id is not distinct from (select revision_id from private.auction_live_revisions where bid_round_id = p_bid_round_id);');
  if v_after = v_before then raise exception 'live_edit_proxy_old_max_definition_drift'; end if;
  v_before := v_after;
  v_after := replace(v_before,
    'insert into public.proxy_bid_limits(bid_round_id, company_id, placed_by, maximum_cents) values(p_bid_round_id, company, auth.uid(), p_maximum_cents)',
    'insert into public.proxy_bid_limits(bid_round_id, company_id, placed_by, maximum_cents, vehicle_revision_id) values(p_bid_round_id, company, auth.uid(), p_maximum_cents, (select revision_id from private.auction_live_revisions where bid_round_id = p_bid_round_id))');
  if v_after = v_before then raise exception 'live_edit_proxy_insert_definition_drift'; end if;
  v_before := v_after;
  v_after := replace(v_before,
    'priority_at = case when excluded.maximum_cents > public.proxy_bid_limits.maximum_cents',
    'vehicle_revision_id = excluded.vehicle_revision_id, priority_at = case when excluded.vehicle_revision_id is distinct from public.proxy_bid_limits.vehicle_revision_id or excluded.maximum_cents > public.proxy_bid_limits.maximum_cents');
  if v_after = v_before then raise exception 'live_edit_proxy_update_definition_drift'; end if;
  execute v_after;
end;
$patch$;

-- Both old and new clients take the same round lock as amendments. Legacy
-- clients can still bid on unchanged rounds, never blindly on amended ones.
create function private.assert_auction_bid_revision(p_round uuid, p_revision uuid, p_legacy boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.bid_rounds; current_revision uuid;
begin
  if private.current_approved_company_id() is null then raise exception 'approved_company_required'; end if;
  select * into r from public.bid_rounds where id = p_round for update;
  if not found then raise exception 'bid_round_not_found'; end if;
  select vehicle_revision_id into current_revision from public.listings where id = r.listing_id;
  if p_legacy then
    if exists(select 1 from private.auction_live_revisions where bid_round_id = p_round) then raise exception 'stale_vehicle_revision'; end if;
  elsif p_revision is distinct from current_revision or p_revision is null then
    raise exception 'stale_vehicle_revision';
  end if;
end;
$$;
revoke all on function private.assert_auction_bid_revision(uuid,uuid,boolean) from public, anon, authenticated;
alter function public.place_bid(uuid,bigint,uuid) rename to place_bid_unversioned_internal;
alter function public.set_proxy_bid(uuid,bigint) rename to set_proxy_bid_unversioned_internal;
revoke all on function public.place_bid_unversioned_internal(uuid,bigint,uuid), public.set_proxy_bid_unversioned_internal(uuid,bigint) from public, anon, authenticated;

create function public.place_bid(p_bid_round_id uuid,p_amount_cents bigint,p_idempotency_key uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_auction_bid_revision(p_bid_round_id,null,true);
  return public.place_bid_unversioned_internal(p_bid_round_id,p_amount_cents,p_idempotency_key);
end;
$$;
create function public.place_bid_for_revision(p_bid_round_id uuid,p_amount_cents bigint,p_idempotency_key uuid,p_revision_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  perform private.assert_auction_bid_revision(p_bid_round_id,p_revision_id,false);
  result := public.place_bid_unversioned_internal(p_bid_round_id,p_amount_cents,p_idempotency_key);
  if not private.auction_bid_is_current((result->>'bid_id')::uuid,p_bid_round_id) then raise exception 'stale_vehicle_revision'; end if;
  return result;
end;
$$;
create function public.set_proxy_bid(p_bid_round_id uuid,p_maximum_cents bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_auction_bid_revision(p_bid_round_id,null,true);
  return public.set_proxy_bid_unversioned_internal(p_bid_round_id,p_maximum_cents);
end;
$$;
create function public.set_proxy_bid_for_revision(p_bid_round_id uuid,p_maximum_cents bigint,p_revision_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_auction_bid_revision(p_bid_round_id,p_revision_id,false);
  return public.set_proxy_bid_unversioned_internal(p_bid_round_id,p_maximum_cents);
end;
$$;
revoke all on function public.place_bid(uuid,bigint,uuid),public.place_bid_for_revision(uuid,bigint,uuid,uuid),public.set_proxy_bid(uuid,bigint),public.set_proxy_bid_for_revision(uuid,bigint,uuid) from public, anon, authenticated;
grant execute on function public.place_bid(uuid,bigint,uuid),public.place_bid_for_revision(uuid,bigint,uuid,uuid),public.set_proxy_bid(uuid,bigint),public.set_proxy_bid_for_revision(uuid,bigint,uuid) to authenticated;

create function public.confirm_auction_bid_revision(p_bid_round_id uuid,p_bid_id uuid,p_revision_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.bid_rounds; b public.bids; v_company uuid := private.current_approved_company_id(); v_highest uuid;
begin
  perform private.assert_auction_bid_revision(p_bid_round_id,p_revision_id,false);
  select * into r from public.bid_rounds where id=p_bid_round_id;
  if r.status <> 'active' or r.outcome_status <> 'pending' or clock_timestamp() >= r.ends_at or clock_timestamp() < r.starts_at then raise exception 'bid_round_closed'; end if;
  if not exists(select 1 from public.listings where id=r.listing_id and status='published') then raise exception 'listing_not_published'; end if;
  if not exists(select 1 from private.auction_live_revisions where bid_round_id=r.id and revision_id=p_revision_id) then raise exception 'auction_revision_not_changed'; end if;
  select * into b from public.bids where id=p_bid_id and bid_round_id=r.id and company_id=v_company and created_at < r.ends_at;
  if not found then raise exception 'own_bid_required'; end if;
  insert into private.auction_bid_revision_confirmations(bid_id,revision_id,confirmed_by)
    values(b.id,p_revision_id,auth.uid()) on conflict do nothing;
  if found then
    insert into public.audit_log(actor_id,action,entity_type,entity_id,after_data)
      values(auth.uid(),'bid.revision_confirmed','bid',b.id,jsonb_build_object('bid_round_id',r.id,'vehicle_revision_id',p_revision_id,'amount_cents',b.amount_cents));
  end if;
  select id into v_highest from public.bids where bid_round_id=r.id and private.auction_bid_is_current(id,r.id)
    order by amount_cents desc,created_at,id limit 1;
  update public.bid_rounds set highest_bid_id=v_highest where id=r.id;
  perform private.resolve_proxy_bids(r.id);
  return jsonb_build_object('bid_id',b.id,'amount_cents',b.amount_cents,'confirmed',true);
end;
$$;
revoke all on function public.confirm_auction_bid_revision(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.confirm_auction_bid_revision(uuid,uuid,uuid) to authenticated;

-- Preserve the published listing ID, round ID, deadline and all bid records.
-- Nonpublished applications retain the existing safe editing path.
create or replace function public.admin_record_material_change(
  p_application_id uuid,p_expected_revision_id uuid,p_mileage_km integer,p_damage_description text,
  p_technical_issues text,p_maintenance_description text,p_key_count integer,p_remarks text,p_reason text
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  a public.applications; c public.condition_reports; l public.listings; r public.bid_rounds;
  v_old public.vehicle_revisions; v_new uuid; v_number integer; v_before jsonb; v_after jsonb; v_photo_ids jsonb; v_count integer := 0;
begin
  if not private.is_staff() or not private.has_authenticated_session() then raise exception 'staff_required'; end if;
  if coalesce(char_length(trim(p_reason)) between 10 and 1000,false) is not true then raise exception 'invalid_change_reason'; end if;
  if p_mileage_km is not null and (p_mileage_km < 0 or p_mileage_km > 5000000) then raise exception 'invalid_mileage'; end if;
  if p_key_count is not null and (p_key_count < 0 or p_key_count > 10) then raise exception 'invalid_key_count'; end if;
  if greatest(char_length(coalesce(p_damage_description,'')),char_length(coalesce(p_technical_issues,'')),char_length(coalesce(p_maintenance_description,'')),char_length(coalesce(p_remarks,''))) > 4000 then raise exception 'invalid_material_text'; end if;
  select * into a from public.applications where id=p_application_id for update;
  if not found then raise exception 'application_not_found'; end if;
  if a.archived_at is not null then raise exception 'application_archived'; end if;
  if a.sold_at is not null or a.status='closed' then raise exception 'application_sold'; end if;
  select * into c from public.condition_reports where application_id=a.id for update;
  if not found then raise exception 'condition_report_not_found'; end if;
  select * into l from public.listings where application_id=a.id and status='published' order by created_at desc,id desc limit 1 for update;
  if p_expected_revision_id is distinct from l.vehicle_revision_id then raise exception 'stale_vehicle_revision'; end if;
  v_before := jsonb_build_object('mileageKm',c.mileage_km,'damageDescription',c.damage_description,'technicalIssues',c.technical_issues,'maintenanceDescription',c.maintenance_description,'keyCount',c.key_count,'remarks',c.remarks);
  v_after := jsonb_build_object('mileageKm',p_mileage_km,'damageDescription',nullif(trim(p_damage_description),''),'technicalIssues',nullif(trim(p_technical_issues),''),'maintenanceDescription',nullif(trim(p_maintenance_description),''),'keyCount',p_key_count,'remarks',nullif(trim(p_remarks),''));
  if v_before=v_after then raise exception 'material_change_no_changes'; end if;
  if l.id is not null then
    select * into r from public.bid_rounds where listing_id=l.id order by created_at desc,id desc limit 1 for update;
    if not found or r.status <> 'active' or r.outcome_status <> 'pending' or clock_timestamp() >= r.ends_at or clock_timestamp() < r.starts_at then raise exception 'auction_not_live'; end if;
    if exists(select 1 from public.deal_cases where application_id=a.id) or exists(select 1 from public.winner_reservations where bid_round_id=r.id) then raise exception 'auction_followup_started'; end if;
    select * into v_old from public.vehicle_revisions where id=l.vehicle_revision_id;
    if not found or v_old.vehicle_id is distinct from a.vehicle_id then raise exception 'stale_vehicle_revision'; end if;
    perform id from public.vehicles where id=a.vehicle_id for update;
    select coalesce(max(revision_number),0)+1 into v_number from public.vehicle_revisions where vehicle_id=a.vehicle_id;
    insert into public.vehicle_revisions(vehicle_id,revision_number,snapshot,material_change_reason,created_by)
      values(a.vehicle_id,v_number,jsonb_set(v_old.snapshot,'{condition}',v_after),trim(p_reason),auth.uid()) returning id into v_new;
    select coalesce(jsonb_agg(id order by id),'[]'::jsonb) into v_photo_ids from public.vehicle_photos where application_id=a.id and vehicle_revision_id=v_old.id and review_status='approved' and removed_at is null;
    update public.vehicle_photos set vehicle_revision_id=v_new where application_id=a.id and vehicle_revision_id=v_old.id and review_status='approved' and removed_at is null;
    update public.listings set vehicle_revision_id=v_new where id=l.id;
    insert into private.auction_live_revisions(bid_round_id,revision_id,changed_at) values(r.id,v_new,clock_timestamp())
      on conflict(bid_round_id) do update set revision_id=excluded.revision_id,changed_at=excluded.changed_at;
    -- The prior amounts are retained in bids; the active highest pointer is
    -- rebuilt from explicit confirmations/new offers on this new revision.
    update public.bid_rounds set highest_bid_id=null where id=r.id;
    select count(*) into v_count from public.bids where bid_round_id=r.id;
    insert into public.notification_outbox(event_type,entity_type,entity_id,recipient,payload,idempotency_key)
      select 'bid_round.vehicle_updated','bid_round',r.id,company.email,
        jsonb_build_object('bid_round_id',r.id,'listing_id',l.id,'revision_id',v_new,'company_id',company.id),
        'bid_round.vehicle_updated:'||r.id::text||':'||v_new::text||':'||company.id::text
      from public.companies company where company.status='approved'
        and exists(select 1 from public.bids b where b.bid_round_id=r.id and b.company_id=company.id)
      on conflict(idempotency_key) do nothing;
  end if;
  update public.condition_reports set mileage_km=p_mileage_km,damage_description=nullif(trim(p_damage_description),''),technical_issues=nullif(trim(p_technical_issues),''),maintenance_description=nullif(trim(p_maintenance_description),''),key_count=p_key_count,remarks=nullif(trim(p_remarks),''),updated_at=clock_timestamp() where application_id=a.id;
  insert into public.audit_log(actor_id,action,entity_type,entity_id,before_data,after_data)
    values(auth.uid(),'vehicle.material_change_recorded','application',a.id,v_before,v_after||jsonb_build_object('application_id',a.id,'reason',trim(p_reason),'previous_revision_id',l.vehicle_revision_id,'new_revision_id',v_new,'bid_round_id',r.id,'original_ends_at',r.ends_at,'photo_ids',v_photo_ids,'prior_bids_retained',v_count));
  return jsonb_build_object('listing_withdrawn',false,'cancelled_bid_round_id',null,'requires_republication',false,'live_updated',l.id is not null,'prior_bids_retained',v_count);
end;
$$;

-- A new entrypoint means the new UI fails closed on a database that has not
-- received the migration, rather than calling the old cancelling function.
create function public.admin_record_live_vehicle_change(
  p_application_id uuid,p_expected_revision_id uuid,p_mileage_km integer,p_damage_description text,
  p_technical_issues text,p_maintenance_description text,p_key_count integer,p_remarks text,p_reason text
) returns jsonb language sql security invoker set search_path = '' as $$
  select public.admin_record_material_change(p_application_id,p_expected_revision_id,p_mileage_km,p_damage_description,p_technical_issues,p_maintenance_description,p_key_count,p_remarks,p_reason);
$$;
revoke all on function public.admin_record_live_vehicle_change(uuid,uuid,integer,text,text,text,integer,text,text) from public, anon, authenticated;
grant execute on function public.admin_record_live_vehicle_change(uuid,uuid,integer,text,text,text,integer,text,text) to authenticated;

-- Guard against selection of an old, unconfirmed offer by another admin route.
create function private.guard_confirmed_deal_bid() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.selected_bid_id is not null and exists(select 1 from public.bids b where b.id=new.selected_bid_id and not private.auction_bid_is_current(b.id,b.bid_round_id)) then
    raise exception 'bid_revision_confirmation_required';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_confirmed_deal_bid() from public, anon, authenticated;
create trigger deal_selected_bid_revision before insert or update of selected_bid_id on public.deal_cases
for each row execute function private.guard_confirmed_deal_bid();

-- The existing authorization and photo filtering stay in the original RPC.
alter function public.get_dealer_listing(uuid) rename to get_dealer_listing_base_internal;
revoke all on function public.get_dealer_listing_base_internal(uuid) from public, anon, authenticated;
create function public.get_dealer_listing(p_listing_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb; v_round uuid; v_revision uuid; v_changed timestamptz; v_pending jsonb; v_history jsonb;
begin
  result := public.get_dealer_listing_base_internal(p_listing_id);
  v_round := (result#>>'{round,id}')::uuid;
  select vehicle_revision_id into v_revision from public.listings where id=p_listing_id;
  select changed_at into v_changed from private.auction_live_revisions where bid_round_id=v_round;
  if v_changed is not null then
    select jsonb_build_object('id',b.id,'amountCents',b.amount_cents) into v_pending
      from public.bids b where b.bid_round_id=v_round and b.company_id=private.current_approved_company_id()
      and not private.auction_bid_is_current(b.id,v_round)
      and not exists(select 1 from public.bids confirmed where confirmed.bid_round_id=v_round and confirmed.company_id=b.company_id and confirmed.amount_cents>=b.amount_cents and private.auction_bid_is_current(confirmed.id,v_round))
      order by b.amount_cents desc,b.created_at,b.id limit 1;
  end if;
  select coalesce(jsonb_agg(item.value || jsonb_build_object('isHighest',coalesce((item.value->>'isHighest')::boolean,false),'confirmedForRevision',private.auction_bid_is_current((item.value->>'id')::uuid,v_round)) order by item.ordinality),'[]'::jsonb)
    into v_history from jsonb_array_elements(result->'bidHistory') with ordinality item(value,ordinality);
  return result||jsonb_build_object('vehicleRevisionId',v_revision,'vehicleUpdatedAt',v_changed,'pendingOwnBid',v_pending,'bidHistory',v_history);
end;
$$;
revoke all on function public.get_dealer_listing(uuid) from public, anon, authenticated;
grant execute on function public.get_dealer_listing(uuid) to authenticated;

-- After a live amendment there can be historic bids but no current highest bid.
do $history$
declare v_before text; v_after text;
begin
  v_before := pg_catalog.pg_get_functiondef('public.list_my_bids()'::regprocedure);
  v_after := replace(v_before,'''isHighest'', b.id = br.highest_bid_id','''isHighest'', coalesce(b.id = br.highest_bid_id,false), ''confirmedForRevision'', private.auction_bid_is_current(b.id,br.id)');
  if v_before=v_after then raise exception 'live_edit_my_bids_definition_drift'; end if;
  execute v_after;
end;
$history$;

-- Capability is returned only after all of the preceding migration has succeeded.
do $capability$
declare v_before text; v_after text;
begin
  v_before := pg_catalog.pg_get_functiondef('public.get_admin_case_state(uuid)'::regprocedure);
  v_after := replace(v_before,'''currentPublishedRevisionId'', (','''liveAuctionEditsEnabled'', true, ''currentPublishedRevisionId'', (');
  if v_before=v_after then raise exception 'live_edit_admin_capability_definition_drift'; end if;
  execute v_after;
end;
$capability$;

-- A completed sale is distinct from an ordinary closed or archived application.
alter table public.applications
  add column sold_at timestamptz,
  add column sold_by uuid references auth.users(id),
  add constraint application_sold_state check (
    (sold_at is null and sold_by is null)
    or (sold_at is not null and sold_by is not null and status = 'closed')
  );

create function private.prevent_sold_application_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_application_id uuid; v_sold_at timestamptz;
begin
  if tg_table_name = 'applications' then
    if old.sold_at is not null and (
      new.sold_at is distinct from old.sold_at or new.sold_by is distinct from old.sold_by or new.status <> 'closed'
    ) then raise exception 'application_sold'; end if;
    return new;
  elsif tg_table_name in ('listings','deal_cases','appointments','sale_agreements') then
    if tg_table_name = 'listings' then
      if new.status <> 'published' then return new; end if;
    end if;
    v_application_id := new.application_id;
  else
    if new.status not in ('active','scheduled') then return new; end if;
    select application_id into v_application_id from public.listings where id = new.listing_id;
  end if;
  select sold_at into v_sold_at from public.applications where id = v_application_id for share;
  if v_sold_at is not null then raise exception 'application_sold'; end if;
  return new;
end;
$$;
revoke all on function private.prevent_sold_application_activity() from public, anon, authenticated;
create trigger prevent_sold_status_change before update on public.applications
  for each row execute function private.prevent_sold_application_activity();
create trigger prevent_sold_listing before insert or update of status on public.listings
  for each row execute function private.prevent_sold_application_activity();
create trigger prevent_sold_round before insert or update of status on public.bid_rounds
  for each row execute function private.prevent_sold_application_activity();
create trigger prevent_sold_deal before insert on public.deal_cases
  for each row execute function private.prevent_sold_application_activity();
create trigger prevent_sold_appointment before insert on public.appointments
  for each row execute function private.prevent_sold_application_activity();
create trigger prevent_sold_agreement before insert on public.sale_agreements
  for each row execute function private.prevent_sold_application_activity();

create function public.admin_mark_application_sold(p_application_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_app public.applications; v_deal public.deal_cases; v_now timestamptz;
begin
  if not private.has_authenticated_session() or not private.is_staff(array['admin']::public.staff_role[])
  then raise exception 'admin_required'; end if;
  select * into v_app from public.applications where id = p_application_id for update;
  if not found then raise exception 'application_not_found'; end if;
  if v_app.sold_at is not null then return; end if;
  if v_app.archived_at is not null then raise exception 'application_archived'; end if;
  if v_app.status = 'draft' then raise exception 'submitted_application_required'; end if;

  -- Serialize against bidding, finalization and winner follow-up without deleting history.
  perform br.id from public.bid_rounds br join public.listings l on l.id = br.listing_id
    where l.application_id = p_application_id order by br.id for update of br;
  perform wr.id from public.winner_reservations wr join public.bid_rounds br on br.id = wr.bid_round_id
    join public.listings l on l.id = br.listing_id where l.application_id = p_application_id
    order by wr.id for update of wr;
  perform id from public.appointments where application_id = p_application_id order by id for update;
  perform id from public.sale_agreements where application_id = p_application_id order by id for update;
  select * into v_deal from public.deal_cases where application_id = p_application_id for update;

  if exists(select 1 from public.bid_rounds br join public.listings l on l.id = br.listing_id
      where l.application_id = p_application_id and br.outcome_status = 'disputed')
    or exists(select 1 from public.winner_reservations wr join public.bid_rounds br on br.id = wr.bid_round_id
      join public.listings l on l.id = br.listing_id where l.application_id = p_application_id and wr.status = 'disputed')
    or exists(select 1 from public.sale_agreements where application_id = p_application_id and status = 'disputed')
  then raise exception 'sale_disputed'; end if;

  -- This administrative status never fabricates either party's agreement.
  if v_deal.id is not null and v_deal.status = 'agreed' then
    if not exists(select 1 from public.sale_agreements sa join public.winner_reservations wr on wr.id = sa.winner_reservation_id
      where sa.application_id = p_application_id and sa.status = 'agreed'
        and sa.dealer_confirmed_at is not null and sa.seller_confirmed_at is not null
        and wr.bid_id = v_deal.selected_bid_id)
    then raise exception 'sale_agreement_required'; end if;
  elsif (v_deal.id is not null and v_deal.status not in ('completed','not_sold','withdrawn'))
    or (v_deal.id is null and (exists(select 1 from public.appointments where application_id = p_application_id)
      or exists(select 1 from public.sale_agreements where application_id = p_application_id)))
  then raise exception 'sale_followup_active'; end if;

  v_now := clock_timestamp();
  if v_deal.status = 'agreed' then
    -- Existing fee snapshots and the existing invoice-draft trigger remain authoritative.
    update public.deal_cases set status = 'completed', completed_at = v_now, updated_at = v_now where id = v_deal.id;
  end if;
  update public.bid_rounds set status = 'cancelled'
    where listing_id in (select id from public.listings where application_id = p_application_id)
      and status in ('active','scheduled');
  update public.listings set status = 'withdrawn', withdrawn_at = coalesce(withdrawn_at, v_now)
    where application_id = p_application_id and status = 'published';
  if v_deal.id is null then
    update public.winner_reservations set status = 'released', released_at = v_now
      where bid_round_id in (select br.id from public.bid_rounds br join public.listings l on l.id = br.listing_id
        where l.application_id = p_application_id) and status = 'reserved';
  end if;
  update public.applications set status = 'closed', sold_at = v_now, sold_by = auth.uid(), updated_at = v_now
    where id = p_application_id;
  update public.notification_outbox set status = 'cancelled', last_error = 'application_sold'
    where event_type = 'listing.published' and status in ('pending','failed')
      and entity_id in (select id from public.listings where application_id = p_application_id);
  insert into public.audit_log(actor_id, action, entity_type, entity_id, before_data, after_data)
    values(auth.uid(), 'application.sold', 'application', p_application_id,
      jsonb_build_object('status',v_app.status,'dealStatus',v_deal.status),
      jsonb_build_object('status','sold','soldAt',v_now,'completedDealId',case when v_deal.status = 'agreed' then v_deal.id end));
end;
$$;
revoke all on function public.admin_mark_application_sold(uuid) from public, anon, authenticated;
grant execute on function public.admin_mark_application_sold(uuid) to authenticated;

-- Extend only the existing staff projections; preserve their guards and ACLs.
do $$
declare v_signature text; v_before text; v_after text;
begin
  foreach v_signature in array array['public.get_admin_application(uuid)','public.list_admin_applications()'] loop
    v_before := pg_get_functiondef(v_signature::regprocedure);
    v_after := replace(v_before,'''archivedAt'', a.archived_at,','''archivedAt'', a.archived_at, ''soldAt'', a.sold_at,');
    if v_signature = 'public.list_admin_applications()' then
      v_after := replace(v_after,'''canRestartAuction'', a.archived_at is null','''canRestartAuction'', a.archived_at is null and a.sold_at is null');
    end if;
    if v_after = v_before then raise exception 'sold_projection_not_applied: %',v_signature; end if;
    execute v_after;
  end loop;
end;
$$;

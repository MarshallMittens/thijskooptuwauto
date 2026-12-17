-- Internal tracking only. A recorded offer never places a bid on the auction platform.
create table public.insolvency_curators (
  id uuid primary key default gen_random_uuid(),
  source_id text unique check (length(source_id) between 1 and 250),
  name text not null check (length(name) <= 250 and name ~ '[^[:space:]]'),
  office text check (length(office) between 1 and 250),
  email text check (length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  phone text check (length(phone) between 1 and 50 and phone !~ '[[:cntrl:]]'),
  relationship text not null default 'new' check (relationship in ('new','asked','listed','declined')),
  created_at timestamptz not null default now()
);

create table public.insolvency_cases (
  id uuid primary key default gen_random_uuid(),
  source_id text unique check (length(source_id) between 1 and 250),
  case_number text unique check (case_number ~ '^[A-Z0-9][A-Z0-9./-]{2,63}$'),
  company text not null check (length(company) <= 250 and company ~ '[^[:space:]]'),
  city text check (length(city) between 1 and 150),
  declared_on date check (isfinite(declared_on)),
  source_url text check (length(source_url) <= 2048 and source_url ~ '^https://[a-zA-Z0-9][a-zA-Z0-9.-]*(:[0-9]{1,5})?([/?#][^[:space:][:cntrl:]]*)?$'),
  -- An auction listing alone does not establish a case number or declaration date.
  constraint insolvency_case_identity check (
    (case_number is not null and declared_on is not null)
    or (source_id is null and source_url is not null and source_url ~ '^https://geveild[.]com/faillissement/[a-z0-9-]+/$')
  ),
  curator_id uuid references public.insolvency_curators(id) on delete set null,
  curator_manual boolean not null default false,
  sector text check (length(sector) between 1 and 150),
  stars smallint not null default 0 check (stars in (0,4,5)),
  vehicles text[] not null default '{}' check (cardinality(vehicles) <= 32 and length(vehicles::text) <= 2048),
  ownership_hint text not null default 'unknown' check (ownership_hint in ('unknown','owned','lease','mixed','none')),
  sale_hint text not null default 'unknown' check (sale_hint in ('unknown','open','sold')),
  score integer not null default 0 check (score between 0 and 100),
  report_on date check (isfinite(report_on)),
  terminated_on date check (isfinite(terminated_on)),
  stage text not null default 'new' check (stage in ('new','review','contacted','bid','won','closed')),
  ownership text not null default 'unknown' check (ownership in ('unknown','owned','lease','mixed','none')),
  evidence text check (length(evidence) <= 2000),
  constraint insolvency_evidence_required check (ownership = 'unknown' or (evidence is not null and evidence ~ '[^[:space:]]')),
  sale_url text check (length(sale_url) <= 2048 and sale_url ~ '^https://[a-zA-Z0-9][a-zA-Z0-9.-]*(:[0-9]{1,5})?([/?#][^[:space:][:cntrl:]]*)?$'),
  follow_up date check (isfinite(follow_up)),
  signal_at timestamptz not null default now(),
  seen_at timestamptz,
  mailed_at timestamptz,
  created_at timestamptz not null default now(),
  revision integer not null default 1
);
create unique index insolvency_geveild_listing on public.insolvency_cases(source_url)
  where source_id is null and source_url ~ '^https://geveild[.]com/faillissement/[a-z0-9-]+/$';
create index insolvency_cases_curator on public.insolvency_cases(curator_id);
create index insolvency_cases_signals on public.insolvency_cases(signal_at desc);
create index insolvency_cases_follow_up on public.insolvency_cases(follow_up) where follow_up is not null;

create table public.insolvency_events (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.insolvency_cases(id) on delete cascade,
  kind text not null check (kind in ('note','call','email','bid')),
  note text not null check (length(note) <= 2000 and note ~ '[^[:space:]]'),
  amount_cents bigint,
  constraint insolvency_offer_amount check (
    (kind = 'bid' and amount_cents is not null and amount_cents between 1 and 9999999999)
    or (kind <> 'bid' and amount_cents is null)
  ),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  request_id uuid not null unique
);
create index insolvency_events_history on public.insolvency_events(case_id, created_at desc);
create index insolvency_events_creator on public.insolvency_events(created_by);

create table public.insolvency_sync (
  id integer primary key check (id = 1),
  locked_until timestamptz not null default '-infinity',
  last_success timestamptz,
  last_attempt timestamptz,
  error_code text check (length(error_code) <= 100),
  checked integer not null default 0 check (checked >= 0),
  pending_reports integer not null default 0 check (pending_reports >= 0),
  pending_since date,
  notify_error boolean not null default false,
  geveild_feed jsonb check (geveild_feed is null or (
    jsonb_typeof(geveild_feed) = 'object' and jsonb_typeof(geveild_feed->'updated') = 'string'
    and jsonb_typeof(geveild_feed->'items') = 'array'
  ) is true),
  geveild_checked_at timestamptz,
  geveild_failed boolean not null default false
);
insert into public.insolvency_sync(id) values (1);

-- Only a deduplication key is retained for each scanned report.
create table public.insolvency_scans (
  key text primary key check (length(key) between 1 and 250),
  created_at timestamptz not null default now()
);
create index insolvency_scans_age on public.insolvency_scans(created_at);

alter table public.insolvency_cases enable row level security;
alter table public.insolvency_curators enable row level security;
alter table public.insolvency_events enable row level security;
alter table public.insolvency_sync enable row level security;
alter table public.insolvency_scans enable row level security;

revoke all on public.insolvency_cases, public.insolvency_curators, public.insolvency_events,
  public.insolvency_sync, public.insolvency_scans from public, anon, authenticated, service_role;

grant select, insert, update, delete on public.insolvency_cases, public.insolvency_curators to service_role;
grant select, update on public.insolvency_sync to service_role;
grant select, insert, delete on public.insolvency_scans to service_role;

grant select on public.insolvency_cases, public.insolvency_curators, public.insolvency_events,
  public.insolvency_sync to authenticated;
grant insert (case_number, company, city, declared_on, source_url, curator_id, sector, stars, vehicles, ownership_hint, sale_hint, score),
      update (stage, ownership, evidence, sale_url, follow_up, seen_at, curator_id, case_number, declared_on)
  on public.insolvency_cases to authenticated;
grant insert (name, office, email, phone), update (office, email, phone, relationship)
  on public.insolvency_curators to authenticated;

create policy insolvency_cases_read on public.insolvency_cases for select to authenticated
  using ((select private.has_authenticated_session() and private.is_staff(array['admin']::public.staff_role[])));
create policy insolvency_cases_manual on public.insolvency_cases for insert to authenticated
  with check (source_id is null and (declared_on is null or declared_on <= (now() at time zone 'Europe/Amsterdam')::date)
    and (select private.has_authenticated_session() and private.is_staff(array['admin']::public.staff_role[])));
create policy insolvency_cases_edit on public.insolvency_cases for update to authenticated
  using ((select private.has_authenticated_session() and private.is_staff(array['admin']::public.staff_role[])))
  with check ((select private.has_authenticated_session() and private.is_staff(array['admin']::public.staff_role[])));
create policy insolvency_curators_read on public.insolvency_curators for select to authenticated
  using ((select private.has_authenticated_session() and private.is_staff(array['admin']::public.staff_role[])));
create policy insolvency_curators_manual on public.insolvency_curators for insert to authenticated
  with check (source_id is null and (select private.has_authenticated_session() and private.is_staff(array['admin']::public.staff_role[])));
create policy insolvency_curators_edit on public.insolvency_curators for update to authenticated
  using ((select private.has_authenticated_session() and private.is_staff(array['admin']::public.staff_role[])))
  with check ((select private.has_authenticated_session() and private.is_staff(array['admin']::public.staff_role[])));
create policy insolvency_events_read on public.insolvency_events for select to authenticated
  using ((select private.has_authenticated_session() and private.is_staff(array['admin']::public.staff_role[])));
create policy insolvency_sync_read on public.insolvency_sync for select to authenticated
  using ((select private.has_authenticated_session() and private.is_staff(array['admin']::public.staff_role[])));

create function private.revise_insolvency_case()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if current_user = 'authenticated' and (
    (old.case_number is not null and new.case_number is distinct from old.case_number)
    or (old.declared_on is not null and new.declared_on is distinct from old.declared_on)
    or (old.declared_on is null and new.declared_on > (now() at time zone 'Europe/Amsterdam')::date)
  ) then
    raise exception 'invalid_case_identity';
  end if;
  if new.stage = 'bid' and old.stage <> 'bid' then
    if not exists (select 1 from public.insolvency_events where case_id = new.id and kind = 'bid') then
      raise exception 'bid_event_required';
    end if;
  end if;
  if current_user = 'authenticated' and new.curator_id is distinct from old.curator_id then
    new.curator_manual := new.curator_id is not null;
  end if;
  if current_user = 'authenticated' and new.seen_at is not null and new.seen_at is distinct from old.seen_at then
    new.seen_at := clock_timestamp();
  end if;
  new.revision := old.revision;
  if (to_jsonb(new) - 'mailed_at') is distinct from (to_jsonb(old) - 'mailed_at') then
    new.revision := old.revision + 1;
  end if;
  return new;
end;
$$;
revoke all on function private.revise_insolvency_case() from public, anon, authenticated, service_role;
create trigger insolvency_case_revision before update on public.insolvency_cases
  for each row execute function private.revise_insolvency_case();

-- This is the only insert path for the append-only history. The caller cannot
-- supply the operator or timestamp. Serialize checks with edits to this case.
create function public.log_insolvency_event(
  p_case_id uuid, p_kind text, p_note text, p_amount_cents bigint, p_request_id uuid
) returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_case public.insolvency_cases%rowtype;
  v_previous public.insolvency_events%rowtype;
begin
  if not private.has_authenticated_session() or not private.is_staff(array['admin']::public.staff_role[]) then
    raise exception 'admin_required';
  end if;
  if p_request_id is null or p_kind is null or p_kind not in ('note','call','email','bid')
    or p_note is null or p_note !~ '[^[:space:]]' or length(p_note) > 2000
    or (p_kind = 'bid' and (p_amount_cents is null or p_amount_cents not between 1 and 9999999999))
    or (p_kind <> 'bid' and p_amount_cents is not null) then
    raise exception 'invalid_event';
  end if;
  select * into v_case from public.insolvency_cases where id = p_case_id for update;
  if not found then raise exception 'case_not_found'; end if;
  select * into v_previous from public.insolvency_events where request_id = p_request_id;
  if found then
    if v_previous.case_id = p_case_id and v_previous.created_by = auth.uid()
      and v_previous.kind = p_kind and v_previous.note = p_note
      and v_previous.amount_cents is not distinct from p_amount_cents then
      return;
    end if;
    raise exception 'request_conflict';
  end if;
  if p_kind = 'bid' and (v_case.ownership not in ('owned','mixed') or v_case.evidence is null
    or v_case.terminated_on is not null or v_case.stage in ('won','closed')) then
    raise exception 'bid_not_allowed';
  end if;
  insert into public.insolvency_events (case_id, kind, note, amount_cents, request_id)
  values (p_case_id, p_kind, p_note, p_amount_cents, p_request_id)
  on conflict (request_id) do nothing;
  if not found then raise exception 'request_conflict'; end if;
  if p_kind = 'bid' then
    update public.insolvency_cases set stage = 'bid' where id = p_case_id;
  end if;
end;
$$;
revoke all on function public.log_insolvency_event(uuid,text,text,bigint,uuid) from public, anon, authenticated, service_role;
grant execute on function public.log_insolvency_event(uuid,text,text,bigint,uuid) to authenticated;

-- Delete linked history through the FK. Keep independently maintained contacts
-- and do-not-contact preferences even after the last imported case expires.
create function public.prune_insolvency_data()
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  delete from public.insolvency_scans where created_at < now() - interval '35 days';
  delete from public.insolvency_cases
    where source_id is not null and terminated_on < (now() at time zone 'Europe/Amsterdam')::date - 170;
  delete from public.insolvency_curators c
    where c.source_id is not null and c.relationship = 'new'
      and c.office is null and c.phone is null and c.email is null
      and not exists (select 1 from public.insolvency_cases where curator_id = c.id);
end;
$$;
revoke all on function public.prune_insolvency_data() from public, anon, authenticated, service_role;
grant execute on function public.prune_insolvency_data() to service_role;

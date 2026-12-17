-- Store an individual lot against the exact notice and auction day.
-- Hiding a match retains its URL so a later import cannot silently restore it.
create table public.insolvency_vehicle_lots (
  id uuid primary key default gen_random_uuid(),
  source_url text not null check (
    source_url ~ '^https://geveild[.]com/faillissement/[a-z0-9][a-z0-9-]{0,249}/$'
  ),
  auction_date date not null check (isfinite(auction_date)),
  lot_url text not null unique check (
    length(lot_url) <= 512 and (
      lot_url ~ '^https://geveild[.]com/kavel/[a-z0-9][a-z0-9-]*-[0-9]+/$'
      or lot_url ~ '^https://www[.]troostwijkauctions[.]com/(nl/|en/)?l/[a-zA-Z0-9-]+-A[0-9]+-[0-9]+-[0-9]+$'
    )
  ),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index insolvency_vehicle_lots_auction_date on public.insolvency_vehicle_lots(auction_date);

alter table public.insolvency_vehicle_lots enable row level security;
revoke all on public.insolvency_vehicle_lots from public, anon, authenticated, service_role;
grant select, insert (source_url, auction_date, lot_url), delete on public.insolvency_vehicle_lots to service_role;
grant select, insert (source_url, auction_date, lot_url), update (hidden) on public.insolvency_vehicle_lots to authenticated;

create policy insolvency_vehicle_lots_read on public.insolvency_vehicle_lots for select to authenticated
  using ((select private.has_authenticated_session() and private.is_staff(array['admin']::public.staff_role[])));
create policy insolvency_vehicle_lots_add on public.insolvency_vehicle_lots for insert to authenticated
  with check (
    auction_date >= (now() at time zone 'Europe/Amsterdam')::date
    and (select private.has_authenticated_session() and private.is_staff(array['admin']::public.staff_role[]))
  );
create policy insolvency_vehicle_lots_visibility on public.insolvency_vehicle_lots for update to authenticated
  using (
    auction_date >= (now() at time zone 'Europe/Amsterdam')::date
    and (select private.has_authenticated_session() and private.is_staff(array['admin']::public.staff_role[]))
  )
  with check (
    auction_date >= (now() at time zone 'Europe/Amsterdam')::date
    and (select private.has_authenticated_session() and private.is_staff(array['admin']::public.staff_role[]))
  );

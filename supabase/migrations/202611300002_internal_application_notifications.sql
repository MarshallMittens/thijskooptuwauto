-- Addresses are configured outside Git, only by the database owner.
create table public.application_alert_recipients (
  email text primary key check (email = lower(trim(email)) and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  enabled boolean not null default true
);
alter table public.application_alert_recipients enable row level security;
revoke all on public.application_alert_recipients from public, anon, authenticated, service_role;
grant select on public.application_alert_recipients to service_role;

create function private.queue_internal_application_notifications()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notification_outbox(event_type, entity_type, entity_id, recipient, payload, idempotency_key)
  select 'application.internal_received', 'application', new.id, r.email,
    jsonb_build_object('application_id', new.id),
    'application.internal_received:' || new.id::text || ':' || md5(r.email)
  from public.application_alert_recipients r where r.enabled
  on conflict (idempotency_key) do nothing;
  return new;
end;
$$;
revoke all on function private.queue_internal_application_notifications() from public, anon, authenticated, service_role;
create trigger application_internal_notifications
after insert on public.applications for each row when (new.status = 'submitted')
execute function private.queue_internal_application_notifications();

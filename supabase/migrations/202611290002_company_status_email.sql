-- Persist a dealer-account decision in the same transaction as the existing
-- admin-only status change. Existing companies are deliberately not backfilled.
alter table public.companies add column status_email_version uuid;

-- updated_at also changes on repeated decisions and unrelated edits. A separate
-- version changes only when the status actually changes, including two genuine
-- transitions within one transaction.
create function private.set_company_status_email_version()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    new.status_email_version := gen_random_uuid();
  end if;
  return new;
end;
$$;

revoke all on function private.set_company_status_email_version() from public, anon, authenticated, service_role;

create trigger company_status_email_version
before update of status on public.companies
for each row when (old.status is distinct from new.status)
execute function private.set_company_status_email_version();

create function private.queue_company_status_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is not distinct from old.status or new.status not in ('approved', 'blocked') then
    return new;
  end if;

  insert into public.notification_outbox (
    event_type, entity_type, entity_id, recipient, payload, idempotency_key
  ) values (
    'company.status_changed', 'company', new.id, new.email,
    jsonb_build_object(
      'company_id', new.id,
      'status', new.status,
      'previous_status', old.status,
      'changed_at', new.updated_at,
      'status_version', new.status_email_version
    ),
    'company.status_changed:' || new.id::text || ':' || new.status::text || ':' || new.status_email_version::text
  ) on conflict (idempotency_key) do nothing;
  return new;
end;
$$;

revoke all on function private.queue_company_status_email() from public, anon, authenticated, service_role;

create trigger company_status_email
after update of status on public.companies
for each row when (old.status is distinct from new.status)
execute function private.queue_company_status_email();

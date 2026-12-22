-- A photo handoff is not an application or a photo-upload grant.
create table private.application_photo_handoffs (
  attempt_id uuid primary key,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  actor_key text not null check (actor_key ~ '^[0-9a-f]{64}$'),
  payload jsonb check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 65536),
  claimed boolean not null default false,
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  check (not claimed or payload is null)
);
alter table private.application_photo_handoffs enable row level security;
revoke all on private.application_photo_handoffs from public, anon, authenticated, service_role;
create index photo_handoffs_expiry on private.application_photo_handoffs (expires_at);
create index photo_handoffs_actor on private.application_photo_handoffs (actor_key, expires_at);

create function public.application_photo_handoff(
  p_action text, p_token_hash text, p_attempt uuid default null,
  p_payload jsonb default null, p_actor text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item private.application_photo_handoffs;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then raise exception 'invalid_token'; end if;
  if p_action = 'issue' then
    if p_actor is null or p_actor !~ '^[0-9a-f]{64}$' or p_attempt is null or p_payload is null
       or not (p_payload ?& array['vehicle','condition'])
       or (p_payload - 'vehicle' - 'condition') <> '{}'::jsonb then raise exception 'invalid_handoff'; end if;
    -- Serialize concurrent new attempts from one address. Cancelled rows retain no answers.
    perform pg_advisory_xact_lock(hashtextextended(p_actor, 0));
    if (select count(*) from private.application_photo_handoffs
        where actor_key = p_actor and expires_at > now() and attempt_id <> p_attempt) >= 30 then
      return '{"state":"limited"}'::jsonb;
    end if;
    insert into private.application_photo_handoffs as h (attempt_id, token_hash, payload, actor_key)
      values (p_attempt, p_token_hash, p_payload, p_actor)
    on conflict (attempt_id) do update set token_hash = excluded.token_hash,
      payload = excluded.payload, actor_key = excluded.actor_key, expires_at = excluded.expires_at, claimed = false
      where not h.claimed or h.expires_at <= now()
    returning * into item;
    if not found then return '{"state":"claimed"}'::jsonb; end if;
    return jsonb_build_object('state', 'ready', 'expiresAt', item.expires_at);
  end if;

  select * into item from private.application_photo_handoffs
    where token_hash = p_token_hash and expires_at > now()
    for update;
  if not found then return '{"state":"invalid"}'::jsonb; end if;
  if p_action = 'claim' and item.payload is not null then
    update private.application_photo_handoffs set payload = null, claimed = true where attempt_id = item.attempt_id;
    return jsonb_build_object('state', 'received', 'attempt', item.attempt_id, 'payload', item.payload);
  end if;
  if p_action in ('status', 'cancel') and p_attempt = item.attempt_id then
    if item.claimed then return '{"state":"claimed"}'::jsonb; end if;
    if p_action = 'cancel' then
      update private.application_photo_handoffs set payload = null where attempt_id = item.attempt_id;
    elsif item.payload is not null then
      return '{"state":"ready"}'::jsonb;
    end if;
  end if;
  return '{"state":"invalid"}'::jsonb;
end;
$$;
revoke all on function public.application_photo_handoff(text,text,uuid,jsonb,text) from public, anon, authenticated;
grant execute on function public.application_photo_handoff(text,text,uuid,jsonb,text) to service_role;

-- Expiry is enforced on access even between cleanup runs.
select cron.schedule('expire_application_photo_handoffs', '*/5 * * * *',
  'delete from private.application_photo_handoffs where expires_at <= now()');

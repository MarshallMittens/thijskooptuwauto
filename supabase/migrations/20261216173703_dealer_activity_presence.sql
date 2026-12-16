create table private.dealer_activity (
 company_id uuid not null references public.companies(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 last_seen_at timestamptz not null,
 primary key(company_id,user_id)
);
create index dealer_activity_user_idx on private.dealer_activity(user_id);
alter table private.dealer_activity enable row level security;
revoke all on private.dealer_activity from public,anon,authenticated,service_role;

create function public.record_dealer_activity() returns void
language plpgsql security definer set search_path = '' as $$
declare v_company uuid; v_now timestamptz := clock_timestamp();
begin
 if not private.has_authenticated_session() then raise exception 'authentication_required'; end if;
 v_company := private.current_approved_company_id();
 if v_company is null then raise exception 'approved_company_required'; end if;
 insert into private.dealer_activity(company_id,user_id,last_seen_at) values(v_company,auth.uid(),v_now)
 on conflict(company_id,user_id) do update set last_seen_at=excluded.last_seen_at
 where private.dealer_activity.last_seen_at < v_now - interval '20 seconds';
end;
$$;
revoke all on function public.record_dealer_activity() from public,anon,authenticated,service_role;
grant execute on function public.record_dealer_activity() to authenticated;

create function public.get_admin_dealer_activity()
returns table(company_id uuid,last_seen_at timestamptz,is_online boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
 if not private.has_authenticated_session() or not private.is_staff() then raise exception 'staff_required'; end if;
 return query select c.id, max(a.last_seen_at), coalesce(bool_or(
   a.last_seen_at > now() - interval '2 minutes' and c.status='approved'
   and exists(select 1 from public.company_memberships m join public.profiles p on p.id=m.user_id
     where m.company_id=c.id and m.user_id=a.user_id and m.status='active' and not p.account_blocked)
 ),false)
 from public.companies c left join private.dealer_activity a on a.company_id=c.id group by c.id;
end;
$$;
revoke all on function public.get_admin_dealer_activity() from public,anon,authenticated,service_role;
grant execute on function public.get_admin_dealer_activity() to authenticated;

begin;

create extension if not exists pgtap with schema extensions;
select plan(45);

select ok((select prosecdef from pg_catalog.pg_proc where oid = 'private.queue_company_status_email()'::regprocedure), 'statusmailtrigger gebruikt een begrensde security-definerfunctie');
select is((select proconfig from pg_catalog.pg_proc where oid = 'private.queue_company_status_email()'::regprocedure), array['search_path=""']::text[], 'trigger heeft een leeg search_path');
select is(has_function_privilege('anon', 'private.queue_company_status_email()', 'execute'), false, 'anon kan de triggerfunctie niet uitvoeren');
select is(has_function_privilege('authenticated', 'private.queue_company_status_email()', 'execute'), false, 'authenticated kan de triggerfunctie niet uitvoeren');
select is(has_function_privilege('service_role', 'private.queue_company_status_email()', 'execute'), false, 'ook service_role kan de triggerfunctie niet rechtstreeks uitvoeren');
select is(has_function_privilege('anon', 'private.set_company_status_email_version()', 'execute'), false, 'anon kan de beslisversie niet rechtstreeks instellen');
select is(has_function_privilege('authenticated', 'private.set_company_status_email_version()', 'execute'), false, 'authenticated kan de beslisversie niet rechtstreeks instellen');
select is(has_function_privilege('service_role', 'private.set_company_status_email_version()', 'execute'), false, 'service_role kan de beslisversie niet rechtstreeks instellen');
select is((select count(*) from public.notification_outbox where event_type = 'company.status_changed'), 0::bigint, 'migratie maakt geen achteraf verzonden bedrijfsbeslissingen');

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select '00000000-0000-0000-0000-000000000000'::uuid, fixture.id, 'authenticated', 'authenticated',
  fixture.email, '', now(), '{}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', ''
from (values
  ('a2910000-0000-4000-8000-000000000001'::uuid, 'status-admin@example.test'),
  ('a2910000-0000-4000-8000-000000000002'::uuid, 'status-dealer@example.test'),
  ('a2910000-0000-4000-8000-000000000003'::uuid, 'status-operator@example.test')
) fixture(id, email);
insert into public.staff_memberships(user_id, role) values
  ('a2910000-0000-4000-8000-000000000001', 'admin'),
  ('a2910000-0000-4000-8000-000000000003', 'operator');
insert into public.companies(id, legal_name, kvk_number, street, house_number, postal_code, city, contact_name, email, phone, status) values
  ('b2910000-0000-4000-8000-000000000001', 'Fictieve Status Garage Een', '82910001', 'Testweg', '1', '1234AB', 'Testdam', 'Fictief Contact Een', 'status-approved@example.test', '0611111111', 'pending'),
  ('b2910000-0000-4000-8000-000000000002', 'Fictieve Status Garage Twee', '82910002', 'Testweg', '2', '1234AB', 'Testdam', 'Fictief Contact Twee', 'status-existing@example.test', '0622222222', 'approved'),
  ('b2910000-0000-4000-8000-000000000003', 'Fictieve Status Garage Drie', '82910003', 'Testweg', '3', '1234AB', 'Testdam', 'Fictief Contact Drie', 'status-refused@example.test', '0633333333', 'pending');
insert into public.company_memberships(company_id, user_id, role, status)
values ('b2910000-0000-4000-8000-000000000002', 'a2910000-0000-4000-8000-000000000002', 'owner', 'active');

select is((select count(*) from public.notification_outbox where event_type = 'company.status_changed'), 0::bigint, 'ook invoegen van een bestaand goedgekeurd bedrijf mailt geen oude beslissing');
select ok((select bool_and(status_email_version is null) from public.companies where id in ('b2910000-0000-4000-8000-000000000001','b2910000-0000-4000-8000-000000000002','b2910000-0000-4000-8000-000000000003')), 'bestaande en nieuwe bedrijven krijgen geen historische beslisversie');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$ select public.set_company_status('b2910000-0000-4000-8000-000000000001','approved') $$, '42501', null, 'anon kan geen bedrijfsbeslissing uitvoeren');
select throws_ok($$ insert into public.notification_outbox(event_type,entity_type,entity_id,recipient,payload,idempotency_key) values ('company.status_changed','company','b2910000-0000-4000-8000-000000000001','attacker@example.test','{}','forged-anon') $$, '42501', null, 'anon kan geen statusmail injecteren');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal1","sub":"a2910000-0000-4000-8000-000000000002"}', true);
select throws_ok($$ select public.set_company_status('b2910000-0000-4000-8000-000000000001','approved') $$, 'P0001', 'admin_required', 'dealer kan geen goedkeuringsmail veroorzaken via de beheerfunctie');
select throws_ok($$ update public.companies set status='approved' where id='b2910000-0000-4000-8000-000000000001' $$, '42501', null, 'dealer kan de status niet rechtstreeks wijzigen');
select throws_ok($$ insert into public.notification_outbox(event_type,entity_type,entity_id,recipient,payload,idempotency_key) values ('company.status_changed','company','b2910000-0000-4000-8000-000000000001','attacker@example.test','{}','forged-dealer') $$, '42501', null, 'dealer kan geen statusmail injecteren');
select is((select count(*) from public.notification_outbox where event_type='company.status_changed'), 0::bigint, 'dealer ziet geen interne statusmails via RLS');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal1","sub":"a2910000-0000-4000-8000-000000000003"}', true);
select throws_ok($$ select public.set_company_status('b2910000-0000-4000-8000-000000000001','approved') $$, 'P0001', 'admin_required', 'operator kan geen bedrijfsbeslissing mailen');
reset role;
select is((select status::text from public.companies where id='b2910000-0000-4000-8000-000000000001'), 'pending', 'geweigerde aanroepen veranderen de status niet');
select is((select count(*) from public.notification_outbox where event_type='company.status_changed'), 0::bigint, 'geweigerde aanroepen maken geen statusmail');

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal1","sub":"a2910000-0000-4000-8000-000000000001"}', true);
select lives_ok($$ select public.set_company_status('b2910000-0000-4000-8000-000000000001','approved') $$, 'bevoegde admin keurt goed via de bestaande statusfunctie');
reset role;
select is((select count(*) from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000001'), 1::bigint, 'goedkeuren maakt precies een duurzame mail');
select is((select recipient from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000001'), 'status-approved@example.test', 'goedkeuren gebruikt uitsluitend het huidige bedrijfsadres');
select is((select payload->>'status' from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000001'), 'approved', 'payload benoemt de goedgekeurde status');
select is((select payload->>'previous_status' from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000001'), 'pending', 'payload bewaart de vorige status voor de weigerings-/blokkadetekst');
select ok((select entity_type='company' and payload->>'company_id'=entity_id::text and idempotency_key like 'company.status_changed:'||entity_id::text||':approved:%' from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000001'), 'entiteit en idempotentiesleutel zijn aan dit bedrijf gekoppeld');
select is((select count(*) from public.notification_outbox n cross join lateral jsonb_object_keys(n.payload) k where n.event_type='company.status_changed' and n.entity_id='b2910000-0000-4000-8000-000000000001'), 5::bigint, 'payload bevat alleen bedrijf-ID, status, vorige status, wijzigingstijd en beslisversie');
select is((select (payload->>'changed_at')::timestamptz from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000001'), (select updated_at from public.companies where id='b2910000-0000-4000-8000-000000000001'), 'payload bewaart de oorspronkelijke wijzigingstijd');
select is((select (payload->>'status_version')::uuid from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000001'), (select status_email_version from public.companies where id='b2910000-0000-4000-8000-000000000001'), 'beslisversie bindt de mail aan de werkelijke statuswijziging');
create temporary table original_company_mail_version as select status_email_version from public.companies where id='b2910000-0000-4000-8000-000000000001';
update public.companies set updated_at=clock_timestamp()+interval '5 minutes' where id='b2910000-0000-4000-8000-000000000001';
select is((select status_email_version from public.companies where id='b2910000-0000-4000-8000-000000000001'), (select status_email_version from original_company_mail_version), 'een latere algemene wijzigingstijd verandert de beslisversie niet');

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal1","sub":"a2910000-0000-4000-8000-000000000001"}', true);
select public.set_company_status('b2910000-0000-4000-8000-000000000001','approved');
reset role;
select is((select count(*) from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000001'), 1::bigint, 'herhaald goedkeuren maakt geen tweede mail');
select is((select status_email_version from public.companies where id='b2910000-0000-4000-8000-000000000001'), (select status_email_version from original_company_mail_version), 'herhaald goedkeuren met een andere updated_at houdt de eerste mail geldig');
update public.companies set phone='0611111122', is_platform_affiliated=true, updated_at=clock_timestamp()+interval '10 minutes' where id='b2910000-0000-4000-8000-000000000001';
select is((select count(*) from public.notification_outbox where event_type='company.status_changed'), 1::bigint, 'een ongerelateerde bedrijfswijziging maakt geen statusmail');
select is((select status_email_version from public.companies where id='b2910000-0000-4000-8000-000000000001'), (select status_email_version from original_company_mail_version), 'contact-/affiliatiewijziging met latere updated_at houdt de beslisversie geldig');

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal1","sub":"a2910000-0000-4000-8000-000000000001"}', true);
select public.set_company_status('b2910000-0000-4000-8000-000000000001','blocked');
select public.set_company_status('b2910000-0000-4000-8000-000000000003','blocked');
reset role;
select is((select count(*) from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000001'), 2::bigint, 'blokkeren na goedkeuren maakt een afzonderlijke statusmail');
select is((select payload->>'previous_status' from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000001' and payload->>'status'='blocked'), 'approved', 'blokkade onderscheidt een bestaand goedgekeurd account');
select isnt((select status_email_version from public.companies where id='b2910000-0000-4000-8000-000000000001'), (select status_email_version from original_company_mail_version), 'een werkelijke blokkade maakt de eerdere goedkeuringsversie ongeldig');
select is((select payload->>'previous_status' from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000003'), 'pending', 'weigering onderscheidt een nieuwe aanmelding');
select is((select recipient from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000003'), 'status-refused@example.test', 'weigering gaat uitsluitend naar het geweigerde bedrijf');

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","aal":"aal1","sub":"a2910000-0000-4000-8000-000000000001"}', true);
select public.set_company_status('b2910000-0000-4000-8000-000000000001','approved');
reset role;
select is((select count(*) from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000001'), 3::bigint, 'echt opnieuw goedkeuren maakt ook binnen dezelfde transactie een nieuwe mail');
select is((select count(distinct payload->>'status_version') from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000001'), 3::bigint, 'iedere werkelijke statuswijziging heeft een eigen versie ondanks gelijke now()-tijdstempels');
select isnt((select status_email_version from public.companies where id='b2910000-0000-4000-8000-000000000001'), (select status_email_version from original_company_mail_version), 'opnieuw approved maakt een oude approved-mail niet opnieuw geldig');

savepoint rollback_decision;
update public.companies set status='approved', updated_at=clock_timestamp()+interval '1 second' where id='b2910000-0000-4000-8000-000000000003';
rollback to savepoint rollback_decision;
select is((select count(*) from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000003'), 1::bigint, 'een teruggedraaide beslissing draait ook de statusmail terug');
update public.companies set status='pending', updated_at=clock_timestamp()+interval '2 seconds' where id='b2910000-0000-4000-8000-000000000003';
select is((select count(*) from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000003'), 1::bigint, 'een terugkeer naar pending mailt geen beslissing');
select is((select count(*) from public.notification_outbox where event_type='company.status_changed' and entity_id='b2910000-0000-4000-8000-000000000002'), 0::bigint, 'een niet gewijzigd ander bedrijf krijgt geen mail');

select * from finish();
rollback;

begin;
create extension if not exists pgtap with schema extensions;
select plan(58);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select '00000000-0000-0000-0000-000000000000'::uuid, fixture.id, 'authenticated', 'authenticated',
  fixture.email, '', now(), '{}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', ''
from (values
  ('a2170000-0000-4000-8000-000000000001'::uuid, 'tracker-admin@example.test'),
  ('a2170000-0000-4000-8000-000000000002'::uuid, 'tracker-dealer@example.test'),
  ('a2170000-0000-4000-8000-000000000003'::uuid, 'tracker-operator@example.test'),
  ('a2170000-0000-4000-8000-000000000004'::uuid, 'tracker-account@example.test')
) fixture(id, email);
insert into public.staff_memberships(user_id, role) values
  ('a2170000-0000-4000-8000-000000000001','admin'),
  ('a2170000-0000-4000-8000-000000000003','operator');
insert into public.companies(id, legal_name, kvk_number, street, house_number, postal_code, city, contact_name, email, phone, status)
values ('b2170000-0000-4000-8000-000000000001','Testgarage','82170001','Testweg','1','1234AB','Testdam','Test','garage@example.test','0611111111','approved');
insert into public.company_memberships(company_id, user_id, role, status)
values ('b2170000-0000-4000-8000-000000000001','a2170000-0000-4000-8000-000000000002','owner','active');

set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
insert into public.insolvency_curators (id,source_id,name)
values ('d2170000-0000-4000-8000-000000000001','fictional-curator','Testcurator');
insert into public.insolvency_cases (id,source_id,case_number,company,curator_id,declared_on,ownership_hint)
values ('c2170000-0000-4000-8000-000000000001','fictional-case','F.00/00/1','Testbouw B.V.','d2170000-0000-4000-8000-000000000001',current_date,'owned');
insert into public.insolvency_scans(key) values ('test-key');
update public.insolvency_cases set mailed_at = now() where source_id = 'fictional-case';
select is((select revision from public.insolvency_cases where source_id = 'fictional-case'),1,'Mailstatus veroorzaakt geen bewerkingsconflict');
select is((select count(*) from public.insolvency_sync where id = 1),1::bigint,'Dagtaak heeft een singleton');
select throws_ok($$ select public.log_insolvency_event(null,null,null,null,null) $$,'42501',null,'Worker kan geen bod invoeren');
reset role;

set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
select throws_ok($$ select * from public.insolvency_cases $$,'42501',null,'Anonieme bezoeker kan geen dossiers lezen');
select throws_ok($$ select * from public.insolvency_curators $$,'42501',null,'Anonieme bezoeker kan geen contacten lezen');
select throws_ok($$ select * from public.insolvency_events $$,'42501',null,'Anonieme bezoeker kan geen biedingen lezen');
select throws_ok($$ select * from public.insolvency_sync $$,'42501',null,'Anonieme bezoeker kan geen taakstatus lezen');
select throws_ok($$ select public.log_insolvency_event(null,null,null,null,null) $$,'42501',null,'Anonieme bezoeker kan de RPC niet aanroepen');
select throws_ok($$ select public.prune_insolvency_data() $$,'42501',null,'Anonieme bezoeker kan geen gegevens verwijderen');
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a2170000-0000-4000-8000-000000000004","role":"authenticated"}',true);
select is((select count(*) from public.insolvency_cases),0::bigint,'Account zonder rol ziet niets');
select throws_ok($$ select public.log_insolvency_event(null,null,null,null,null) $$,'P0001','admin_required','Account zonder rol wordt geweigerd');
select set_config('request.jwt.claims','{"sub":"a2170000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select is((select count(*) from public.insolvency_cases),0::bigint,'Goedgekeurde dealer ziet geen dossiers');
select is((select count(*) from public.insolvency_curators),0::bigint,'Dealer ziet geen curatoren');
select is((select count(*) from public.insolvency_sync),0::bigint,'Dealer ziet geen importstatus');
select throws_ok($$ insert into public.insolvency_curators(name) values ('Test') $$,'42501',null,'Dealer kan geen curator toevoegen');
select throws_ok($$ insert into public.insolvency_cases(case_number,company,declared_on) values ('F.00/00/2','Test',current_date) $$,'42501',null,'Dealer kan geen dossier toevoegen');
select throws_ok($$ select public.log_insolvency_event(null,null,null,null,null) $$,'P0001','admin_required','Dealer kan geen contactmoment registreren');
update public.insolvency_cases set stage = 'closed';
select set_config('request.jwt.claims','{"sub":"a2170000-0000-4000-8000-000000000003","role":"authenticated"}',true);
select is((select count(*) from public.insolvency_cases),0::bigint,'Operator ziet geen dossiers');
select throws_ok($$ select public.log_insolvency_event(null,null,null,null,null) $$,'P0001','admin_required','Operator kan geen bod registreren');

select set_config('request.jwt.claims','{"sub":"a2170000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
select is((select stage from public.insolvency_cases where source_id = 'fictional-case'),'new','Admin ziet het ongewijzigde dossier');
select throws_ok($$ select public.prune_insolvency_data() $$,'42501',null,'Beheer kan de opruimtaak niet uitvoeren');
select throws_ok($$ select * from public.insolvency_scans $$,'42501',null,'Zelfs beheer ziet geen technische deduplicatiesleutels');
select throws_ok($$ update public.insolvency_sync set checked = 4 $$,'42501',null,'Beheer kan de taakstatus niet wijzigen');
select throws_ok($$ update public.insolvency_cases set score = 99 $$,'42501',null,'Beheer kan importgegevens niet overschrijven');
select throws_ok($$ insert into public.insolvency_cases(source_id,case_number,company,declared_on) values ('spoof','F.00/00/3','Test',current_date) $$,'42501',null,'Beheer kan geen import simuleren');
select lives_ok($$ insert into public.insolvency_curators(name,office,email,phone) values ('Testpersoon',null,null,null) $$,'Beheer kan handmatig een curator toevoegen');
select lives_ok($$ update public.insolvency_curators set relationship = 'listed' where source_id = 'fictional-curator' $$,'Beheer kan een vaste relatie vastleggen');
select lives_ok($$ insert into public.insolvency_cases(case_number,company,declared_on) values ('F.00/00/2','Testkoerier B.V.',current_date) $$,'Beheer kan handmatig een dossier toevoegen');
update public.insolvency_cases set curator_id = (select id from public.insolvency_curators where name = 'Testpersoon') where case_number = 'F.00/00/2';
select is((select curator_manual from public.insolvency_cases where case_number = 'F.00/00/2'),true,'Handmatig toegewezen curator is beschermd tegen de automatische import');
update public.insolvency_cases set curator_id = null where case_number = 'F.00/00/2';
select is((select curator_manual from public.insolvency_cases where case_number = 'F.00/00/2'),false,'Zonder handmatige toewijzing mag de bron weer aanvullen');
select throws_ok($$ insert into public.insolvency_cases(case_number,company,declared_on) values ('F.00/00/1','Dubbel',current_date) $$,'23505',null,'Zaaknummer is uniek');
select throws_ok($$ update public.insolvency_cases set sale_url = 'javascript:void(0)' $$,'23514',null,'Alleen HTTPS-verkooplinks zijn geldig');
select throws_ok($$ update public.insolvency_cases set ownership = 'owned', evidence = ' ' $$,'23514',null,'Een aanwijzing is geen eigendomsbewijs');
select throws_ok($$ update public.insolvency_cases set stage = 'bid' $$,'P0001','bid_event_required','Bodstatus vereist geregistreerd bod');
select throws_ok($$ insert into public.insolvency_events(kind) values ('bid') $$,'42501',null,'Ook beheer kan geen bod rechtstreeks schrijven');
select throws_ok($$ select public.log_insolvency_event('c2170000-0000-4000-8000-000000000001','bid','Testbod',50000,gen_random_uuid()) $$,'P0001','bid_not_allowed','Automatische eigendomsindicatie volstaat niet');
update public.insolvency_cases set ownership = 'lease', evidence = 'Testcontract' where source_id = 'fictional-case';
select throws_ok($$ select public.log_insolvency_event('c2170000-0000-4000-8000-000000000001','bid','Testbod',50000,gen_random_uuid()) $$,'P0001','bid_not_allowed','Uitsluitend lease blokkeert een bod');
update public.insolvency_cases set ownership = 'mixed', evidence = 'Testbevestiging curator' where source_id = 'fictional-case';
select is((select revision from public.insolvency_cases where source_id = 'fictional-case'),3,'Inhoudelijke aanpassingen verhogen de revisie');
select throws_ok($$ select public.log_insolvency_event('c2170000-0000-4000-8000-000000000001','bid','Testbod',0,gen_random_uuid()) $$,'P0001','invalid_event','Nulbod wordt geweigerd');
select throws_ok($$ select public.log_insolvency_event('c2170000-0000-4000-8000-000000000001','call','Gesprek',100,gen_random_uuid()) $$,'P0001','invalid_event','Bedrag is alleen voor biedingen');
select lives_ok($$ select public.log_insolvency_event('c2170000-0000-4000-8000-000000000001','call','Gebeld',null,gen_random_uuid()) $$,'Contactmoment wordt opgeslagen');
select lives_ok($$ select public.log_insolvency_event('c2170000-0000-4000-8000-000000000001','bid','Eigen bus',50000,'e2170000-0000-4000-8000-000000000001') $$,'Bod op eigen deel van gemengd wagenpark');
select public.log_insolvency_event('c2170000-0000-4000-8000-000000000001','bid','Eigen bus',50000,'e2170000-0000-4000-8000-000000000001');
select is((select count(*) from public.insolvency_events where kind = 'bid' and created_by = auth.uid()),1::bigint,'Herhaling geeft geen tweede bod en de server bepaalt de auteur');
select is((select stage from public.insolvency_cases where source_id = 'fictional-case'),'bid','Bod werkt de dossierstatus atomair bij');
select throws_ok($$ select public.log_insolvency_event('c2170000-0000-4000-8000-000000000001','bid','Eigen bus',90000,'e2170000-0000-4000-8000-000000000001') $$,'P0001','request_conflict','Dezelfde sleutel met een ander bedrag wordt geweigerd');
select throws_ok($$ update public.insolvency_events set amount_cents = 1 $$,'42501',null,'Beheer kan geen bod aanpassen');
select throws_ok($$ delete from public.insolvency_events $$,'42501',null,'Beheer kan historie niet wissen');
update public.insolvency_cases set stage = 'closed' where source_id = 'fictional-case';
select throws_ok($$ select public.log_insolvency_event('c2170000-0000-4000-8000-000000000001','bid','Nieuw bod',50000,gen_random_uuid()) $$,'P0001','bid_not_allowed','Een gesloten dossier blokkeert een bod');
select set_config('request.jwt.claims','{"sub":"a2170000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select is((select count(*) from public.insolvency_events),0::bigint,'Dealer ziet geen daadwerkelijk geregistreerde biedingen of notities');
reset role;

update public.insolvency_cases set stage = 'review', terminated_on = current_date where source_id = 'fictional-case';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a2170000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select throws_ok($$ select public.log_insolvency_event('c2170000-0000-4000-8000-000000000001','bid','Nieuw bod',50000,gen_random_uuid()) $$,'P0001','bid_not_allowed','Beëindigd faillissement blokkeert een bod');
reset role;
update public.profiles set account_blocked = true where id = 'a2170000-0000-4000-8000-000000000001';
set local role authenticated;
select is((select count(*) from public.insolvency_cases),0::bigint,'Geblokkeerde admin ziet geen dossiers');
select throws_ok($$ select public.log_insolvency_event(null,null,null,null,null) $$,'P0001','admin_required','Geblokkeerde admin kan de RPC niet gebruiken');
reset role;

insert into public.insolvency_scans(key,created_at) values ('old-key', now() - interval '36 days');
insert into public.insolvency_curators(source_id,name) values ('orphan','Test zonder koppeling');
update public.insolvency_cases set terminated_on = current_date - 180 where case_number in ('F.00/00/1','F.00/00/2');
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select lives_ok($$ select public.prune_insolvency_data() $$,'Worker kan de bewaartermijnen toepassen');
select is((select count(*) from public.insolvency_scans where key in ('test-key','old-key')),1::bigint,'Recente deduplicatiesleutel blijft bewaard');
select is((select count(*) from public.insolvency_cases where source_id = 'fictional-case'),0::bigint,'Verlopen import wordt verwijderd');
select is((select count(*) from public.insolvency_cases where case_number = 'F.00/00/2'),1::bigint,'Handmatig dossier blijft bewaard');
select is((select source_id from public.insolvency_curators where source_id in ('fictional-curator','orphan')),'fictional-curator','Alleen de opgebouwde relatie blijft bewaard');
reset role;
select is((select count(*) from public.insolvency_events where case_id = 'c2170000-0000-4000-8000-000000000001'),0::bigint,'Historie wordt met het geïmporteerde dossier verwijderd');

select * from finish();
rollback;

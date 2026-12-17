begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select '00000000-0000-0000-0000-000000000000'::uuid, fixture.id, 'authenticated', 'authenticated',
  fixture.email, '', now(), '{}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', ''
from (values
  ('a2170000-0000-4000-8000-000000000001'::uuid, 'vehicle-lot-admin@example.test'),
  ('a2170000-0000-4000-8000-000000000002'::uuid, 'vehicle-lot-dealer@example.test'),
  ('a2170000-0000-4000-8000-000000000003'::uuid, 'vehicle-lot-operator@example.test'),
  ('a2170000-0000-4000-8000-000000000004'::uuid, 'vehicle-lot-account@example.test')
) fixture(id, email);
insert into public.staff_memberships(user_id, role) values
  ('a2170000-0000-4000-8000-000000000001','admin'),
  ('a2170000-0000-4000-8000-000000000003','operator');
insert into public.companies(id, legal_name, kvk_number, street, house_number, postal_code, city, contact_name, email, phone, status)
values ('b2170000-0000-4000-8000-000000000001','Fictieve testgarage','82170002','Testweg','1','1234AB','Testdam','Test','garage@example.test','0611111111','approved');
insert into public.company_memberships(company_id, user_id, role, status)
values ('b2170000-0000-4000-8000-000000000001','a2170000-0000-4000-8000-000000000002','owner','active');

set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select lives_ok($$ insert into public.insolvency_vehicle_lots(source_url, auction_date, lot_url) values
  ('https://geveild.com/faillissement/voorbeeld-bouw/', (now() at time zone 'Europe/Amsterdam')::date + 1, 'https://geveild.com/kavel/test-bestelbus-1/'),
  ('https://geveild.com/faillissement/voorbeeld-bouw/', (now() at time zone 'Europe/Amsterdam')::date - 1, 'https://geveild.com/kavel/test-oud-2/') $$,
  'Dagtaak kan kavelkoppelingen opslaan');
select is((select count(*) from public.insolvency_vehicle_lots),2::bigint,'Dagtaak kan kavelkoppelingen lezen');
select throws_ok($$ update public.insolvency_vehicle_lots set hidden = true $$,'42501',null,'Dagtaak kan zichtbaarheid niet overschrijven');
reset role;

set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
select throws_ok($$ select * from public.insolvency_vehicle_lots $$,'42501',null,'Anonieme bezoeker kan geen kavels lezen');
select throws_ok($$ insert into public.insolvency_vehicle_lots default values $$,'42501',null,'Anonieme bezoeker kan geen kavels vastleggen');
reset role;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a2170000-0000-4000-8000-000000000004","role":"authenticated"}',true);
select is((select count(*) from public.insolvency_vehicle_lots),0::bigint,'Account zonder rol ziet niets');
select set_config('request.jwt.claims','{"sub":"a2170000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select is((select count(*) from public.insolvency_vehicle_lots),0::bigint,'Goedgekeurde dealer ziet geen voertuigkavels');
select throws_ok($$ insert into public.insolvency_vehicle_lots(source_url, auction_date, lot_url) values
  ('https://geveild.com/faillissement/voorbeeld-bouw/',current_date+1,'https://geveild.com/kavel/test-dealer-3/') $$,'42501',null,'Dealer mag geen voertuigkavel toevoegen');
update public.insolvency_vehicle_lots set hidden = true;
select set_config('request.jwt.claims','{"sub":"a2170000-0000-4000-8000-000000000003","role":"authenticated"}',true);
select is((select count(*) from public.insolvency_vehicle_lots),0::bigint,'Operator ziet geen voertuigkavels');
select throws_ok($$ insert into public.insolvency_vehicle_lots(source_url, auction_date, lot_url) values
  ('https://geveild.com/faillissement/voorbeeld-bouw/',current_date+1,'https://geveild.com/kavel/test-operator-4/') $$,'42501',null,'Operator mag geen voertuigkavel toevoegen');
update public.insolvency_vehicle_lots set hidden = true;

select set_config('request.jwt.claims','{"sub":"a2170000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
select is((select count(*) from public.insolvency_vehicle_lots where not hidden),2::bigint,'Beheer ziet beide kavels, dealer en operator konden ze niet verbergen');
select lives_ok($$ insert into public.insolvency_vehicle_lots(source_url, auction_date, lot_url) values
  ('https://geveild.com/faillissement/voorbeeld-bouw/',(now() at time zone 'Europe/Amsterdam')::date,'https://www.troostwijkauctions.com/nl/l/test-bedrijfswagen-A1-234-5'),
  ('https://geveild.com/faillissement/voorbeeld-bouw/',current_date+1,'https://www.troostwijkauctions.com/en/l/test-car-A1-234-6'),
  ('https://geveild.com/faillissement/voorbeeld-bouw/',current_date+1,'https://www.troostwijkauctions.com/l/test-bus-A1-234-7') $$,
  'Beheer kan vandaag en later lopende veilingkavels koppelen');
select throws_ok($$ insert into public.insolvency_vehicle_lots(source_url, auction_date, lot_url) values
  ('https://geveild.com/faillissement/ander-bedrijf/',current_date+1,'https://geveild.com/kavel/test-bestelbus-1/') $$,'23505',null,'Dezelfde kavel kan maar één keer worden gekoppeld');
select throws_ok($$ insert into public.insolvency_vehicle_lots(source_url, auction_date, lot_url) values
  ('https://geveild.com/faillissement/voorbeeld-bouw/',(now() at time zone 'Europe/Amsterdam')::date-1,'https://geveild.com/kavel/verlopen-8/') $$,'42501',null,'Beheer kan verlopen kavels niet toevoegen');
select throws_ok($$ insert into public.insolvency_vehicle_lots(source_url, auction_date, lot_url) values
  ('https://geveild.com.example.test/faillissement/voorbeeld-bouw/',current_date+1,'https://geveild.com/kavel/ongeldig-9/') $$,'23514',null,'Afwijkend brondomein geweigerd');
select throws_ok($$ insert into public.insolvency_vehicle_lots(source_url, auction_date, lot_url) values
  ('https://geveild.com/faillissement/voorbeeld-bouw/',current_date+1,'https://geveild.com/kavel/voorbeeld-10/?volg=1') $$,'23514',null,'Kavellink met parameters geweigerd');
select throws_ok($$ insert into public.insolvency_vehicle_lots(source_url, auction_date, lot_url) values
  ('https://geveild.com/faillissement/voorbeeld-bouw/',current_date+1,'https://www.troostwijkauctions.com.example.test/l/test-A1-111-1') $$,'23514',null,'Afwijkend veilingdomein geweigerd');
select throws_ok($$ insert into public.insolvency_vehicle_lots(source_url, auction_date, lot_url) values
  ('https://geveild.com/faillissement/voorbeeld-bouw/',current_date+1,'https://geveild.com/kavel/'||repeat('a',512)||'-11/') $$,'23514',null,'Te lange kavel-URL geweigerd');
select throws_ok($$ insert into public.insolvency_vehicle_lots(source_url, auction_date, lot_url, created_at) values
  ('https://geveild.com/faillissement/voorbeeld-bouw/',current_date+1,'https://geveild.com/kavel/test-12/',now()) $$,'42501',null,'Alleen de server bepaalt de aanmaaktijd');
select throws_ok($$ update public.insolvency_vehicle_lots set source_url = 'https://geveild.com/faillissement/ander-bedrijf/' $$,'42501',null,'Bronkoppeling staat vast');
select throws_ok($$ update public.insolvency_vehicle_lots set auction_date = current_date+3 $$,'42501',null,'Veilingdatum staat vast');
select throws_ok($$ update public.insolvency_vehicle_lots set lot_url = 'https://geveild.com/kavel/vervanging-13/' $$,'42501',null,'Kavellink staat vast');
select throws_ok($$ delete from public.insolvency_vehicle_lots $$,'42501',null,'Beheer kan kavelkoppelingen niet definitief wissen');
update public.insolvency_vehicle_lots set hidden = true;
select is((select count(*) from public.insolvency_vehicle_lots where hidden),4::bigint,'Beheer kan een actuele koppeling verbergen, ook op de veilingdag');
select is((select hidden from public.insolvency_vehicle_lots where lot_url = 'https://geveild.com/kavel/test-oud-2/'),false,'Verlopen kavel blijft ongewijzigd');
update public.insolvency_vehicle_lots set hidden = false;
select is((select count(*) from public.insolvency_vehicle_lots where hidden),0::bigint,'Beheer kan een vergissing ongedaan maken');
reset role;

update public.profiles set account_blocked = true where id = 'a2170000-0000-4000-8000-000000000001';
set local role authenticated;
select is((select count(*) from public.insolvency_vehicle_lots),0::bigint,'Geblokkeerde admin ziet geen kavels');
select throws_ok($$ insert into public.insolvency_vehicle_lots(source_url, auction_date, lot_url) values
  ('https://geveild.com/faillissement/voorbeeld-bouw/',current_date+1,'https://geveild.com/kavel/test-admin-14/') $$,'42501',null,'Geblokkeerde admin kan geen kavels vastleggen');
update public.insolvency_vehicle_lots set hidden = true;
reset role;

set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select is((select count(*) from public.insolvency_vehicle_lots where hidden),0::bigint,'Geblokkeerde admin kon niet verbergen');
delete from public.insolvency_vehicle_lots where auction_date < (now() at time zone 'Europe/Amsterdam')::date;
select is((select count(*) from public.insolvency_vehicle_lots),4::bigint,'Dagtaak kan verlopen koppelingen opruimen');
reset role;

select * from finish();
rollback;

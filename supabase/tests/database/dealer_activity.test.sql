begin; create extension if not exists pgtap with schema extensions; select plan(30);
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select '00000000-0000-0000-0000-000000000000'::uuid, fixture.id, 'authenticated', 'authenticated',
  fixture.email, '', now(), '{}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', ''
from (values
  ('a1110000-0000-0000-0000-000000000001'::uuid, 'password-admin@example.test'),
  ('a1110000-0000-0000-0000-000000000002'::uuid, 'password-operator@example.test'),
  ('a1110000-0000-0000-0000-000000000003'::uuid, 'password-dealer@example.test'),
  ('a1110000-0000-0000-0000-000000000004'::uuid, 'password-other-dealer@example.test'),
  ('a1110000-0000-0000-0000-000000000005'::uuid, 'password-pending@example.test'),
  ('a1110000-0000-0000-0000-000000000006'::uuid, 'password-blocked-company@example.test'),
  ('a1110000-0000-0000-0000-000000000007'::uuid, 'password-blocked-profile@example.test'),
  ('a1110000-0000-0000-0000-000000000008'::uuid, 'password-removed-member@example.test'),
  ('a1110000-0000-0000-0000-000000000009'::uuid, 'password-blocked-admin@example.test'),
  ('a1110000-0000-0000-0000-000000000010'::uuid, 'password-seller@example.test')
) fixture(id, email);

insert into public.staff_memberships(user_id, role) values
  ('a1110000-0000-0000-0000-000000000001', 'admin'),
  ('a1110000-0000-0000-0000-000000000002', 'operator'),
  ('a1110000-0000-0000-0000-000000000009', 'admin');
update public.profiles set account_blocked = true
where id in ('a1110000-0000-0000-0000-000000000007', 'a1110000-0000-0000-0000-000000000009');

insert into public.companies(id, legal_name, kvk_number, street, house_number, postal_code, city, contact_name, email, phone, status) values
  ('b1110000-0000-0000-0000-000000000001', 'Password Dealer BV', '81110001', 'Testweg', '1', '1234AB', 'Testdam', 'Fictieve Dealer', 'password-dealer@example.test', '0611111111', 'approved'),
  ('b1110000-0000-0000-0000-000000000002', 'Password Andere BV', '81110002', 'Testweg', '2', '1234AB', 'Testdam', 'Andere Dealer', 'password-other-dealer@example.test', '0622222222', 'approved'),
  ('b1110000-0000-0000-0000-000000000003', 'Password Pending BV', '81110003', 'Testweg', '3', '1234AB', 'Testdam', 'Wachtende Dealer', 'password-pending@example.test', '0633333333', 'pending'),
  ('b1110000-0000-0000-0000-000000000004', 'Password Geblokkeerd BV', '81110004', 'Testweg', '4', '1234AB', 'Testdam', 'Geblokkeerde Dealer', 'password-blocked-company@example.test', '0644444444', 'blocked');
insert into public.company_memberships(company_id, user_id, role, status) values
  ('b1110000-0000-0000-0000-000000000001', 'a1110000-0000-0000-0000-000000000003', 'owner', 'active'),
  ('b1110000-0000-0000-0000-000000000002', 'a1110000-0000-0000-0000-000000000004', 'owner', 'active'),
  ('b1110000-0000-0000-0000-000000000003', 'a1110000-0000-0000-0000-000000000005', 'owner', 'active'),
  ('b1110000-0000-0000-0000-000000000004', 'a1110000-0000-0000-0000-000000000006', 'owner', 'active'),
  ('b1110000-0000-0000-0000-000000000001', 'a1110000-0000-0000-0000-000000000007', 'member', 'active'),
  ('b1110000-0000-0000-0000-000000000001', 'a1110000-0000-0000-0000-000000000008', 'member', 'removed');


set local role anon; select set_config('request.jwt.claims','{"role":"anon"}',true); select throws_ok($test$ select public.record_dealer_activity() $test$,'42501',null,'anonymous cannot record activity'); select throws_ok($test$ select * from public.get_admin_dealer_activity() $test$,'42501',null,'anonymous cannot read activity'); reset role;
set local role authenticated; select set_config('request.jwt.claims','{"role":"authenticated"}',true); select throws_ok($test$ select public.record_dealer_activity() $test$,'P0001','authentication_required','missing uid cannot record'); select throws_ok($test$ select * from public.get_admin_dealer_activity() $test$,'P0001','staff_required','missing uid cannot read'); reset role;
set local role authenticated; select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1110000-0000-0000-0000-000000000003"}',true); select lives_ok($test$ select public.record_dealer_activity() $test$,'approved dealer records own activity'); select throws_ok($test$ select * from public.get_admin_dealer_activity() $test$,'P0001','staff_required','approved dealer cannot read presence'); select throws_ok($test$ select * from private.dealer_activity $test$,'42501',null,'approved dealer cannot read private table'); reset role;
set local role authenticated; select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1110000-0000-0000-0000-000000000004"}',true); select lives_ok($test$ select public.record_dealer_activity() $test$,'other dealer records own activity'); select throws_ok($test$ select * from public.get_admin_dealer_activity() $test$,'P0001','staff_required','other dealer cannot read presence'); select throws_ok($test$ select * from private.dealer_activity $test$,'42501',null,'other dealer cannot read private table'); reset role;
set local role authenticated; select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1110000-0000-0000-0000-000000000005"}',true); select throws_ok($test$ select public.record_dealer_activity() $test$,'P0001','approved_company_required','ineligible account 005 cannot record'); reset role;
set local role authenticated; select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1110000-0000-0000-0000-000000000006"}',true); select throws_ok($test$ select public.record_dealer_activity() $test$,'P0001','approved_company_required','ineligible account 006 cannot record'); reset role;
set local role authenticated; select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1110000-0000-0000-0000-000000000007"}',true); select throws_ok($test$ select public.record_dealer_activity() $test$,'P0001','approved_company_required','ineligible account 007 cannot record'); reset role;
set local role authenticated; select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1110000-0000-0000-0000-000000000008"}',true); select throws_ok($test$ select public.record_dealer_activity() $test$,'P0001','approved_company_required','ineligible account 008 cannot record'); reset role;
set local role authenticated; select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1110000-0000-0000-0000-000000000010"}',true); select throws_ok($test$ select public.record_dealer_activity() $test$,'P0001','approved_company_required','ineligible account 010 cannot record'); reset role;
select is((select count(*) from private.dealer_activity),2::bigint,'only two approved members recorded'); select ok((select bool_and(last_seen_at<=clock_timestamp()) from private.dealer_activity),'timestamps are generated by database');
set local role authenticated; select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1110000-0000-0000-0000-000000000001"}',true); select is((select count(*) from public.get_admin_dealer_activity()),4::bigint,'staff 001 sees companies including no activity'); select is((select count(*) from public.get_admin_dealer_activity() where is_online),2::bigint,'staff 001 sees both active dealers'); reset role;
set local role authenticated; select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1110000-0000-0000-0000-000000000002"}',true); select is((select count(*) from public.get_admin_dealer_activity()),4::bigint,'staff 002 sees companies including no activity'); select is((select count(*) from public.get_admin_dealer_activity() where is_online),2::bigint,'staff 002 sees both active dealers'); reset role;
set local role authenticated; select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1110000-0000-0000-0000-000000000009"}',true); select throws_ok($test$ select * from public.get_admin_dealer_activity() $test$,'P0001','staff_required','blocked admin cannot read activity'); reset role;
update private.dealer_activity set last_seen_at=now()-interval '3 minutes' where company_id='b1110000-0000-0000-0000-000000000001'; set local role authenticated; select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1110000-0000-0000-0000-000000000001"}',true); select is((select is_online from public.get_admin_dealer_activity() where company_id='b1110000-0000-0000-0000-000000000001'),false,'expired activity is offline'); select ok((select last_seen_at is not null from public.get_admin_dealer_activity() where company_id='b1110000-0000-0000-0000-000000000001'),'offline preserves historical timestamp'); reset role;
update public.company_memberships set status='removed' where user_id='a1110000-0000-0000-0000-000000000004'; set local role authenticated; select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1110000-0000-0000-0000-000000000001"}',true); select is((select count(*) from public.get_admin_dealer_activity() where is_online),0::bigint,'revoked memberships cannot stay online'); reset role;

select is((select pronargs from pg_proc where oid='public.record_dealer_activity()'::regprocedure),0::smallint,'caller cannot supply another company or timestamp');
update public.profiles set account_blocked=false where id='a1110000-0000-0000-0000-000000000007';
set local role authenticated; select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1110000-0000-0000-0000-000000000007"}',true);
select lives_ok($test$ select public.record_dealer_activity() $test$,'another member can record for same company');
select throws_ok($test$ update private.dealer_activity set last_seen_at=now()+interval '1 day' $test$,'42501',null,'dealer cannot edit timestamps directly');
reset role;
set local role authenticated; select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1110000-0000-0000-0000-000000000001"}',true);
select is((select is_online from public.get_admin_dealer_activity() where company_id='b1110000-0000-0000-0000-000000000001'),true,'company online if another member is active');reset role;
update public.profiles set account_blocked=true where id='a1110000-0000-0000-0000-000000000007';
set local role authenticated; select set_config('request.jwt.claims','{"role":"authenticated","sub":"a1110000-0000-0000-0000-000000000001"}',true);
select is((select is_online from public.get_admin_dealer_activity() where company_id='b1110000-0000-0000-0000-000000000001'),false,'blocked profile stops contributing to online state');reset role;

select * from finish(); rollback;

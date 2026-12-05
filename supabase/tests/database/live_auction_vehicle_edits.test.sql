begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
) values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated', 'admin3@example.test', '', now(), '{}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000d1', 'authenticated', 'authenticated', 'dealer1@example.test', '', now(), '{}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000d2', 'authenticated', 'authenticated', 'dealer2@example.test', '', now(), '{}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000d3', 'authenticated', 'authenticated', 'pending3@example.test', '', now(), '{}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-0000000000e3', 'authenticated', 'authenticated', 'seller3@example.test', '', now(), '{}', '{}', now(), now(), '', '', '', '');

insert into public.staff_memberships (user_id, role) values ('00000000-0000-0000-0000-0000000000a1', 'admin');
insert into public.companies (id, legal_name, kvk_number, street, house_number, postal_code, city, contact_name, email, phone, status) values
  ('10000000-0000-0000-0000-0000000000d1', 'Dealer Een BV', '20000001', 'Testweg', '1', '1234AB', 'Testdam', 'Dealer Een', 'dealer1@example.test', '0611111111', 'approved'),
  ('10000000-0000-0000-0000-0000000000d2', 'Dealer Twee BV', '20000002', 'Testweg', '2', '1234AB', 'Testdam', 'Dealer Twee', 'dealer2@example.test', '0622222222', 'approved'),
  ('10000000-0000-0000-0000-0000000000d3', 'Wachtende Dealer BV', '20000003', 'Testweg', '3', '1234AB', 'Testdam', 'Wachtend', 'pending3@example.test', '0633333333', 'pending');
insert into public.company_memberships (company_id, user_id, role) values
  ('10000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d1', 'owner'),
  ('10000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000d2', 'owner'),
  ('10000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000d3', 'owner');

insert into public.seller_contacts (id, full_name, email, phone, postal_code)
values ('20000000-0000-0000-0000-000000000001', 'Geheime Verkoper', 'seller3@example.test', '0699999999', '9999ZZ');
insert into public.vehicles (id, registration_normalized, make, model, year, vehicle_type)
values ('30000000-0000-0000-0000-000000000001', '12AB34', 'VOLVO', 'V60', 2020, 'Personenauto');
insert into public.applications (id, seller_contact_id, vehicle_id, status, submitted_at)
values ('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'ready', now());
insert into public.seller_application_access (application_id, user_id)
values ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e3');
insert into public.condition_reports (application_id, mileage_km, key_count, damage_description)
values ('40000000-0000-0000-0000-000000000001', 85000, 2, 'Geen zichtbare schade');
insert into public.vehicle_photos (id, application_id, storage_path, media_type, size_bytes, sha256, sort_order, review_status, metadata_removed_at)
values ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'applications/test/0.jpg', 'image/jpeg', 1000, repeat('a', 64), 0, 'approved', now());

create temporary table phase3_state (listing_id uuid, round_id uuid, first_bid_id uuid, winning_bid_id uuid, revision_before uuid, revision_after uuid, original_end timestamptz, original_start timestamptz);
grant all on table phase3_state to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","aal":"aal2"}', true);
insert into phase3_state (listing_id, round_id)
select (result->>'listing_id')::uuid, (result->>'bid_round_id')::uuid
from (select public.admin_publish_application('40000000-0000-0000-0000-000000000001') result) published;
reset role;

update phase3_state s set revision_before=l.vehicle_revision_id,original_end=r.ends_at,original_start=r.starts_at
  from public.listings l,public.bid_rounds r where l.id=s.listing_id and r.id=s.round_id;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated","aal":"aal1"}', true);
update phase3_state set first_bid_id=(public.place_bid(round_id,990000,'70000000-0000-0000-0000-000000000001')->>'bid_id')::uuid;
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d2","role":"authenticated","aal":"aal1"}', true);
update phase3_state set winning_bid_id=(public.place_bid(round_id,1000000,'70000000-0000-0000-0000-000000000002')->>'bid_id')::uuid;
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","aal":"aal1"}', true);
select is((public.admin_record_live_vehicle_change('40000000-0000-0000-0000-000000000001',(select revision_before from phase3_state),86000,'Kras op deur','Geen gebreken','Onderhoud bekend',2,'Aangevuld','Telefonisch bevestigd door verkoper')->>'live_updated')::boolean,true,'beheer wijzigt een actieve veiling');
reset role;

update phase3_state s set revision_after=l.vehicle_revision_id from public.listings l where l.id=s.listing_id;
select ok((select revision_before<>revision_after from phase3_state),'er is een nieuwe voertuigversie');
select is((select status::text from public.listings where id=(select listing_id from phase3_state)),'published','aanbod blijft gepubliceerd');
select is((select status::text from public.bid_rounds where id=(select round_id from phase3_state)),'active','ronde blijft actief');
select is((select ends_at from public.bid_rounds where id=(select round_id from phase3_state)),(select original_end from phase3_state),'oorspronkelijke eindtijd blijft gelijk');
select is((select starts_at from public.bid_rounds where id=(select round_id from phase3_state)),(select original_start from phase3_state),'oorspronkelijke begintijd blijft gelijk');
select is((select count(*) from public.bid_rounds where listing_id=(select listing_id from phase3_state)),1::bigint,'geen nieuwe ronde');
select is((select count(*) from public.bids where bid_round_id=(select round_id from phase3_state)),2::bigint,'alle oude biedingen blijven bewaard');
select is((select highest_bid_id from public.bid_rounds where id=(select round_id from phase3_state)),null::uuid,'oude hoogste bod wacht op bevestiging');
select is((select snapshot#>>'{condition,mileageKm}' from public.vehicle_revisions where id=(select revision_before from phase3_state)),'85000','oude revisie blijft intact');
select is((select snapshot#>>'{condition,mileageKm}' from public.vehicle_revisions where id=(select revision_after from phase3_state)),'86000','nieuwe revisie toont nieuwe kilometerstand');
select is((select vehicle_revision_id from public.vehicle_photos where id='50000000-0000-0000-0000-000000000001'),(select revision_after from phase3_state),'goedgekeurde foto blijft bij het aanbod');
select is((select count(*) from public.notification_outbox where event_type='bid_round.vehicle_updated' and entity_id=(select round_id from phase3_state)),2::bigint,'beide biedende garages ontvangen een duurzame melding');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated","aal":"aal1"}', true);
select is(public.get_dealer_listing((select listing_id from phase3_state))#>>'{condition,mileageKm}','86000','dealer ziet de actuele kilometerstand');
select is(public.get_dealer_listing((select listing_id from phase3_state))#>>'{pendingOwnBid,id}',(select first_bid_id::text from phase3_state),'dealer ziet zijn eigen eerdere bod');
select throws_ok($$ select public.place_bid((select round_id from phase3_state),1200000,'70000000-0000-0000-0000-000000000003') $$,'P0001','stale_vehicle_revision','oude client kan niet ongemerkt bieden');
select throws_ok($$ select public.place_bid_for_revision((select round_id from phase3_state),1200000,'70000000-0000-0000-0000-000000000004',(select revision_before from phase3_state)) $$,'P0001','stale_vehicle_revision','oude voertuigversie geweigerd');
select throws_ok($$ select public.confirm_auction_bid_revision((select round_id from phase3_state),(select winning_bid_id from phase3_state),(select revision_after from phase3_state)) $$,'P0001','own_bid_required','dealer kan niet namens een andere garage bevestigen');
select is((public.confirm_auction_bid_revision((select round_id from phase3_state),(select first_bid_id from phase3_state),(select revision_after from phase3_state))->>'confirmed')::boolean,true,'dealer bevestigt eigen eerdere bedrag');
select is(public.get_dealer_listing((select listing_id from phase3_state))#>>'{pendingOwnBid,id}',null,'bevestiging hoeft niet opnieuw');
reset role;
select is((select highest_bid_id from public.bid_rounds where id=(select round_id from phase3_state)),(select first_bid_id from phase3_state),'alleen bevestigd bod staat bovenaan');
select is((select count(*) from public.bids where bid_round_id=(select round_id from phase3_state)),2::bigint,'bevestiging herschrijft geen biedingen');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d2","role":"authenticated","aal":"aal1"}', true);
select throws_ok($$ select public.admin_record_live_vehicle_change('40000000-0000-0000-0000-000000000001',(select revision_after from phase3_state),87000,'X','','',2,'','Onbevoegde wijziging') $$,'P0001','staff_required','dealer kan de aanvraag niet wijzigen');
reset role;

alter table public.bids disable trigger bids_append_only;
update public.bids set created_at=now()-interval '2 hours' where bid_round_id=(select round_id from phase3_state);
alter table public.bids enable trigger bids_append_only;
update public.bid_rounds set starts_at=now()-interval '25 hours',ends_at=now()-interval '1 hour' where id=(select round_id from phase3_state);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","aal":"aal1"}', true);
select throws_ok($$ select public.admin_record_live_vehicle_change('40000000-0000-0000-0000-000000000001',(select revision_after from phase3_state),87000,'X','','',2,'','Te late wijziging') $$,'P0001','auction_not_live','verlopen ronde kan niet worden gewijzigd');
select is(public.admin_close_bid_round((select round_id from phase3_state))->>'outcome_status','closed_with_winner','ronde sluit met bevestigd bod');
reset role;
select is((select bid_id from public.winner_reservations where bid_round_id=(select round_id from phase3_state)),(select first_bid_id from phase3_state),'onbevestigde hogere bieding wint niet');
select * from finish();
rollback;

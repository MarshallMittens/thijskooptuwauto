begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select id, email, now(), '{}'::jsonb, '{}'::jsonb, now(), now() from (values
 ('a1110000-0000-0000-0000-000000000001'::uuid,'sold-admin@example.test'),
 ('a1110000-0000-0000-0000-000000000002'::uuid,'sold-operator@example.test'),
 ('a1110000-0000-0000-0000-000000000003'::uuid,'sold-dealer@example.test'),
 ('a1110000-0000-0000-0000-000000000009'::uuid,'sold-blocked-admin@example.test'),
 ('a1110000-0000-0000-0000-000000000010'::uuid,'sold-seller@example.test')
) fixture(id,email);
insert into public.staff_memberships(user_id,role) values
 ('a1110000-0000-0000-0000-000000000001','admin'),
 ('a1110000-0000-0000-0000-000000000002','operator'),
 ('a1110000-0000-0000-0000-000000000009','admin');
update public.profiles set account_blocked=true where id='a1110000-0000-0000-0000-000000000009';
insert into public.companies(id,legal_name,kvk_number,street,house_number,postal_code,city,contact_name,email,phone,status)
values('b1110000-0000-0000-0000-000000000001','Sold Test Garage','81110001','Testweg','1','1234AB','Testdam','Fictieve Dealer','sold-dealer@example.test','0611111111','approved');
insert into public.company_memberships(company_id,user_id,role,status)
values('b1110000-0000-0000-0000-000000000001','a1110000-0000-0000-0000-000000000003','owner','active');
insert into public.seller_contacts(id,full_name,email,phone,postal_code)
values('c1110000-0000-0000-0000-000000000001','Fictieve Verkoper','sold-seller@example.test','0699999999','9999ZZ');
insert into public.vehicles(id,registration_normalized,make,model)
values('d1110000-0000-0000-0000-000000000001','SO11AA','TEST','SOLD');
insert into public.applications(id,seller_contact_id,vehicle_id,status)
select id,'c1110000-0000-0000-0000-000000000001','d1110000-0000-0000-0000-000000000001',status::public.application_status from (values
 ('e1110000-0000-0000-0000-000000000001'::uuid,'ready'),
 ('e1110000-0000-0000-0000-000000000002'::uuid,'draft'),
 ('e1110000-0000-0000-0000-000000000003'::uuid,'ready'),
 ('e1110000-0000-0000-0000-000000000004'::uuid,'ready'),
 ('e1110000-0000-0000-0000-000000000005'::uuid,'closed'),
 ('e1110000-0000-0000-0000-000000000007'::uuid,'ready')
) fixture(id,status);
update public.applications set archived_at=now(),archived_by='a1110000-0000-0000-0000-000000000001',archive_reason='Fictief archief' where id='e1110000-0000-0000-0000-000000000003';
insert into public.seller_application_access(application_id,user_id)
select id,'a1110000-0000-0000-0000-000000000010' from public.applications where id in ('e1110000-0000-0000-0000-000000000001','e1110000-0000-0000-0000-000000000004');
insert into public.vehicle_revisions(id,vehicle_id,revision_number,snapshot)
values('f1110000-0000-0000-0000-000000000001','d1110000-0000-0000-0000-000000000001',1,'{"vehicle":{"registration":"SO11AA"}}');
insert into public.listings(id,application_id,vehicle_revision_id,status,published_at) values
 ('11110000-0000-0000-0000-000000000001','e1110000-0000-0000-0000-000000000001','f1110000-0000-0000-0000-000000000001','published',now()),
 ('11110000-0000-0000-0000-000000000004','e1110000-0000-0000-0000-000000000004','f1110000-0000-0000-0000-000000000001','published',now());
insert into public.bid_rounds(id,listing_id,status,starts_at,ends_at) values
 ('21110000-0000-0000-0000-000000000001','11110000-0000-0000-0000-000000000001','active',now()-interval '1 minute',now()+interval '23 hours 59 minutes'),
 ('21110000-0000-0000-0000-000000000004','11110000-0000-0000-0000-000000000004','closed',now()-interval '25 hours',now()-interval '1 hour');
insert into public.bids(id,bid_round_id,company_id,placed_by,amount_cents,idempotency_key) values
 ('31110000-0000-0000-0000-000000000001','21110000-0000-0000-0000-000000000001','b1110000-0000-0000-0000-000000000001','a1110000-0000-0000-0000-000000000003',100000,'41110000-0000-0000-0000-000000000001'),
 ('31110000-0000-0000-0000-000000000004','21110000-0000-0000-0000-000000000004','b1110000-0000-0000-0000-000000000001','a1110000-0000-0000-0000-000000000003',200000,'41110000-0000-0000-0000-000000000004');
insert into public.winner_reservations(id,bid_round_id,bid_id,company_id,amount_cents) values
 ('51110000-0000-0000-0000-000000000004','21110000-0000-0000-0000-000000000004','31110000-0000-0000-0000-000000000004','b1110000-0000-0000-0000-000000000001',200000);
insert into public.handling_fee_settings(seller_cents,buyer_cents,vat_percent,created_by)
values(10000,20000,21,'a1110000-0000-0000-0000-000000000001');
insert into public.deal_cases(application_id,selected_bid_id,status,agreed_at) values
 ('e1110000-0000-0000-0000-000000000004','31110000-0000-0000-0000-000000000004','agreed',now()),
 ('e1110000-0000-0000-0000-000000000007',null,'agreed',now());
insert into public.handling_fee_settings(seller_cents,buyer_cents,vat_percent,created_by)
values(99000,99000,9,'a1110000-0000-0000-0000-000000000001');
insert into public.appointments(id,winner_reservation_id,application_id,status)
values('61110000-0000-0000-0000-000000000004','51110000-0000-0000-0000-000000000004','e1110000-0000-0000-0000-000000000004','attended');
insert into public.inspections(id,appointment_id,application_id,company_id,status,inspected_at,created_by,idempotency_key)
values('71110000-0000-0000-0000-000000000004','61110000-0000-0000-0000-000000000004','e1110000-0000-0000-0000-000000000004','b1110000-0000-0000-0000-000000000001','completed',now(),'a1110000-0000-0000-0000-000000000003','91110000-0000-0000-0000-000000000004');
insert into public.sale_agreements(id,winner_reservation_id,inspection_id,application_id,vehicle_revision_id,original_bid_cents,agreed_price_cents,terms_version,terms_status,status,dealer_confirmed_at,seller_confirmed_at)
values('81110000-0000-0000-0000-000000000004','51110000-0000-0000-0000-000000000004','71110000-0000-0000-0000-000000000004','e1110000-0000-0000-0000-000000000004','f1110000-0000-0000-0000-000000000001',200000,200000,'phase4-concept-v1','test','agreed',now(),now());

set local role anon;
select set_config('request.jwt.claims','{"role":"anon"}',true);
select throws_ok($$select public.admin_mark_application_sold('e1110000-0000-0000-0000-000000000001')$$,'42501',null,'anon heeft geen execute');
reset role;
set local role service_role;
select set_config('request.jwt.claims','{"sub":"a1110000-0000-0000-0000-000000000001","role":"service_role"}',true);
select throws_ok($$select public.admin_mark_application_sold('e1110000-0000-0000-0000-000000000001')$$,'P0001','admin_required','service_role is geen geauthenticeerde adminsessie');
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a1110000-0000-0000-0000-000000000003","role":"authenticated"}',true);
select throws_ok($$select public.admin_mark_application_sold('e1110000-0000-0000-0000-000000000001')$$,'P0001','admin_required','goedgekeurde dealer geweigerd');
select throws_ok($$update public.applications set sold_at=now(),sold_by=auth.uid(),status='closed' where id='e1110000-0000-0000-0000-000000000001'$$,'42501',null,'directe update geweigerd');
select set_config('request.jwt.claims','{"sub":"a1110000-0000-0000-0000-000000000010","role":"authenticated"}',true);
select throws_ok($$select public.admin_mark_application_sold('e1110000-0000-0000-0000-000000000001')$$,'P0001','admin_required','eigen verkoper geweigerd');
select set_config('request.jwt.claims','{"sub":"a1110000-0000-0000-0000-000000000002","role":"authenticated"}',true);
select throws_ok($$select public.admin_mark_application_sold('e1110000-0000-0000-0000-000000000001')$$,'P0001','admin_required','operator geweigerd');
select set_config('request.jwt.claims','{"sub":"a1110000-0000-0000-0000-000000000009","role":"authenticated"}',true);
select throws_ok($$select public.admin_mark_application_sold('e1110000-0000-0000-0000-000000000001')$$,'P0001','admin_required','geblokkeerde admin geweigerd');
select set_config('request.jwt.claims','{"sub":"a1110000-0000-0000-0000-000000000001","role":"anon"}',true);
select throws_ok($$select public.admin_mark_application_sold('e1110000-0000-0000-0000-000000000001')$$,'P0001','admin_required','ongeldige tokenrol geweigerd');
select set_config('request.jwt.claims','{"sub":"a1110000-0000-0000-0000-000000000001","role":"authenticated","aal":"aal1"}',true);
select throws_ok($$select public.admin_mark_application_sold('ffffffff-ffff-ffff-ffff-ffffffffffff')$$,'P0001','application_not_found','onbekend dossier geweigerd');
select throws_ok($$select public.admin_mark_application_sold('e1110000-0000-0000-0000-000000000002')$$,'P0001','submitted_application_required','concept geweigerd');
select throws_ok($$select public.admin_mark_application_sold('e1110000-0000-0000-0000-000000000003')$$,'P0001','application_archived','archief geweigerd');
select throws_ok($$select public.admin_mark_application_sold('e1110000-0000-0000-0000-000000000007')$$,'P0001','sale_agreement_required','akkoordstatus zonder bewijs is geen voltooide verkoop');
select is((public.get_admin_application('e1110000-0000-0000-0000-000000000005')->>'soldAt'),null::text,'gewoon gesloten wordt niet verkocht genoemd');
reset role;
select is((select count(*) from public.handling_fee_invoices),0::bigint,'nog geen factuur voor afgeronde verkoop');
insert into public.deal_cases(application_id,status) values('e1110000-0000-0000-0000-000000000001','discussing');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a1110000-0000-0000-0000-000000000001","role":"authenticated"}',true);
select throws_ok($$select public.admin_mark_application_sold('e1110000-0000-0000-0000-000000000001')$$,'P0001','sale_followup_active','lopende bespreking beschermd');
select is((select status::text from public.bid_rounds where id='21110000-0000-0000-0000-000000000001'),'active','mislukte verkoopstatus verandert biedronde niet');
reset role;
delete from public.deal_cases where application_id='e1110000-0000-0000-0000-000000000001';
update public.bid_rounds set outcome_status='disputed' where id='21110000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a1110000-0000-0000-0000-000000000001","role":"authenticated"}',true);
select throws_ok($$select public.admin_mark_application_sold('e1110000-0000-0000-0000-000000000001')$$,'P0001','sale_disputed','veilinggeschil beschermd');
reset role;
update public.bid_rounds set outcome_status='pending' where id='21110000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a1110000-0000-0000-0000-000000000001","role":"authenticated"}',true);
select lives_ok($$select public.admin_mark_application_sold('e1110000-0000-0000-0000-000000000001')$$,'admin markeert een werkelijke verkoop zonder online kooproute');
select ok((select sold_at is not null from public.applications where id='e1110000-0000-0000-0000-000000000001'),'verkoopdatum vastgelegd');
select is((select sold_by::text from public.applications where id='e1110000-0000-0000-0000-000000000001'),'a1110000-0000-0000-0000-000000000001','admin als actor vastgelegd');
select is((select status::text from public.applications where id='e1110000-0000-0000-0000-000000000001'),'closed','aanvraag gesloten');
select is((select status::text from public.bid_rounds where id='21110000-0000-0000-0000-000000000001'),'cancelled','actieve biedronde gestopt');
select is((select status::text from public.listings where id='11110000-0000-0000-0000-000000000001'),'withdrawn','aanbod ingetrokken');
select is((select count(*) from public.bids where bid_round_id='21110000-0000-0000-0000-000000000001'),1::bigint,'bod bewaard');
select is((select count(*) from public.notification_outbox where entity_id='11110000-0000-0000-0000-000000000001' and event_type='listing.published' and status='cancelled'),1::bigint,'onverzonden aanbodmail geannuleerd');
select ok((public.get_admin_application('e1110000-0000-0000-0000-000000000001')->>'soldAt') is not null,'dossier toont verkoopstatus');
select ok((select item->>'soldAt' is not null and (item->>'canRestartAuction')::boolean=false from jsonb_array_elements(public.list_admin_applications()) item where item->>'id'='e1110000-0000-0000-0000-000000000001'),'overzicht toont verkocht zonder herstart');
select lives_ok($$select public.admin_mark_application_sold('e1110000-0000-0000-0000-000000000001')$$,'herhaalde aanvraag idempotent');
select is((select count(*) from public.audit_log where entity_id='e1110000-0000-0000-0000-000000000001' and action='application.sold'),1::bigint,'exact een verkoop-auditregel');
select throws_ok($$select public.admin_reopen_auction_24h('e1110000-0000-0000-0000-000000000001','Fictieve herstart',gen_random_uuid())$$,'P0001','published_listing_required','geen herstart via RPC');
select throws_ok($$select public.admin_approve_and_publish_application('e1110000-0000-0000-0000-000000000001')$$,'P0001','application_not_reviewable','geen herpublicatie via goedkeuring');
reset role;
select throws_ok($$update public.applications set status='ready' where id='e1110000-0000-0000-0000-000000000001'$$,'P0001','application_sold','verkocht kan niet heropend worden');
select throws_ok($$update public.applications set sold_at=null,sold_by=null where id='e1110000-0000-0000-0000-000000000001'$$,'P0001','application_sold','verkoopmarkering kan niet gewist worden');
select throws_ok($$update public.listings set status='published' where id='11110000-0000-0000-0000-000000000001'$$,'P0001','application_sold','database blokkeert publicatie');
select throws_ok($$update public.bid_rounds set status='active' where id='21110000-0000-0000-0000-000000000001'$$,'P0001','application_sold','database blokkeert nieuwe biedactiviteit');
select throws_ok($$insert into public.deal_cases(application_id) values('e1110000-0000-0000-0000-000000000001')$$,'P0001','application_sold','geen nieuwe kooproute na verkoop');
select throws_ok($$insert into public.appointments(application_id,winner_reservation_id) values('e1110000-0000-0000-0000-000000000001','51110000-0000-0000-0000-000000000004')$$,'P0001','application_sold','geen nieuwe afspraak na verkoop');
select is((select count(*) from public.deal_cases where application_id='e1110000-0000-0000-0000-000000000001'),0::bigint,'geen fictief online koopakkoord aangemaakt');
select is((select count(*) from public.handling_fee_invoices),0::bigint,'geen factuur zonder bestaande kooproute');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a1110000-0000-0000-0000-000000000003","role":"authenticated"}',true);
select is(jsonb_array_length(public.list_dealer_listings(null,null,null)),1,'dealer ziet verkochte auto niet meer');
select throws_ok($$select public.place_bid('21110000-0000-0000-0000-000000000001',120000,gen_random_uuid())$$,'P0001','listing_not_published','dealer kan niet meer bieden');
select throws_ok($$select public.get_dealer_listing('11110000-0000-0000-0000-000000000001')$$,'P0001','listing_not_found','oude aanbodlink niet meer bruikbaar');
select set_config('request.jwt.claims','{"sub":"a1110000-0000-0000-0000-000000000001","role":"authenticated"}',true);
select lives_ok($$select public.admin_mark_application_sold('e1110000-0000-0000-0000-000000000004')$$,'bevestigde online koop kan worden afgerond');
reset role;
select is((select status::text from public.deal_cases where application_id='e1110000-0000-0000-0000-000000000004'),'completed','bestaande koopafhandeling afgerond');
select ok((select completed_at is not null from public.deal_cases where application_id='e1110000-0000-0000-0000-000000000004'),'afrondmoment vastgelegd');
select is((select count(*) from public.handling_fee_invoices),2::bigint,'bestaande factuurtrigger maakt twee losse conceptfacturen');
select is((select total_cents from public.handling_fee_invoices where payer='seller'),10000::bigint,'verkoperstarief uit vastgelegde momentopname');
select is((select total_cents from public.handling_fee_invoices where payer='buyer'),20000::bigint,'kopertarief uit vastgelegde momentopname');
select is((select status from public.sale_agreements where id='81110000-0000-0000-0000-000000000004'),'agreed','origineel koopakkoord blijft bewaard');
select is((select status::text from public.bid_rounds where id='21110000-0000-0000-0000-000000000004'),'closed','afgesloten veilinghistorie blijft behouden');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a1110000-0000-0000-0000-000000000001","role":"authenticated"}',true);
select lives_ok($$select public.admin_mark_application_sold('e1110000-0000-0000-0000-000000000004')$$,'dubbele verkoopbevestiging veilig');
select lives_ok($$select public.admin_archive_application('e1110000-0000-0000-0000-000000000004','Fictieve verkoop afgerond')$$,'verkochte auto kan naar archief');
reset role;
select is((select count(*) from public.handling_fee_invoices),2::bigint,'geen dubbele conceptfacturen');
select ok((select sold_at is not null and archived_at is not null from public.applications where id='e1110000-0000-0000-0000-000000000004'),'archief bewaart verkoopstatus');
select * from finish();
rollback;

# Fase 6 — operatie en klachten

## Lokale functies

- `/mijn-aanvraag`: verkoper opent en volgt klachten bij het eigen dossier.
- `/dealer/klachten`: alleen de betrokken winnende dealer opent en volgt klachten.
- `/beheer/aanvragen/[id]`: tijdlijn, privébewijs, tweede beoordeling en uitkomst.
- `/beheer/operatie`: outboxstatus, open klachten, incidenten, reconciliatie, testdocumenten en herstelbewijs.

Klachtbewijs accepteert JPEG, PNG en WebP, wordt opnieuw als JPEG opgeslagen en verliest bronmetadata. Upload geen identiteitsdocumenten, kentekenbewijzen of bankgegevens.

## Outbox-worker

De interne `POST /api/internal/operations/outbox`-route vereist `Authorization: Bearer <OPERATIONS_JOB_SECRET>`. De geplande `GET` gebruikt een afzonderlijke `CRON_SECRET`. De worker vereist `OUTBOX_DELIVERY_ENABLED=true`, Resend en een geldige UTC-begindatum in `OUTBOX_DELIVERY_STARTED_AT`. De eigenaar heeft op 29 november opdracht gegeven de complete mailketen in te richten. Alleen Production heeft de algemene worker aan; Preview houdt die uit.

De worker claimt maximaal 25 berichten met een lease, gebruikt de opgeslagen idempotentiesleutel richting Resend en plant mislukte pogingen opnieuw. Na acht pogingen blijft het bericht voor handmatige beoordeling staan. Verouderde, ingetrokken en historische simulatorberichten worden geannuleerd. Selectie en leaseherstel respecteren de begindatum; 31 historische pending meldingen vallen buiten automatische bezorging. Directe aanvraag-/biedbevestigingen en dealermails bij nieuwe publicatie gebruiken dezelfde lease en inhoud.

Supabase `pg_cron` roept iedere vijf minuten de vaste HTTPS-route aan met de synchrone `http`-extensie. Het geheim en de onveranderlijke begindatum staan in Vault onder `thijs_mail_cron_secret_v1` en `thijs_mail_delivery_started_at_v1`. De opdracht leest het geheim tijdens uitvoering; er staat geen sleutel in de opdrachttekst of een HTTP-wachtrij. Een HTTP-fout maakt de cronrun zichtbaar mislukt. Controleer daarnaast `operation_runs` en de outbox op bezorgfouten: een geslaagde HTTP-aanroep kan nog individuele mislukte mails bevatten.

Herstel: zet de job `thijs-mail-delivery-every-five-minutes` tijdelijk uit en/of `OUTBOX_DELIVERY_ENABLED=false`, gevolgd door een heruitrol. Laat de begindatum en idempotentiesleutels intact. Verwerk de oude cohort alleen na afzonderlijke beoordeling. `sent` betekent dat Resend de mail heeft geaccepteerd; bounces/inboxplaatsing worden niet met een webhook gevolgd.

Supabase Auth gebruikt afzonderlijk Resend SMTP (`smtp.resend.com:465`, gebruiker `resend`, sleutel als wachtwoord) met afzender `info@thijskooptuwauto.nl`, drie Nederlandse sjablonen en Site URL `https://www.thijskooptuwauto.nl`. Geheimen worden via afgeschermde invoer/doorgegeven geheugen ingesteld en niet in de repository opgeslagen. De bevestigingspagina gebruikt een expliciete POST zodat een e-mailscanner geen link verbruikt.

### Wachttijd bij wachtwoordherstel

Op verzoek van de eigenaar is het gewenste minimuminterval tien seconden per gebruiker. De lokale Auth-configuratie gebruikt `auth.email.max_frequency = "10s"`. Dit interval geldt ook voor andere Auth-mails; het is geen wachttijd voor de geldigheid van een herstellink. De live instelling moet afzonderlijk worden gezet in Supabase, via Authentication > Rate Limits, Minimum interval per user (Management API: `smtp_max_frequency: 10`). Een GitHub- of Vercel-uitrol wijzigt de hosted Auth-configuratie niet.

Controleer in hetzelfde project de actuele Auth-logs van een geweigerde aanvraag en het projectbrede `rate_limit_email_sent` met de bestaande eigen SMTP-configuratie. Een 429 kan ook voortkomen uit het gedeelde mailquotum of de IP-limiet; tien seconden per gebruiker heft die niet op. Bij een te laag mailquotum moet de beheerder het begrensd aanpassen aan het verwachte gebruik en het bestaande Resend-abonnement. Schakel emailbevestiging, de eenmalige tokencontrole en overige misbruikbeveiliging niet uit. Gebruik geen globale `supabase config push` vanaf de lokale configuratie om dit op te lossen, omdat die andere hosted instellingen kan overschrijven. Controleer na de gerichte wijziging met twee eigen testaccounts dat een eerste aanvraag onafhankelijk werkt en herhaling na tien seconden mogelijk is. Hosted wijziging en dergelijke mailproeven zijn nog niet uitgevoerd vanuit ChatGPT.

## Factuurgegevens

Fase 6 maakt uitsluitend geblokkeerde testrecords. Er is geen factuur-PDF, boekhoudkoppeling of fiscale aanname. Een echt document vereist eerst een besluit over vergoeding, betalende partij, btw, nummerreeks, juridische entiteit en correctieregels.

## Nog extern nodig

- productiemonitoring en storingsmeldingen;
- verantwoordelijke personen en bereikbaarheidsafspraken;
- productieback-upfrequentie, retentie, encryptie, RTO en RPO;
- onafhankelijke herstelproef en beveiligingscontrole;
- juridische klachtenprocedure en gepubliceerde reactietermijnen.

### Wachtwoord opslaan na herstel
De wachtwoordactie gebruikt uitsluitend de geverifieerde eigen sessie en de Auth API. `same_password`, `weak_password`, sessieverlies, reauthenticatie en rate limits krijgen een passende herstelmelding. Als Auth extra verificatie verlangt, kan de gebruiker expliciet een verificatiecode aanvragen en die als nonce meesturen. Bij onbekende fouten staat een willekeurige foutreferentie bij de melding; zoek deze in Vercel-logs onder `auth.password_update_failed` (alleen toegestane foutcode, status en referentie). Controleer zo nodig de corresponderende Supabase Auth-logs; deel geen wachtwoorden, tokens of e-mailcodes. De echte hosted Auth-instellingen en de exacte oorzaak van de gemelde fout zijn niet vanuit de repository te bepalen.

De foutmelding bij wachtwoord opslaan toont nu de toegestane Auth-foutcode afzonderlijk. Bij technische fouten en verzoeklimieten wordt ook een foutreferentie getoond; de bijbehorende log bevat uitsluitend referentie, operatie (`update` of `send_code`), toegestane code en HTTP-status. Zwakke wachtwoorden worden uitgelegd aan de hand van de officiële redenen `length`, `characters` en `pwned`; de onbekende actuele hosted wachtwoordeisen worden niet als vaste nieuwe lokale eisen gepresenteerd. Bij een time-out is de wijziging niet bevestigd en kan de gebruiker eerst met het nieuwe wachtwoord proberen in te loggen.

### Overbodenmeldingen
De bestaande `bid.outbid`-wachtrijmail wordt automatisch verwerkt door de vijfminutenworker. De mail vermeldt het voertuig uit de gepubliceerde revisie, het actuele hoogste bod bij het opstellen (niet de oorspronkelijke eventwaarde), de resterende tijd naar beneden afgerond op minuten, de exacte sluitdatum/-tijd in Europe/Amsterdam en de directe link naar de veiling. De resterende tijd is een momentopname; het portaal blijft leidend. De worker onderdrukt achterhaalde meldingen voor verlopen, ingetrokken of verkochte veilingen en voor bedrijven die inmiddels weer het hoogste bod hebben of niet meer goedgekeurd zijn. De bestaande ontvangersregels, leases, provider-idempotentiesleutels en planning blijven ongewijzigd; er wordt geen tweede mail toegevoegd. Nieuwe inhoud is dynamisch bij herpogingen; een eventuele provider-idempotentieconflict na een onzekere eerdere bezorging blijft zichtbaar in de outbox en wordt niet omzeild met een nieuwe sleutel.

### Biedmeldingen zonder mailspam
Een `bid.outbid` zonder `participant_fanout` is de verloren hoogste positie. Na een geslaagde handmatige of automatische biedactie probeert de server deze direct te bezorgen via de bestaande outboxlease, uitsluitend binnen de actieve ronde en het productiecohort. Meerdere automatische tegenbiedingen in dezelfde gecommitteerde transactie worden per bedrijf gebundeld tot één directe melding; een nieuw verlies in een andere transactie blijft urgent. De vijfminutenworker herstelt gemiste directe pogingen. Andere deelnemende garages ontvangen geen mail per fanout-event: de worker valideert dat event en maakt een unieke `bid_round.outbid_digest` op basis van ronde, bedrijf en voorgaande digest. Een lopende digest bundelt nieuwe events; de volgende digest is pas verschuldigd minimaal tien minuten na de vorige afhandeling. In de laatste tien minuten worden digests onderdrukt. De worker plant voor actieve rondes die binnen tien minuten eindigen één `bid_round.ending_reminder` per deelnemend goedgekeurd bedrijf, verschuldigd vijf minuten vóór sluiting; de actuele hoogste bieder en verlopen rondes worden bij verzending uitgesloten. De bestaande vijfminutencron kan een herinnering later dan exact vijf minuten vóór sluiting bezorgen; verlopen meldingen worden niet alsnog verstuurd. Voor een nauwere timing kan de bestaande hosted cronjob na operationele controle via de Supabase-dashboardinstellingen naar iedere minuut worden aangepast; geen nieuwe betaalde scheduler is nodig. De gefeliciteerde winnaar is uitsluitend de actuele, vastgelegde winnaarreservering met het databasebedrag en de link naar Gewonnen dossiers. Dit verandert geen koop- of afsluitlogica. Het automatisch verzenden van de felicitatie vereist dat de bestaande afsluitfunctie de uitslag heeft vastgelegd. Er zijn geen productie-e-mails verstuurd bij tests.

### Interne winnaaroverdracht
Bij verwerking van een nieuwe, transactionele `bid_round.winner_reserved`-melding wordt vóór de dealerbezorgpoging een afzonderlijk duurzaam `bid_round.internal_winner_reserved`-record met één unieke sleutel per ronde aangemaakt. Historische reeds verwerkte winnaarmails worden niet opnieuw geactiveerd. De interne melding is onafhankelijk van acceptatie van de dealermail door Resend; bij een mislukte enqueue blijft de oorspronkelijke melding herstelbaar. Beide gebruiken de bestaande vijfminutenworker, leases en herpogingen. De interne melding kan daarom in de volgende batch worden verwerkt. Alleen het bestaande zakelijke adres `info@thijskooptuwauto.nl` komt in aanmerking; het moet in de bestaande tabel `application_alert_recipients` met `enabled = true` staan. Controleer die instelling in de hosted database met `select enabled from public.application_alert_recipients where email = 'info@thijskooptuwauto.nl';`. De server voegt zelf geen ontvanger toe. De mail bevat gepubliceerd voertuig, vastgelegd winnend bod, contactgegevens van beide partijen en een beveiligde dossierlink. Foto's en volledige biedhistorie blijven in beheer. De huidige reservering en ontvanger worden opnieuw gecontroleerd; vrijgegeven, gearchiveerde of inmiddels verkochte dossiers worden niet alsnog als nieuwe winnaar gemeld. Het bericht volgt op de daadwerkelijke afsluitregistratie, niet uitsluitend op het verlopen van de klok. Geen wijziging aan de database, afsluitplanning of mailproviderconfiguratie.

### Voorwaardenversie 2026-12-01
Pas eerst `supabase/migrations/202612010001_application_terms_version.sql` toe in de hosted database. De migratie is herhaalbaar en wijzigt uitsluitend de toegestane voorwaardenversies in de bestaande finalisatiefunctie; oude en nieuwe serverversies blijven tijdens de uitrol compatibel. Publiceer pas daarna de nieuwe applicatie. Zonder migratie wordt de nieuwe versie bij het indienen geweigerd. De download van 2026-11-30 blijft ongewijzigd beschikbaar; de nieuwe tekst heeft een eigen versie en hash. Controleer een fictieve aanvraag in een geïsoleerde omgeving. Geen retroactieve wijziging van de auditlog.

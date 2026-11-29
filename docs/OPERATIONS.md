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

## Factuurgegevens

Fase 6 maakt uitsluitend geblokkeerde testrecords. Er is geen factuur-PDF, boekhoudkoppeling of fiscale aanname. Een echt document vereist eerst een besluit over vergoeding, betalende partij, btw, nummerreeks, juridische entiteit en correctieregels.

## Nog extern nodig

- productiemonitoring en storingsmeldingen;
- verantwoordelijke personen en bereikbaarheidsafspraken;
- productieback-upfrequentie, retentie, encryptie, RTO en RPO;
- onafhankelijke herstelproef en beveiligingscontrole;
- juridische klachtenprocedure en gepubliceerde reactietermijnen.

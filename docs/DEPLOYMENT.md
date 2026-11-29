# Publicatie, migraties en herstel

## Mailinrichting — 29 november 2026

De eigenaar heeft de complete mailketen aangevraagd. Production krijgt `APP_URL=https://www.thijskooptuwauto.nl`, een eigen `CRON_SECRET`, `OUTBOX_DELIVERY_ENABLED=true` en een vaste UTC-begindatum. Preview behoudt het acceptatieadres en een uitgeschakelde algemene worker. De bestaande Resend-sleutel en afzender worden hergebruikt; er komt geen nieuw betaald abonnement bij.

Alleen de twee mailmigraties `202611290001` (pg_cron/http) en `202611290002` (dealerstatusmeldingen) horen bij deze uitrol. De onvoltooide lokale KvK-migratie valt erbuiten. Publiceer eerst de nieuwe Auth-bevestigingsroute en activeer daarna de drie hosted mailsjablonen, canonieke Site URL en eigen Resend SMTP. De vijfminutentaak wordt pas na READY en een geauthenticeerde proef geactiveerd. De oude wachtrij wordt niet terugwerkend bezorgd. Actuele controle- en herstelstappen staan in `docs/OPERATIONS.md`.

## Actuele Production-inrichting — 28 november 2026

De eigenaar heeft expliciet toestemming gegeven voor Vercel Production met de bestaande Supabase-database en zonder nieuw betaald abonnement. De eerdere beperking tot Preview is voor deze technische publicatie vervangen. De foutmails kwamen van GitHub-pushes naar `main`: Vercel bouwde Production terwijl alle benodigde configuratie uitsluitend scope Preview had. Negen bestaande variabelen hebben nu aanvullend scope Production; de geheime waarden zijn niet uitgelezen of gewijzigd. `PRODUCTION_DEPLOYMENT_APPROVED=true` is apart voor Production ingesteld. De validatiefunctie is ongewijzigd; Preview behoudt zijn vorige instellingen. Mailworker, Resend en betaalsimulator zijn niet geactiveerd.

De echte automatische GitHub-deployment van commit `34afbf42f8ad877afc059babe5014d19f3140ccb` is succesvol: `dpl_GkTzzTTXzR7m7WET4Md9N7zXyUx1`, `source: git`, `target: production`, status `READY`, https://thijskooptuwauto-dytg9fvoj-jeroenderaef-6403.vercel.app. De functies draaien in `fra1`, nu permanent vastgelegd in `vercel.json`. Het teamplan is opnieuw gecontroleerd en blijft Hobby.

`thijskooptuwauto.nl`, `www.thijskooptuwauto.nl` en `thijskooptuwauto-acceptatie.vercel.app` zijn als geverifieerde projectdomeinen zonder branchbeperking geregistreerd en verwijzen naar de geslaagde Production-deployment. Ze volgen voortaan automatisch geslaagde Production-updates vanaf `main`. De oude instructie om na iedere wijziging handmatig Preview-aliases te verplaatsen geldt niet meer voor deze drie adressen. De acceptatiealias is hiermee een extra naam voor dezelfde website en database, geen afgescheiden acceptatieomgeving.

Controle: lint, TypeScript, 69 unit-tests, build en repositorycontrole slagen. De zeven publieke browserproeven op `www` slagen online in 20,8 seconden. Health geeft HTTP 200 en de gastredirect van beheer naar inloggen geeft HTTP 307 op alle drie adressen. Alle aliasdoelen zijn ook via de Vercel-API gecontroleerd. Er is geen aanvraag ingediend of mail verstuurd. SQL-tests zijn niet herhaald omdat uitsluitend hostingconfiguratie en documentatie wijzigen; de 508 eerder geslaagde databasecontroles zijn geen nieuwe run. Ingelogde verkoop- en mailflows zijn niet opnieuw getest.

Nieuwe werkwijze: controleer de wijzigingen, commit en push naar `main`, volg de automatisch aangemaakte Production-deployment tot `READY`, verifieer dat de commit overeenkomt en controleer de domeinen plus passende browserproeven. Gebruik geen handmatige Preview-publicatie als vervanging voor een mislukte Production-build. Bestaande historische ERROR-deployments en oude foutmails blijven als historie bestaan; ze worden niet verwijderd of verborgen.

Dit is geen nieuwe database-inrichting of goedkeuring van commercieel beleid: bestaande testpolicies en open voorwaarden blijven ongewijzigd. De Resend-domeinverificatie, API-key en werkende mailbezorging blijven een afzonderlijke configuratiestap. De onderstaande Preview-releasebeschrijvingen zijn historie.

## Actuele testrelease — 27 november 2026

Codeversie `72c8e81934b9c58ca51eb4997c0f755ef203a548` lijnt het openbare hoofdmenu en de actieknoppen rechts uit op staande schermen. Preview `dpl_2CGwm1o5UQUEqeQXaYppB9R1pbrT` is `READY`: https://thijskooptuwauto-kwzzfauzx-jeroenderaef-6403.vercel.app. De deployment-API bevestigt de exacte codecommit en Preview-doel; functieregio blijft `fra1`. Acceptatiealias, hoofddomein en www verwijzen naar deze versie. Bij een volgende release alle drie directe aliases bijwerken.

Lint, TypeScript, 69 unit-tests, build en repositorycontrole slagen. De zeven bestaande publieke browserproeven slagen lokaal in 12,7 seconden. Aanvullende browsercontroles op 390, 768, 850, 1080 en 1440 pixels bevestigen rechteruitlijning, geen horizontale overflow en een taalmenu dat voor de header blijft. Op alle drie online adressen zijn rechteruitlijning en health HTTP 200 opnieuw gecontroleerd bij 850 pixels: de header is 105 pixels hoog en de aanmeldknop eindigt precies op de rechter inhoudsrand. De lokale controleserver is gestopt. SQL-tests zijn niet herhaald omdat uitsluitend headerklassen wijzigen; de 508 eerder geslaagde controles zijn geen nieuwe run. Er is geen aanvraag ingediend, e-mail verstuurd, databasewijziging of mailconfiguratie uitgevoerd en geen abonnement of Production-configuratie gewijzigd.

## Voorgaande testrelease: accepteren en foto's — 27 november 2026

Codeversie `595efb334bc9593eedcfc497254c2bb6a4458046` voegt één beheerknop voor accepteren/publiceren en fotokruisjes toe. Preview `dpl_6m2dg8yZuJsxEC6FchQ9vHEnwuy1` is `READY`: https://thijskooptuwauto-llf1fwzkr-jeroenderaef-6403.vercel.app. De API bevestigt de exacte commit, Preview-doel en functieregio `fra1`. Acceptatiealias, hoofddomein en www wijzen naar deze versie; op alle drie slagen HTTPS-health (200) en de gastredirect van beheer naar inloggen (307). Alle drie directe aliases bij een volgende release bijwerken.

Migratie `202611270003_approve_application_and_remove_photo.sql` is na lokale tests toegepast op het bestaande acceptatieproject `szuhvrqvczwrbdeytahd`; de dry-run bevatte uitsluitend deze migratie. De beheerknop keurt de complete aanvraag en resterende pending foto's samen goed en opent exact 24 uur. De eerder expliciet gewenste afwezigheid van extra particuliere bevestiging wordt ondersteund via staff-acceptatie, zonder het e-mailadres geverifieerd te noemen of verkopersaccounttoegang aan te maken. Verwijderde foto's verdwijnen uit zichtbare queries en zijn rejected; historie blijft afgeschermd bewaard. De laatste approved foto van een aangeboden auto is beschermd.

Lint, TypeScript, 69 unit-tests, build en repositorycontrole slagen. De volledige geïsoleerde SQL-suite slaagt met 508 controles in 14 bestanden, waaronder 47 nieuwe controles. De lokale browserproef slaagt in 4,1 seconden voor één klik foto verwijderen, één klik goedkeuren/publiceren, zichtbaarheid van de auto en alleen bedoelde foto bij een dealer, geen automatische verkoperskoppeling en bescherming van de laatste gepubliceerde foto. Alle schrijvende proeven gebruikten uitsluitend fictieve lokale gegevens; geen bestaande aanvraag of foto is online door ons gewijzigd. De volledige historische afspraak-/koopworkflow is niet opnieuw uitgevoerd. Online zijn bereikbaarheid en gastautorisatie gecontroleerd. De tijdelijke lokale testservices zijn gestopt; mailbezorging, abonnement en Production-configuratie zijn niet geactiveerd of gewijzigd.

## Voorgaande testrelease: eenvoudig herstarten — 27 november 2026

Codeversie `3c8010179455201d59b4af262b3573ac5e095d12` voegt `Opnieuw starten voor 24 uur` toe aan het aanvragenoverzicht en het veilingdossier. Preview `dpl_HbF7yfTrRvKVgw3g7uWbx57xzcMx` is `READY`: https://thijskooptuwauto-l566qd2j0-jeroenderaef-6403.vercel.app. De deployment-API bevestigt de commit, Preview-doel en `fra1`. Alle drie bestaande aliases (acceptatie, hoofddomein en www) wijzen naar deze versie. Health geeft op elk adres HTTP 200; de beheerroutes verwijzen gasten met HTTP 307 naar inloggen. Bij een volgende Preview-release alle drie aliases bijwerken.

Migratie `202611270002_reopen_auction_24h.sql` is na lokale controle toegepast op acceptatieproject `szuhvrqvczwrbdeytahd`; de voorafgaande dry-run bevatte uitsluitend deze migratie. Afsluiten en herstarten gebeuren in één transactie met de bestaande voorwaarden, audit en idempotentie. Geen echte veiling is door ons herstart. Lint, TypeScript, 69 unit-tests, build en repositorycontrole slagen. De geïsoleerde SQL-suite slaagt met 461 controles in 13 bestanden. De gerichte lokale browserproef slaagt in 5,6 seconden voor een verlopen ronde vanuit het dossier en een afgeronde ronde vanuit het overzicht, annuleren, de voorgestelde reden, exact 24 uur en nieuw actief dealeraanbod. De ingelogde herstartactie is lokaal met fictieve gegevens getest; online is alleen bereikbaarheid en gasttoegang gecontroleerd. De zeven publieke online browserproeven hieronder horen bij de direct voorafgaande archiefrelease en zijn niet opnieuw uitgevoerd. Tijdelijke lokale testservices zijn gestopt. Geen e-mail verstuurd en geen abonnement of Production-configuratie gewijzigd.

## Voorgaande testrelease: archiveren — 27 november 2026

Codeversie `3d96b353eda33aaa45f07b995df90bfb8c6a7790` voegt adminarchivering toe aan het aanvragenoverzicht, thumbnails en lopende veilingen. Preview `dpl_7ov2sAAgv4NvrmUUgHugc1sbAFU2` is `READY`: https://thijskooptuwauto-5sc47g7fm-jeroenderaef-6403.vercel.app. De API bevestigt de codecommit, Preview-doel en functieregio `fra1`. Alle drie de bestaande aliases (acceptatie, hoofddomein en www) wijzen nu naar deze deployment. Bij een volgende release alle drie bijwerken.

Migratie `202611270001_archive_applications.sql` is na de geslaagde geïsoleerde lokale tests toegepast op het bestaande acceptatieproject `szuhvrqvczwrbdeytahd`. De voorafgaande dry-run bevatte uitsluitend deze nieuwe migratie. Geen bestaande auto is door ons gearchiveerd. De adminhandeling vereist een reden en bevestiging, stopt actieve biedrondes, bewaart de historie en weigert lopende afspraken, koopafhandeling en geschillen. De nieuwe status voor geannuleerde aanbodmails activeert geen mailworker.

Lint, TypeScript, 69 unit-tests, build en repositorycontrole slagen. De volledige lokale SQL-suite slaagt met 429 controles in 12 bestanden. Eén gerichte lokale browserproef controleert thumbnail/rij, annuleren, archiefoverzicht en gewone dealerrechten. Alle zeven publieke online browserproeven via `www` slagen in 23,5 seconden. HTTPS-health (200) en de gastredirect naar inloggen (307) slagen op elk van de drie adressen. De ingelogde archiveeractie is uitsluitend met fictieve gegevens lokaal getest; er is geen echte online aanvraag gewijzigd of e-mail verstuurd. De tijdelijke lokale testomgeving is gestopt. Dit blijft de bestaande testomgeving; er is geen abonnement of Production-configuratie gewijzigd. Mailbezorging blijft een afzonderlijke open configuratiestap.

Voorgaande release `bb6f1fd0a177179c4dc18a6a52ef6e86f1a99c63` verwijderde de knop 'Klachten' uit de dealernavigatie en stond op `dpl_7XKA1mgccYeaZivGYKtdK8SdPEA5`. De onderstaande gegevens van 26 november beschrijven eerdere releases.

Laatste testrelease op 26 november: `ea4a128`, met het herstelde taalmenu. Alle vier de talen zijn zichtbaar vóór de vaste header; gecontroleerd op vier schermbreedtes en op alle drie de webadressen. De zeven publieke browserproeven op `www` slagen opnieuw in 23,0 seconden. De echte Home-flow voor `05-pk-rb` haalt RDW-gegevens op met HTTP 200 en vult TOYOTA / TOYOTA RAV4 in. Er is geen aanvraag ingediend of e-mail verstuurd.

De eigenaar heeft op 26 november 2026 toestemming gegeven voor publicatie en vervolgens gevraagd of gratis testen mogelijk is. De huidige versie blijft uitsluitend een niet-commercieel prototype met fictieve gegevens op Vercel Preview. Dit prototype is nu ook via het hoofddomein en `www` bereikbaar als directe deploymentaliases. Hiervoor is geen Pro-keuze nodig en er is geen abonnement of nieuwe Production-build geactiveerd. De actuele domein- en hostingstatus staat in [DOMEINOVERDRACHT.md](DOMEINOVERDRACHT.md).

## Publicatiestatus — 26 november 2026

- Vercel CLI-login geslaagd. Het bestaande project `prj_GP6uLZmzi6epfLjNtn66QAghXCsR` is verbonden met `MarshallMittens/thijskooptuwauto`, branch `main`. Node.js is via de project-API van 24.x naar 22.x gewijzigd.
- Teamplan blijft Hobby. [Vercel-medewerker Anshuman Bhardwaj bevestigt](https://community.vercel.com/t/is-hobby-plan-suitable-for-a-saas-prototype/7205) dat ideeën en prototypes op Hobby kunnen worden getest. Dit traject blijft uitsluitend niet-commercieel, met fictieve aanvragen en biedingen. Pro is hiervoor geen voorwaarde. Voor echte commerciële livegang gelden afzonderlijk de [Hobby-voorwaarden](https://vercel.com/legal/terms#hobby-plan) en een geschikt plan of andere geschikte hosting; [Pricing](https://vercel.com/pricing) vermeldt voor Pro $20 per maand exclusief btw en mogelijk aanvullende verbruikskosten. Geen abonnement is geactiveerd.
- De laatste productie-deployment is `ERROR` (`npm run build exited 1`). Alle tien aangetroffen variabelen hebben alleen scope Preview; Production heeft nog geen eigen variabelen. Er is geen `RESEND_API_KEY`-variabelenaam aangetroffen. Productie-Supabase, geheimen, mailbezorging, live `APP_URL` en exacte Auth-callbacks moeten nog worden ingericht en gecontroleerd.
- [Hoofddomein](https://thijskooptuwauto.nl/) en [www](https://www.thijskooptuwauto.nl/) zijn met Vercel CLI als directe aliases aan dezelfde `READY`-Preview gekoppeld. Onafhankelijke controles om 18:41 CET bevestigen voor beide HTTPS HTTP 200 met normale certificaatvalidatie; inhoud en ETag zijn gelijk aan de acceptatiealias. Vercel heeft automatisch een gratis geldig `www`-certificaat aangemaakt met SAN `DNS:www.thijskooptuwauto.nl`. De gemelde www-404/certificaatfout is opgelost; DNS en mailboxrecords zijn niet gewijzigd.
- Dit zijn deploymentaliases, geen nieuwe Production-deployment of formele commerciële productiekoppeling. De Project Domains-API vermeldt nog alleen `thijskooptuwauto.vercel.app`; de eerdere Production-deployment blijft `ERROR`. Voor commerciële productie moeten de domeinen later correct als projectdomeinen worden ingericht.
- De password-only migratie `202611200001_password_only_portal_access.sql` is succesvol toegepast op het bestaande acceptatie-Supabase-project. De gelezen migratielijst bevestigt deze versie zowel lokaal als remote. Rollen, blokkades en objectrechten blijven behouden; bestaande factorrecords zijn intact. Dit is geen productiemigratie.
- De nieuwste taalmenu-Preview is `READY`: deployment `dpl_DKVACbTsqULG2AyUw6hgs5n9CkpX`, [deployment-URL](https://thijskooptuwauto-nuqzt14ye-jeroenderaef-6403.vercel.app), deploycommit `ea4a1283f83ad00a0f2be04aa9d8650a856d8ba8`, Node.js 22.x en functieregio `fra1`. De acceptatiealias, het hoofddomein en `www` zijn succesvol naar deze deployment omgezet; de configuratie en acceptatiemigratie passen bij deze release.

Online prototypecontrole op de nieuwste taalmenuversie: alle zeven publieke Playwright-proeven via `www` slagen in 23,0 seconden, inclusief health, formulier tot de bevestigingsstap, mobiele weergave/layout en beschermde toegangsredirects. Een echte RDW-opvraag via het kentekenformulier op de www-homepagina gaf HTTP 200 met `found: true`; `TOYOTA` en `TOYOTA RAV4` zijn automatisch ingevuld met een succesmelding. Er is hiervoor geen RDW-code gewijzigd. Er is geen aanvraag ingediend of e-mail verstuurd. Ingelogde online E2E en mailbezorging zijn niet getest; `RESEND_API_KEY` ontbreekt nog. De aliases zijn publiek bereikbaar; er is geen private Vercel-toegangslaag aangetoond. Dealer- en beheerrechten blijven via applicatie-authenticatie en RLS begrensd. Omgevingsvalidatie blijft actief en testbetalingen worden niet hersteld.

De taalmenu-overlap is lokaal aangetoond bij 850 pixels: Nederlands en Frans zaten achter de donkere header. De voordelenbalk krijgt nu alleen bij een geopende taalkeuze `has-[details[open]]:z-[60]`; het hoofdmenu blijft sticky en de voordelenbalk scrolt weg. Acht lokale controles (390, 768, 850 en 1440 pixels, telkens home en contact) bevestigen dat alle vier taalregels boven de header liggen. Aanvullende raakpunttests in de echte online interface slagen op acceptatie, apex en `www`. Lint, TypeScript, 69 unit-tests en build slagen. De CSS-wijziging heeft geen database, DNS, mailbox, abonnement of Production-deployment gewijzigd; SQL-tests zijn niet herhaald en Docker was niet beschikbaar.

Bij een volgende Preview-release moeten alle drie aliases — `thijskooptuwauto-acceptatie.vercel.app`, `thijskooptuwauto.nl` en `www.thijskooptuwauto.nl` — na controle handmatig naar de nieuwe geslaagde deployment worden gezet. Zij verwijzen nu vast naar `dpl_DKVACbTsqULG2AyUw6hgs5n9CkpX` en volgen een nieuwe Preview niet automatisch.

Voor latere commerciële publicatie blijven passende hosting, afzonderlijke productieconfiguratie/database, mail, callbacks, een geslaagde productie-deployment en domein-/HTTPS-controles aparte vervolgstappen. Deze werkzaamheden blokkeren het gratis niet-commerciële prototype niet.

Lokaal op 26 november geslaagd: repositorycontrole met 312 bestanden, lint, TypeScript, 69 unit-tests en build. SQL-tests zijn niet herhaald omdat de Docker-engine niet beschikbaar was. De 398 SQL-controles en gerichte password-only browserproef van 20 november zijn eerder lokaal bewijs voor dezelfde code, geen nieuwe controle van de hosted omgeving.

## Omgevingen

- Lokaal: Supabase CLI en fictieve gegevens.
- Acceptatie: afzonderlijk Supabase-project en Vercel Preview/acceptatieconfiguratie.
- Productie: afzonderlijk Supabase-project, Vercel-productieomgeving en Resend-domein.

Gebruik per omgeving afzonderlijke sleutels. Kies bij inrichting nabijgelegen ondersteunde EU-regio’s voor database en serverfuncties.

## Benodigde fase-2-variabelen

- `APP_URL`: publieke origin zonder pad.
- `NEXT_PUBLIC_SUPABASE_URL` en `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: publieke projectconfiguratie.
- `SUPABASE_SERVICE_ROLE_KEY`: alleen server-side voor afgebakende concept-, upload- en notificatieroutes.
- `REQUEST_FINGERPRINT_SECRET`: een willekeurige waarde van minimaal 32 tekens per omgeving voor gehashte rate-limitidentifiers.
- `DRAFT_TOKEN_SECRET`: een afzonderlijke willekeurige waarde van minimaal 32 tekens waarmee stabiele, IP-onafhankelijke conceptcapabilities worden afgeleid.
- `RDW_APP_TOKEN`: optioneel; openbare RDW-opvragen werken zonder token binnen de actuele limieten.
- `RESEND_API_KEY`: pas instellen na eigen account- en domeinverificatie. De app gebruikt standaard `Thijskooptuwauto <info@thijskooptuwauto.nl>` als afzender; `RESEND_FROM_EMAIL` is alleen een optionele overschrijving.

De particuliere ontvangstbevestiging gebruikt de banner `public/emails/bedankt-autoaanmelding.png`, een persoonlijk bericht, voertuiggegevens, een kentekenweergave en de tekstuele e-mailhandtekening van Thijs. Zowel directe verzending als de outbox-worker gebruiken dezelfde sjabloon en een tekstversie zonder afbeeldingen. `APP_URL` moet naar de publiek bereikbare website wijzen, zodat mailprogramma’s de banner kunnen laden. Antwoorden gaan naar `info@thijskooptuwauto.nl`. De banner bevat geen verkopersgegevens; private voertuigfoto’s worden niet publiek gemaakt of als openbare e-mailafbeelding gebruikt.
- `PAYMENT_SIMULATOR_ENABLED`: blijft leeg of `false`; vervallen betaal- en simulatoronderdelen worden niet opnieuw geactiveerd.
- `PAYMENT_SIMULATOR_WEBHOOK_SECRET`: historische sandboxvariabele; voor deze wijziging niet activeren of hergebruiken voor een echte provider.
- `OPERATIONS_JOB_SECRET`: minimaal 32 willekeurige tekens, alleen server-naar-server voor operationele routes.
- `OUTBOX_DELIVERY_ENABLED`: standaard `false`; pas `true` na afzenderverificatie, sjablooncontrole en planning van de worker.
- `PRODUCTION_DEPLOYMENT_APPROVED`: blijft `false` voor lokaal en Preview. Voor de door de eigenaar op 26 november toegestane productiepublicatie wordt deze in de productieconfiguratie expliciet `true`; de overige validatievoorwaarden blijven vereist.

Zet geheimen nooit in Git, browsercode of chat. Gebruik aparte waarden voor development, preview en productie.

De concrete, niet-productieve eerste Vercel-proef staat in `docs/VERCEL_PREVIEW.md`. De build controleert op Vercel automatisch dat verplichte waarden aanwezig zijn, HTTPS gebruiken, geen localhost bevatten, afzonderlijke geheimen gebruiken en de betaalsimulator niet activeren.

## Voor publicatie

1. Infrastructuuraccounts onder eigendom van Thijskooptuauto maken en afzonderlijk beveiligen. Eventuele MFA op hosting- of leveranciersaccounts staat los van de password-only applicatie-inlog voor dealers en beheer.
2. Privérepository koppelen; branch protection en review instellen.
3. Alle migraties eerst op acceptatie toepassen en database-tests uitvoeren.
4. Vercel-variabelen per Development, Preview en Production instellen. Voeg in Supabase Auth uitsluitend de eigen HTTPS-origin met `/auth/callback` toe aan de toegestane redirect-URL’s; de lokale callback blijft beperkt tot localhost/127.0.0.1.
5. Productiebeheerder gecontroleerd bootstrappen en de staff-/adminrol verifiëren. Dealer en beheer gebruiken sinds het eigenaarbesluit van 20 november 2026 alleen e-mail en wachtwoord; er is geen verplichte TOTP-stap.
6. Resend-domein met SPF/DKIM verifiëren; API-key alleen server-side opslaan.
7. Juridische teksten, privacyregister en bewaartermijnen laten beoordelen.
8. Onafhankelijke beveiligingscontrole en volledige besloten proef uitvoeren.
9. `agreement_terms_versions` bevat voor lokaal testen alleen een concept. Laat het contract juridisch beoordelen, voeg een expliciet goedgekeurde versie toe en controleer dat UI en database exact die versie gebruiken voordat een betaal- of productiestroom wordt toegestaan.

De fase-5-beschrijving betreft historische sandboxfunctionaliteit. Vervallen betaal- en simulatoronderdelen blijven buiten gebruik; een gewijzigde inlogvoorwaarde maakt ze niet opnieuw beschikbaar. De betaalprovider, uitbetalingsroute, kostenbetaler en het juridische bindingsmoment blijven afzonderlijke productiekeuzes.

Vóór een echte providersandbox:

1. Laat de provider schriftelijk bevestigen dat particuliere autoverkopers, garages, bedragen, holding/vrijgave, refunds en geschillen ondersteund worden.
2. Leg vergoeding, betaler, btw-presentatie, annulering en het bindingsmoment vast.
3. Voeg een afzonderlijke echte adapter toe; wijzig de lokale simulator niet in een productieadapter.
4. Gebruik officiële onboarding en gehoste checkout. Sla geen bankgegevens in deze applicatie op wanneer de provider dit kan afhandelen.
5. Stel een afzonderlijk provider-webhookgeheim in en verifieer volgens de actuele officiële providerdocumentatie.
6. Doorloop P01–P12 opnieuw tegen de officiële sandbox. Een lokale mock telt niet als bewijs.

## Migraties

- Migraties zijn voorwaarts, genummerd en worden nooit achteraf aangepast nadat ze gedeeld zijn.
- Iedere RLS- of functieaanpassing bevat een negatieve database-test.
- Maak vóór risicovolle productie-migraties een herstelpunt en leg de terugvalprocedure vast.

### Password-only toegang — 20 november 2026

De eigenaar heeft voor de volledige dealer- en beheeromgeving alleen e-mail en wachtwoord gekozen en het verhoogde risico door het ontbreken van een tweede factor geaccepteerd. De eerdere verplichte TOTP-/`aal2`-aannames zijn vervangen; rollen, garagegoedkeuring, account- en bedrijfsblokkades, actieve lidmaatschappen en eigenaarschap blijven vereist.

1. Voer de vereiste applicatie- en negatieve databasecontroles uit en leg de resultaten vast. De gerichte browserproef `e2e/password-only-access.spec.ts` draait uitsluitend na lokale opt-in met `E2E_PASSWORD_ONLY_ACCESS=true` en weigert niet-lokale bestemmingen.
2. Pas op de doelomgeving eerst de nieuwe voorwaartse migratie `202611200001_password_only_portal_access.sql` toe. Oude migraties worden niet aangepast. De nieuwe migratie laat een geldige sessie zonder TOTP toe en houdt vervallen betaalfuncties ontoegankelijk.
3. Publiceer daarna de bijbehorende applicatieversie. Controleer directe password-only toegang voor bevoegde dealers en staff, weigering voor verkeerde rollen, pending/geblokkeerde garages en vreemde dossiers, en de veilige interne redirect van `/auth/mfa`.
4. Controleer hosted Supabase Auth-instellingen afzonderlijk waar dat voor de doelomgeving nodig is. `supabase/config.toml` configureert de lokale runtime en wijzigt hosted MFA-instellingen niet automatisch. De migratie en applicatiewijziging verwijderen geen bestaande factorrecords; voer daarvoor geen Auth API-verwijderactie uit.

Lokale controle op 20 november 2026: `npm run lint`, `npm run typecheck`, `npm run test` (17 bestanden, 69 tests) en `npm run build` zijn geslaagd. De volledige SQL-suite slaagt geïsoleerd lokaal met 11 bestanden en 398 controles. De gerichte Playwright password-only toegangstest slaagt met 1 test voor admin, operator, goedgekeurde/pending/geblokkeerde dealer, anonieme toegang en veilige legacyredirects. De volledige historische koop-/betaalworkflow is hiermee niet opnieuw getest.

Status op 26 november: de nieuwste taalmenu-Preview is `READY` en via alle drie aliases bereikbaar met geldig HTTPS. Zeven publieke online proeven via `www`, taalmenucontroles op alle drie domeinen en de echte RDW-formulieropvraag slagen; het hoofdmenu blijft sticky. De password-only migratie is lokaal en op acceptatie geregistreerd. Ingelogde online E2E en mailbezorging blijven niet getest. De 398 databasecontroles zijn bewijs van 20 november en zijn niet opnieuw uitgevoerd; de nieuwe wijziging is alleen CSS en Docker was niet beschikbaar. Er is geen nieuwe Production-build of betaald abonnement gestart; commerciële productie blijft een afzonderlijke vervolgstap. Heractiveer geen vervallen betaalroute of simulator.

## Back-up en herstel

- Database- en Storage-herstel zijn twee afzonderlijke processen.
- Leg retentie, exportlocatie, encryptie en verantwoordelijke persoon vast.
- Herstel minimaal één volledige fictieve aanvraag met foto’s in een geïsoleerde omgeving.
- Noteer hersteltijd, gegevensverliesvenster en afwijkingen.
- Livegang is geblokkeerd totdat deze hersteltest aantoonbaar is geslaagd.
- De concrete proefstappen en het vast te leggen bewijs staan in `docs/RECOVERY.md`.

## Onderhoud private uploads

Niet-afgeronde concepten vervallen na dertig minuten. Vóór livegang moet een geplande servertaak objecten onder verlopen conceptpaden verwijderen en pas daarna de conceptregels opruimen. Test dit met fictieve foto’s; een databaseback-up bevat de Storage-objecten niet automatisch.

## Sluiten van biedrondes

De databasefunctie `close_due_bid_rounds` sluit verlopen rondes in herstelbare batches. Richt bij acceptatie/hosting een periodieke servertaak met een server-only service-rolecontext in en controleer mislukte runs. De taak is een hulpmiddel: `place_bid` controleert zelf onder lock de actuele databasetijd en weigert een bod na de deadline, ook wanneer de taak vertraagd is. Activeer geen extern schema zonder aparte toestemming en leg de gekozen frequentie vóór livegang vast.

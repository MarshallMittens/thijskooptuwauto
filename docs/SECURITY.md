# Beveiligingsmodel

## Afgeschermde dealeractiviteit — 16 december 2026

De tabel staat in private, heeft RLS en geen directe grants voor anon/authenticated/service_role. De publieke RPCs zijn expliciet alleen aan authenticated toegekend, met lege search_path en volledige bestaande database-rolcontrole. record_dealer_activity heeft geen parameters en accepteert uitsluitend de eigen actuele goedgekeurde bedrijfskoppeling. get_admin_dealer_activity controleert een niet-geblokkeerde staffsessie en geeft uitsluitend bedrijfs-ID, laatste tijd en online-indicatie terug. Dealers mogen de lees-RPC niet gebruiken. Browserweergave en polling staan alleen achter requireAdmin. SQL-tests weigeren anonieme/ongeautoriseerde inzage, schrijven voor pending/geblokkeerde/verwijderde accounts en directe tijdmanipulatie; tijdsverloop, meerdere leden en ingetrokken lidmaatschap zijn meegenomen.

## Afgebakende bedrijfsgebeurtenissen — 9 december 2026

De nieuwe Analytics-helper accepteert uitsluitend vaste gebeurtenisnamen, rubrieken, stapnamen/nummers en technische foutfasen. Kentekens, vrije formulierinvoer, bedrijfs-ID's, referenties, foto's, e-mailadressen en tokens worden niet als eventparameters verstuurd. De lokale aanvraag-/registratiesleutel wordt alleen gebruikt voor ontdubbeling in geheugen en sessionStorage. Nieuwe hits gebruiken een vaste formulier-URL zonder querystring en alleen de HTTP(S)-origin van de verwijzer. Deze beperking betreft de nieuwe hits; de bestaande automatische meting wordt hierdoor niet met terugwerkende kracht gewijzigd.

Alleen de twee productiehostnamen kunnen deze nieuwe gebeurtenissen verzenden. Analyticsfouten, ontbrekende tags en geblokkeerde browseropslag mogen een opgeslagen aanvraag of bedrijfsregistratie niet ongedaan maken of de vervolgnavigatie blokkeren. De bestaande Google-tag blijft de enige eigenaar van paginaweergaven en bestaande toestemmingsafhandeling. Er worden geen nieuwe meetbestemmingen of toestemmingen ingeschakeld.

De bedrijfsregistratie behoudt `requireUser`, schemavalidatie en de bestaande databasefunctie. Alleen een geslaagde registratie met teruggegeven bedrijfs-ID levert een willekeurige ontvangstbevestiging aan de client. Databaserechten, RLS, sessies en rollen wijzigen niet. De redirects zijn beperkt tot twee oude publieke paden.

## Google Tag Manager — 3 december 2026

Op expliciet verzoek van de eigenaar laden normale websitepagina's de externe Google Tag Manager-container `GTM-M92M58DD`. De applicatie initialiseert alleen de aangeleverde datalaag en stuurt zelf geen formulierinhoud, kentekens, contactgegevens of sessietokens als aangepaste analyticsvelden. Welke gegevens Google-tags automatisch meten en welke toestemming daarvoor is ingesteld, hangt af van de extern beheerde containerconfiguratie; die is niet met deze broncodewijziging gecontroleerd. De bestaande auth-bevestigingsrespons behoudt zijn beperkte CSP en krijgt geen trackers. Bestaande beveiligingsheaders, autorisatie en databaserechten wijzigen niet.

## Afgeschermde interne aanvraagmeldingen — 30 november 2026

De ontvangerconfiguratie heeft RLS zonder gebruikerspolicies en geen rechten voor anon/authenticated. Service_role krijgt alleen SELECT; configuratie vereist de database-eigenaar. De private triggerfunctie is niet rechtstreeks uitvoerbaar. De inhoudsloader controleert event, entiteit, aanvraag-ID, payload en de ontvangergebonden idempotentiesleutel. De aangewezen ontvanger moet vóór én na het lezen nog ingeschakeld zijn. HTML wordt ge-escapet, onderwerpregels blijven één regel en ruwe fouten worden niet meegestuurd. De beheerlink verleent geen rechten: bestaande sessie-/staffcontrole blijft gelden. SQL-tests weigeren lezen/configureren en rechtstreeks enqueueën door gewone gebruikers; dubbele finalisatie blijft eenmaal per ontvanger.

## Versiegebonden aanvraagakkoord — 30 november 2026

De browser stuurt alleen expliciet boolean akkoord en de getoonde versie. Zod weigert ontbrekende of verouderde versies vóór enige gegevensopslag. De server bouwt de voorwaardenmetadata zelf op uit de versie en exacte downloadtekst; meegegeven extra payloadvelden worden niet vertrouwd. De finalisatie-RPC behoudt service_role-controle, draft-tokencontrole, locks, validatie en idempotentie. Het bestaande auditlog krijgt atomisch versie, SHA256 en database-tijd. Privérechten/grants worden niet verruimd. Negatieve tests weigeren onjuiste rollen, versies en hashes; bestaande oude aanroepen blijven compatibel zonder een nieuw akkoord te suggereren. Het akkoord activeert geen betaling, marketing of bijzondere privacytoestemming.

## Eigen aanvraagfoto in klantmail — 30 november 2026

Alleen na controle van de actuele aanvraag en het verkopersadres wordt een eigen aanvraagfoto uit private Storage gedownload. Bestandsgrootte, opslagpad en beelddecodering zijn begrensd; JPEG-hercodering verwijdert metadata. Na verwerking worden ontvanger, aanvraagkoppeling en fotobeschikbaarheid opnieuw gecontroleerd. De mail bevat een CID-bijlage zonder opslagpad of signed URL. Dealergoedkeuringsregels blijven afzonderlijk gelden.

## Mailketen met begrensde achtergrondbezorging — 29 november 2026

De algemene worker vereist een aparte CRON_SECRET voor GET of de bestaande OPERATIONS_JOB_SECRET voor POST. Vergelijking is constant-time; fouten zijn generiek en antwoorden worden niet gecachet. Een expliciete OUTBOX_DELIVERY_STARTED_AT begrenst selectie, leaseherstel en claim tot nieuwe meldingen. Concurrente directe en geplande pogingen delen een vergelijk-en-wijzig-claim en provider-idempotentie; afronden of annuleren vereist dezelfde lease-eigenaar. Een ingetrokken ontvanger of oud testevent wordt onder die lease geannuleerd. Transiente fouten blijven maximaal acht pogingen herstelbaar. Provideracceptatie is geen bewijs van inboxbezorging; er is geen bounce-webhook toegevoegd.

Bedrijfs- en verkopersadressen worden vóór opbouw opnieuw gecontroleerd. Meldingen bevatten geen interne notities, geheime automatische biedlimieten, verkopercontact of gegevens van andere bieders. Het cronverzoek haalt zijn headergeheim uit Vault; de croncommandotekst bevat geen sleutel. Een synchrone HTTP-aanroep bewaart geen autorisatieheader in een leesbare net-wachtrij. Anonieme en ingelogde appgebruikers hebben geen toegang tot cron of Vault. Het schema extensions is niet via de Data API blootgesteld en er wordt geen publiek RPC-bruggetje toegevoegd.

Auth-bevestiging vereist een geldige tokenhash, ondersteund type, canonieke origin en een bekende interne bestemming. GET verifieert niets; het zet een tijdelijke HttpOnly SameSite=Strict-browsercookie en toont een HMAC-bevestiging gebonden aan tokenhash, type en bestemming. POST weigert afwijkende origins en cross-site context; een ontbrekende of null Origin (normaal bij no-referrer HTML-formulieren) wordt alleen geaccepteerd met een overeenkomende browsercookie en HMAC. De tokenverificatie blijft server-side en eenmalig. HTTPS gebruikt een Secure __Host-cookie. Bestaande wachtwoorden worden bij inloggen door Supabase beoordeeld; minimaal 12 tekens blijft verplicht voor nieuwe wachtwoorden. Dossierkoppeling gebeurt pas daarna via de bestaande geautoriseerde RPC. De pagina gebruikt no-store, no-referrer, noindex en een beperkte CSP. Registratie en herstel tonen providerstoringen zonder ruwe details of bevestiging van accountbestaan.

## Afgeschermde foto in de dealermail — 29 november 2026

De compactere fotoweergave (maximaal 320 pixels breed) gebruikt dezelfde afgeschermde aanvraagfoto; er wordt geen publieke voorbeeldfoto of tijdelijke fotolink als terugval toegevoegd.

De bestaande staffcontrole en transactionele goedkeur-RPC blijven leidend. Alleen een bevestigde nieuwe publicatie plant de interne server-only verzender. De service-role wordt begrensd tot de listing uit dat resultaat; er komt geen publiek verzendendpoint bij. De bestaande outbox en lease-afrondfunctie blijven de bron van verzendstatus en idempotentie.

Vóór een download controleert de inhoudsloader het meldingstype, de listing-ID, de bedrijf-ID uit de database-idempotentiesleutel, de actuele goedkeuring en hetzelfde bedrijfsadres. Publicatie, goedkeurregistratie, actieve biedronde en afwezigheid van archief/verkoop zijn verplicht. Alleen een approved, niet verwijderde foto van dezelfde aanvraag en revisie wordt gedownload. Na downloaden en beeldverwerking worden listing, aanvraag, bedrijf, geselecteerde foto en biedronde opnieuw gecontroleerd. Intrekking tijdens de verwerking blokkeert zo alsnog de bijlage. De JPEG wordt begrensd, opnieuw gecodeerd en zonder bronmetadata als CID opgenomen. Verkopercontact, interne notities, andere bieders, opslagpaden en signed URLs staan niet in de mail. Schema, RLS, grants en rollen veranderen niet.

## Dealergoedkeuring zonder relatiemarkering — 29 november 2026

De wachtlijst en statusfilters zijn uitsluitend weergavekeuzes. Goedkeuren en weigeren gebruiken de bestaande serveractie met admincontrole en databaseautorisatie; operators krijgen geen actieknoppen. Alleen een geslaagde statuswijziging verwijdert de aanmelding uit de wachtlijst. Platformaffiliatie, bestaande markeringen en de onafhankelijke klachtbeoordeling worden niet gewijzigd. Er zijn geen schema-, RLS- of rollenwijzigingen.

## Mobiele weergaven en UI-proeven — 28 november 2026

De mobiele menu's tonen dezelfde servermatig bepaalde portaalwissel en bestaande links. De dubbele desktop-/mobiele menupresentatie verleent geen rechten; alle sessie-, rol-, bedrijfsstatus- en RLS-controles blijven op de bestaande serverroutes en acties staan. Responsive tabellen veranderen alleen de weergave van reeds geautoriseerde velden; er worden geen extra identiteiten of verkopersgegevens opgehaald.

De wizard is tijdens de initiële clientovername tijdelijk via een disabled fieldset geblokkeerd om verloren invoer te voorkomen. Dit is uitsluitend een bruikbaarheidsmaatregel; payloadvalidatie, opslagrechten en idempotentie veranderen niet. Browserproeven gebruiken fictieve gegevens, onderscheppen RDW/analytics en blokkeren of vermijden applicatiemutaties. De tijdelijke publieke portaalfixture wordt niet gepubliceerd. Er zijn geen RLS-, rollen-, grants- of databasewijzigingen.

## Startbestemming na beheerlogin — 28 november 2026

De standaarddoorverwijzing voor staff en de algemene terugkeerpaden /beheer en /dealer openen Autoaanvragen. De inlogactie bepaalt dit na geslaagde Supabase-authenticatie op basis van getAccessContext op de server. De bestaande getSafeInternalPath-controle blijft vóór de bestemmingskeuze toegepast; onveilige externe doelen vallen terug op de eigen portaalstart. Er wijzigen geen sessie-, rol-, RLS- of databasecontroles. Negatieve tests controleren onveilige redirectdoelen en dat geweigerde credentials geen rolcontext of redirect opleveren.

## Aanvraagrubrieken op basis van afgeschermde leesgegevens — 28 november 2026

loadAdminApplicationWorkflow vereist requireAdmin vóór een client of query wordt aangemaakt. Alleen de IDs uit het afgeschermde aanvragenoverzicht worden gebruikt voor bulkreads van listings, bid_rounds en deal_cases. De bestaande sessie, SELECT-grants en RLS blijven verantwoordelijk voor toegang; service_role wordt niet gebruikt. De pagina ontvangt uitsluitend de benodigde status-/tijdmetadata en een bodaanwezigheidsvlag. Er worden geen biederidentiteiten of nieuwe verkopersvelden opgevraagd.

Mislukte of ongeldige leesresultaten worden niet omgezet in verzonnen categorieën. Nieuwe negatieve unitcontroles bewijzen dat onbevoegde aanroepers geen query uitvoeren en lees-/schemafouten geen deels ingedeeld overzicht leveren. De indeling schrijft geen statussen en wijzigt geen RLS, rollen, grants of security-definerfuncties. Bestaande negatieve databasecontroles zijn in PGlite uitgevoerd en live schemastructuur/toegangsinstellingen zijn alleen-lezen gecontroleerd.

## Responsieve dealerweergaven — 28 november 2026

De gewijzigde dealercomponenten gebruiken dezelfde bestaande, op de server gevalideerde RPC-uitkomsten. requireDealer, de beperkte listing-ID-opvraag voor admins en getAdminBidderNames blijven ongewijzigd. Alleen een servermatig bepaalde admin krijgt de bestaande archief-ID-map en biedernamen; de normale biedhistorie houdt Jouw bedrijf/Andere garage als labels. Formuliernamen, validatie, idempotentiesleutels en serveracties voor bieden/afspraken blijven behouden. Er zijn geen RLS-, grants-, rollen- of security-definerwijzigingen. De breedteproeven gebruiken uitsluitend fictieve gegevens en verzenden geen muterende applicatie-POSTs; de tijdelijke publieke proefroute wordt niet gepubliceerd.

## Gezamenlijke fotogoedkeuring — 28 november 2026

De individuele reviewPhoto-serveractie is verwijderd samen met de losse fotoformulieren. Akkoord en aanbieden blijft uitsluitend de bestaande met requireAdmin beveiligde approval-action aanroepen. De bestaande transactionele databasefunctie behoudt haar sessie-/staff-controles, vereiste basisgegevens, minimaal één bruikbare foto en audit. Kruisjes gebruiken de bestaande afgeschermde verwijderactie en beschermen de laatste gepubliceerde foto. Er zijn geen RLS-, grant- of security-definerwijzigingen. Bestaande negatieve en positieve databasecontroles zijn lokaal in PGlite uitgevoerd; de echte Supabase Auth/Storage-diensten en volledige Docker-E2E-route zijn in deze ronde niet gestart.

## Verkoopmarkering in beheer — 28 november 2026

markApplicationSoldAction voert requireAdminRole uit vóór invoercontrole en databasecontact. De server vereist een UUID en confirmed=true. De RPC controleert opnieuw een geauthenticeerde sessie en private.is_staff met uitsluitend de adminrol, inclusief accountblokkade. RLS en bestaande grants voor voertuig- en verkopersgegevens blijven intact. Datum en actor komen uit de database; herhaalde bevestiging wijzigt de oorspronkelijke registratie niet.

De transactie vergrendelt aanvraag, biedrondes, reserveringen en bestaande vervolgdossiers. Zij blokkeert archief/concept, lopende afhandeling, ontbrekend tweezijdig koopakkoord en geschillen; intrekken, stopzetten, audit en eventuele afronding gebeuren samen. Triggers blokkeren het wissen van de verkoopstatus, heropenen, publicatie, nieuwe biedrondes en nieuwe afspraak-/koopdossiers. Pending/failed aanbodmeldingen worden geannuleerd; geen nieuwe berichtverzending wordt geactiveerd. De 54 nieuwe negatieve/positieve pgTAP-controles en de bestaande 508 controles slagen lokaal in PGlite met gereconstrueerde Supabase-rollen en Auth/Storage-basisschema's. De Dockerstack is niet beschikbaar; er zijn geen productiedossiers gebruikt of gewijzigd voor tests.

## Optionele archiveringsnotitie — 28 november 2026

archiveApplicationAction roept requireAdminRole nog steeds aan vóór invoerverwerking en vóór iedere databaseaanroep. De actie valideert de aanvraag-UUID en een optionele tekst van maximaal 500 tekens. Alleen de server maakt de neutrale auditnotitie bij leegte of voorziet een korte echte notitie van het label Toelichting. De bestaande admin_archive_application-RPC, transactielocks, RLS, grants, audit en beschermingen voor afspraken/koopafhandeling/geschillen zijn niet aangepast. De interface kan dus zonder getypte toelichting bevestigen, terwijl de audit expliciet vastlegt dat geen toelichting is gegeven.

Nieuwe negatieve serveractietests weigeren onbevoegde aanroepers en ongeldige invoer zonder RPC, en behouden afwijzing bij actieve afhandeling. Browserproeven onderscheppen de verzendaanvraag en archiveren geen werkelijke dossiers. Een alleen-lezen databasecontrole bevestigt de bestaande randvoorwaarden; de lokale SQL-/DB-E2E-suite is wegens de ontbrekende Docker-engine niet opnieuw uitgevoerd.

## Alleen de kentekenlayout aanpassen — 28 november 2026

De wijziging aan LicensePlate verandert uitsluitend weergaveklassen. Registratienormalisatie, maximumlengte, gegevensqueries, sessies, rollen en toegang tot voertuig- of verkopersgegevens blijven ongewijzigd. De layoutcontrole gebruikt alleen fictieve kentekens en een tijdelijke lokale route; deze route is vóór build/publicatie verwijderd.

## Datumveld verwijderen zonder autorisatiewijziging — 28 november 2026

De verwijderde gewenste verkoopdatum is uitsluitend een UI- en dataminimalisatieaanpassing. Sessies, rollen, RLS, servervalidatie en biedtermijnen veranderen niet. De bestaande serveractie voor aanvullingen behoudt haar validatie en bevoegde RPC; een historisch bestaande datum wordt ongewijzigd meegestuurd. Nieuwe openbare aanvragen laten het optionele veld weg en gebruiken de bestaande lege serverdefault. Er is geen gegevensverwijdering of nieuwe databasefunctie nodig.

## Statische schade-illustratie — 28 november 2026

Het nieuwe schadepictogram is een gegenereerde instructietekening in de openbare assets. Alleen bestaande openbare illustraties dienden als stijlreferentie; er zijn geen klantfoto's of voertuiggegevens naar de beeldgenerator verstuurd. Werkelijke autofoto's worden niet met AI aangepast. Deze assetwijziging verandert geen uploadvalidatie, camera-/microfoonpolicy, opslagmachtiging, autorisatie of database.

## Lokale verwerking van Apple-camerafoto's — 28 november 2026

Camera- en galerijbestanden worden bij selectie lokaal ingelezen en als JPEG gehercodeerd vóór voorbeeld en upload. Originelen boven 40 MB worden vóór lezen geweigerd; een uitgaand bestand blijft maximaal 10 MB en maximaal 2400 pixels per zijde. Leeg of onbekend MIME mag alleen met een bekende foto-extensie worden afgeleid; expliciet ongeschikte MIME blijft geweigerd en geslaagde beelddecodering is vereist. Extensie en browserbewerking zijn geen serververtrouwen: de bestaande servercontrole op inhoud, hercodering, private Storage en uploadmachtiging blijft leidend. De lokale canvas-hercodering draagt originele EXIF/GPS-metadata niet over.

Er wordt bij selectie of voorbeeld niets naar een nieuwe dienst verstuurd. De input blijft intact tot verwerking klaar is; tijdelijke object-URL's, laadhandlers, timers en canvassen worden vrijgegeven. Nieuwe selectie/navigatie is tijdens verwerking geblokkeerd; falen bewaart de eerder gekozen foto. Native opname blijft door een expliciete tik geïnitieerd; er is geen getUserMedia, microfoonaanvraag of wijziging aan camera-/microfoonpolicy. Tests gebruiken uitsluitend fictieve foto's. WebKit met apparaat-emulatie vervangt geen fysieke iOS-camera-test.

## Openbare foto-illustraties — 28 november 2026

De vijf door de gebruiker aangeleverde instructie-illustraties zijn openbare statische assets. Ze zijn gescheiden van de werkelijke autofoto's in private Storage. Deze wijziging verandert geen uploadmachtiging, validatie, Storage-beleid, databasefunctie of toegangscontrole. Alleen het verborgen bestandsveld in de fotostap gebruikt voortaan een native input om de ongewenste volledige schermbreedte van de generieke inputstijl te voorkomen; selectie en verwerking blijven gelijk.


## Toegestane Vercel Production-inrichting — 28 november 2026

De eigenaar heeft expliciet toegestaan de bestaande website via Vercel Production automatisch vanuit GitHub te publiceren, met dezelfde Supabase-database. Negen bestaande configuratievariabelen zijn aanvullend beschikbaar gemaakt in Production zonder hun geheime waarden uit te lezen of te veranderen. Preview behoudt zijn bestaande context; de technische Production-vrijgave is apart ingesteld. De bestaande validatie van HTTPS-origins, benodigde en onderling verschillende geheimen, verboden betaalsimulator en mailconfiguratie blijft ongewijzigd. De applicatie- en databaserollen blijven eveneens ongewijzigd. Er is hiermee geen aparte productiedatabase, mailgoedkeuring of commerciële beleidsgoedkeuring gecreëerd. `vercel.json` houdt de functies ook bij automatische Git-builds in `fra1`. Deze wijziging vereist geen nieuwe SQL-migratie; de 508 eerder geslaagde databasecontroles worden niet als opnieuw uitgevoerde tests gepresenteerd.

## Beheeracceptatie en fotoverwijdering — 27 november 2026

De nieuwe goedkeur- en fotoverwijder-RPC's vereisen een geldige sessie en actief staff-lidmaatschap, net als de bestaande beheerhandelingen. De server herhaalt de rolcontrole. Beide locken eerst de aanvraag; fotoacties verifiëren de koppeling met precies die aanvraag. Herhaald goedkeuren van een aangeboden aanvraag maakt geen extra listing, ronde of meldingen. Status, fotogoedkeuring en publicatie zijn één transactie: een geforceerde lokale publicatiefout laat aantoonbaar geen gedeeltelijke goedkeuring achter. Archief, afgesloten/ingetrokken aanvragen en onvolledige gegevens worden geweigerd.

Een nieuwe staff-goedkeurmarkering kan publicatie toestaan zonder `seller_application_access`. Ze is uitsluitend door de bevoegde RPC te schrijven; browserrollen krijgen geen updategrant. Ze verifieert geen e-mailadres, koppelt geen account en verruimt geen verkoper-RLS. Het oorspronkelijke verificatiepad blijft voor bestaande gecontroleerde gevallen geldig. De wijziging volgt de expliciete keuze van de gebruiker dat particuliere aanmeldingen geen extra e-mailbevestiging vereisen.

Verwijderde foto's krijgen tijd/actor, status rejected en een auditregel. Een constraint verhindert hergoedkeuren van een verwijderde foto. Beheer-/verkoperqueries en fototellers filteren de verwijdermarkering; dealer- en Storage-autorisatie blijven de vereiste approved-status controleren. Nieuwe dealerlinks naar verwijderde foto's worden geweigerd. Reeds verstrekte privélinks kunnen nog hun oorspronkelijke resterende geldigheid van maximaal vijf minuten hebben. Bestanden en afgeschermde historische rijen worden in deze handeling niet fysiek gewist. Verwijderen van de laatste goedgekeurde foto van een aangeboden auto wordt geweigerd, behalve na archivering. De 47 nieuwe SQL-controles bevatten negatieve dealer/anon/geblokkeerde-accounttests en controles op vreemde aanvraag-ID's, Storage-toegang, idempotentie en rollback.

## Gecombineerde herstart — 27 november 2026

`admin_reopen_auction_24h` verifieert geldige sessie en actief staff-lidmaatschap. De bestaande herstartautorisatie blijft behouden. De functie lockt aanvraag en huidige ronde, weigert archief en een nog niet verstreken deadline, en gebruikt vervolgens de bestaande afsluit- en herstartfuncties binnen dezelfde transactie. Hun controles op afspraak, koopdossier, geschil en winnaarreservering blijven leidend. Bij een fout blijven de oude uitslag, reserveringen, audit- en outboxgegevens ongewijzigd door rollback. Dezelfde idempotentiesleutel wordt bij retry hergebruikt. De overzichtsvlag is uitsluitend presentatie; RPC-controles blijven verplicht. Anonieme, dealer-, geblokkeerde en ongeldige JWT-toegang worden negatief getest.

## Archiveren — 27 november 2026

`admin_archive_application` vereist een geldige sessie, actief staff-lidmaatschap én rol admin; de serveractie controleert dezelfde rol. Dealer, operator, geblokkeerde admin en anonieme toegang worden database-side geweigerd. Reden, actor en tijd worden geaudit. Locks op aanvraag, rondes en winnaarreserveringen begrenzen gelijktijdige bied-/afspraakacties. Lopende afhandeling en geschillen blokkeren archiveren. Triggers weigeren herpublicatie, nieuwe actieve rondes en nieuwe verkoopdossiers voor gearchiveerde aanvragen.

Actieve/geplande rondes worden geannuleerd; historische biedingen, gesloten uitslagen, foto's en afgeronde dossiers blijven bestaan. De dealer-aanbodfunctie filtert gearchiveerde aanvragen zonder historische dossierautorisatie te verruimen. Nog niet verzonden aanbodmeldingen krijgen status `cancelled`; reeds verzonden of verwerkte berichten worden niet teruggedraaid. De bestaande worker claimt deze geannuleerde berichten niet. Privéthumbnails worden alleen met de eigen staff-sessie en vijf minuten geldige Storage-links opgehaald. De volledige lokale SQL-suite bevat 31 nieuwe positieve en negatieve archiveringscontroles (429 totaal); de lokale browserproef controleert ook dat een gewone dealer geen archiveerknoppen ziet.

## Grenzen

- Browserinvoer is altijd onbetrouwbaar.
- Server Actions en Route Handlers zijn openbare endpoints en voeren zelf authenticatie en autorisatie uit.
- PostgreSQL-grants en RLS vormen de laatste toegangsgrens.
- De `service_role`-sleutel komt niet in browserbundels, Git, logs of documentatie.

## Inlogbesluit — 20 november 2026

De eigenaar heeft expliciet besloten dat dealers en beheerders voor de volledige portalen alleen met e-mail en wachtwoord inloggen. De eerdere verplichte authenticator-/TOTP-stap en `aal2`-voorwaarde zijn daarmee vervangen. Applicatie en SQL ondersteunen een geldige sessie zonder TOTP; rolcontrole, handmatige garagegoedkeuring, account- en bedrijfsblokkades, actieve lidmaatschappen en eigenaarschap van ieder dossier blijven vereist.

Het verhoogde risico van een ontbrekende tweede factor is door de eigenaar geaccepteerd: wie geldige inloggegevens bemachtigt, kan zonder extra authenticatorcontrole inloggen. Het wijzigen van de inlogkeuze geeft geen aanvullende rollen of objectrechten.

De lokale MFA-instellingen in `supabase/config.toml` wijzigen geen hosted Supabase Auth-instellingen. Bestaande factorrecords worden niet verwijderd. De compatibiliteitsroute `/auth/mfa` vereist nog steeds een ingelogde gebruiker en verwijst uitsluitend naar het rolgebonden interne portaal; een meegegeven externe bestemming wordt niet gebruikt.

## Rechten

De betaal-, vrijgave-, refund- en testdocumentregels hieronder beschrijven historische sandboxonderdelen die buiten gebruik blijven. Het inlogbesluit activeert geen vervallen betaalfunctie of simulator.

| Gegeven/actie | Anoniem | Geverifieerde verkoper | Pending/geblokkeerd | Goedgekeurde dealer | Staff (rolgebonden) |
|---|---:|---:|---:|---:|---:|
| Eigen aanvraagdossier | Nee | Alleen eigen dossier | Nee | Nee | Ja |
| Eigen gevraagde aanvulling | Nee | Alleen bij `needs_information` | Nee | Nee | Ja |
| Bedrijfsregistratie | Nee | Nee | Eenmalig via RPC | Nee | Ja |
| Eigen bedrijf lezen | Nee | Nee | Ja | Ja | Ja |
| Gepubliceerd aanbod | Nee | Nee | Nee | Ja | Ja |
| Verkopersgegevens | Nee | Alleen eigen dossierweergave | Nee | Nee | Ja |
| Interne notities/audit | Nee | Nee | Nee | Nee | Ja |
| Contactmomenten/afhandeling | Nee | Nee | Nee | Nee | Ja |
| Materiële voertuigwijziging | Nee | Nee | Nee | Nee | Ja, gecontroleerde RPC |
| Bedrijfsstatus wijzigen | Nee | Nee | Nee | Nee | Alleen admin |
| Biedbedragen lezen | Nee | Nee | Nee | Alle bedragen/tijdstippen, geen concurrerende identiteit | Alle biedingen met bedrijfsidentiteit |
| Bieden | Nee | Nee | Nee | Via gecontroleerde bied-RPC | Alleen expliciet gemarkeerde platformadmins, ieder namens het eigen gekoppelde goedgekeurde bedrijf |
| Winnaarreservering | Nee | Nee | Nee | Niet rechtstreeks leesbaar | Alleen staff |
| Afspraakvoorstel | Nee | Eigen reactie | Nee | Alleen gereserveerde winnaar | Alleen staff |
| Verkoperscontact na veiling | Nee | Eigen gegevens | Nee | Alleen winnaar na bevestigde afspraak | Ja |
| Inspectie/inspectiefoto’s | Nee | Eigen dossier via tijdelijke URL | Nee | Alleen winnaar via gecontroleerde RPC/URL | Ja |
| Prijsaanpassing | Nee | Alleen actief accepteren/afwijzen | Nee | Alleen apart voorstellen, nooit bod wijzigen | Ja |
| Koopconcept | Nee | Eigen exacte concept bevestigen | Nee | Alleen winnaar bevestigt exact concept | Ja |
| Testbetaalstatus | Nee | Alleen eigen dossier via RPC | Nee | Alleen eigen gewonnen dossier via RPC | Ja |
| Provider-event verwerken | Nee | Nee | Nee | Nee | Alleen server/service-webhook, niet staffbrowser |
| Overdracht bevestigen | Nee | Alleen eigen dossier | Nee | Alleen winnende dealer | Verifieert apart |
| Vrijgave/refund | Nee | Nee | Nee | Nee | Historische sandbox; blijft buiten gebruik |
| Klacht openen/lezen | Nee | Alleen eigen aanvraag | Nee | Alleen betrokken koper | Alleen staff |
| Klachtbewijs | Nee | Alleen eigen klacht, tijdelijke URL | Nee | Alleen betrokken klacht, tijdelijke URL | Ja |
| Klacht afronden | Nee | Nee | Nee | Nee | Alleen staff; platformkoper vereist tweede medewerker |
| Testfactuur-/incidentgegevens | Nee | Nee | Nee | Nee | Alleen staff; testfacturen blijven buiten gebruik |
| Outbox claimen/bezorgen | Nee | Nee | Nee | Nee | Alleen server/service-worker |

## Belangrijkste risico’s en controles

- **Rolverhoging:** geen directe writes op rollen of bedrijfsstatus; security-definerfuncties controleren sessie, actor, rol en objectrechten.
- **Rolvermenging:** nieuwe actieve dealer- en staff-lidmaatschappen op dezelfde identiteit worden door triggers geweigerd. Uitsluitend expliciet aangewezen admins kunnen server-side `can_use_dealer_portal` krijgen en namens hun eigen goedgekeurde bedrijf handelen. Operators, gewone admins zonder vlag en alle verkopersidentiteiten blijven geweigerd; negatieve database-tests bewaken dit.
- **Dubbele bevoegdheid platformadmins:** de database ziet iedere aangewezen identiteit altijd als admin, ook wanneer de dealerinterface wordt gebruikt. Dit is daarom geen functiescheiding binnen hetzelfde account. Aangewezen accounts blijven onderling bedrijfsgescheiden en handelen alleen namens hun eigen bedrijf; hun handelingen moeten via auditlog en de bestaande markering `is_platform_affiliated` herkenbaar blijven.
- **Verkopersidentiteit:** verkoper, dealer en staff kunnen niet op dezelfde nieuwe identiteit worden gecombineerd. De magic-linkcallback koppelt alleen wanneer het door Supabase bevestigde e-mailadres exact overeenkomt met de verkoperscontactregel.
- **Dossierreferentie:** de 24 hextekens zijn onvoorspelbaar maar vormen niet zelfstandig de beveiliging; e-mailbezit, een geldige Supabase-sessie en de server-side dossierkoppeling zijn eveneens vereist.
- **Publicatie zonder verificatie:** een trigger op `listings` weigert status `published` zolang geen geverifieerde verkoper aan de aanvraag is gekoppeld.
- **IDOR:** UUID’s zijn geen beveiliging; RLS beperkt ieder object op rol en bedrijf.
- **Sessie-inbraak:** de eerdere verplichte TOTP-/`aal2`-controle is vervangen door het eigenaarbesluit van 20 november 2026. Dealers en beheer gebruiken e-mail en wachtwoord; het ontbreken van een tweede factor is als verhoogd risico geaccepteerd. DAL, RLS en RPC's blijven sessie, rollen, blokkades en objecttoegang controleren.
- **Gegevenslek tussen dealers:** de gecontroleerde aanbodfunctie geeft alleen bedrag, tijdstip en een markering voor het eigen bedrijf terug. Bedrijfs-ID en naam van concurrerende bieders blijven uitsluitend voor staff zichtbaar; verkopersgegevens hebben staff-onlybeleid.
- **Ingetrokken toegang:** alleen actieve bedrijfslidmaatschappen geven inzage; negatieve RLS-tests dekken verwijderde leden en ongepubliceerde voertuigen af.
- **Rechtstreekse RPC-aanroepen:** kritieke invoerregels staan ook in PostgreSQL-functies en tabelconstraints; browser- of servervalidatie is niet de laatste grens.
- **Open redirects:** authenticatieroutes accepteren alleen geparseerde paden die binnen dezelfde origin blijven; backslashes en gecodeerde netwerkpaden worden geweigerd.
- **Publieke foto-upload:** de browser codeert geselecteerde JPEG/PNG/WebP-bestanden eerst als JPEG en uploadt via kort geldige machtigingen uitsluitend naar `temporary/`. Bij afronding controleert en hercodeert de server ieder bestand en schrijft een hashgebonden versie naar `applications/`. De browsermachtiging kan dat definitieve object niet overschrijven.
- **Foto-inzage:** Storage blijft privé. Bevoegd beheer en de geverifieerde eigenaar krijgen server-side pas na objectautorisatie een signed URL van vijf minuten; dealers krijgen uitsluitend gecontroleerde gepubliceerde foto’s via een afzonderlijke machtiging.
- **Misbruikbeperking:** een honeypot, afzonderlijke uurlimieten voor RDW-opvragen, formulierstarts en nieuwe uploadconcepten, maximaal twaalf foto’s en korte conceptverval beperken geautomatiseerd misbruik. De identifier is een HMAC van het door Vercel vastgestelde adres; de wijzigbare User-Agent telt niet mee en ruwe adressen worden niet opgeslagen.
- **Dubbele verzoeken:** expliciete idempotentiesleutels voor aanvraag, bod en e-mail.
- **Racecondities:** biedcontrole en insert staan in één PostgreSQL-transactie. Een lock op de biedronde serialiseert gelijktijdige biedingen; start en deadline worden na het verkrijgen van die lock met `clock_timestamp()` gecontroleerd. Een afzonderlijke test met twee verbindingen bewijst dat twee gelijke gelijktijdige biedingen niet beide slagen.
- **Append-only biedingen:** browserrollen hebben geen insert/update/delete-grants; alleen de biedfunctie kan invoegen en een trigger weigert updates en deletes, ook bij bevoorrechte rechtstreekse wijzigingen.
- **Materiële wijzigingen:** de database vergrendelt de aanvraag en controleert de verwachte revisie. Een actieve publicatie wordt ingetrokken en de ronde geannuleerd; een stale browser kan geen nieuwere versie overschrijven.
- **Afhandeling:** alleen de database-reservering van het hoogste bod opent de vervolgroute. Contactvrijgave, afspraakreactie, inspectie, prijsvoorstel en koopbevestiging worden telkens opnieuw aan verkoper of winnend bedrijf gekoppeld.
- **Stille prijsverlaging:** inspectiebevindingen en een prijsaanpassingsvoorstel zijn aparte append-only bedrijfsfeiten. Het bod blijft onveranderd en zonder actieve verkopersacceptatie ontstaat geen aangepast koopconcept.
- **Eenzijdig akkoord:** het koopconcept bevat het exacte bedrag en de voorwaardenversie. Alleen afzonderlijke dealer- én verkopersbevestiging zetten het dossier op `agreed`; de oude beheerfunctie kan dit niet omzeilen.
- **Inspectiefoto’s:** de server inspecteert en hercodeert uploads, schrijft alleen hashgebonden JPEG-objecten in private Storage en registreert metadata pas wanneer het object werkelijk bestaat. Een lock bewaakt ook bij gelijktijdige uploads de limiet van acht.
- **Onbeoordeelde voorwaarden:** de ingebouwde voorwaardenversie heeft status `test`. De UI toont dit expliciet en productiebetalingen/livegang blijven geblokkeerd tot contractreview.
- **Testprovider in productie:** historische simulatoronderdelen blijven buiten gebruik en worden door deze wijziging niet opnieuw beschikbaar gemaakt. De eerdere sandboxbeschrijvingen en `simulated/test`-records vormen geen operationele betaalvoorziening.
- **Valse succesretour:** `/betalingen/terug` muteert niets. Alleen de webhookroute verwerkt providerstatus.
- **Webhookvervalsing/herhaling:** HMAC omvat tijdstip en exacte raw body, gebruikt constante-tijdvergelijking en accepteert maximaal vijf minuten klokafwijking. Provider-event-ID’s zijn uniek en dezelfde gebeurtenis is idempotent.
- **Gemanipuleerd bedrag of ontvanger:** de database leest bedrag, EUR-valuta en ontvanger uit het bevroren betaalorder en vergelijkt elk event; browserwaarden zijn nooit leidend.
- **Voortijdige vrijgave (historische sandbox):** het oorspronkelijke ontwerp vereiste `received_held`, bevestiging van beide partijen, een aparte staffcontrole van de vrijwaring en vervolgens een afzonderlijk providerevent. Deze betaalroute blijft buiten gebruik; de oude MFA-aanname is vervangen door het inlogbesluit.
- **Geschil na uitbetaling:** de geschilstatus wist `paid_out_at` niet. Een refund vraagt een aparte staffactie, reden, bedragcontrole, idempotentiesleutel en providerbevestiging.
- **Reconciliatie:** lokale en gesimuleerde provideradministratie worden alleen vergeleken. Afwijkingen worden geregistreerd en niet automatisch weggepoetst.
- **Klacht-IDOR:** verkopers worden via `seller_application_access` aan de aanvraag gekoppeld; dealers via het winnende bedrijf. RLS en RPC’s herhalen deze objectcontrole.
- **Klachtbewijs:** de sessie moet vóór een upload toegang tot een actieve klacht aantonen. Uploads worden inhoudelijk gecontroleerd, gehercodeerd en onder een hashgebonden privépad opgeslagen. Registratie vereist service-role én een echte actor met toegang tot precies die klacht; een rijlock weigert registratie na sluiting. Een technische opslagfout kan kort een privé-weesobject laten bestaan; de server probeert dit direct te verwijderen en de opruimtaak blijft vóór livegang verplicht.
- **Klachtstatus:** gesloten klachten accepteren geen nieuwe berichten of bewijs en kunnen niet stilzwijgend heropenen. Een onafhankelijke beoordeling wordt hoogstens eenmaal op een actief dossier vastgelegd. De winnaar kan al vóór betaling een probleem melden; de database controleert de eigen reservering.
- **Belangenconflict:** een platformverbonden koper zet `requires_independent_review`. De beoordelaar en de medewerker die afrondt moeten twee verschillende staff-identiteiten zijn.
- **Factuurverwarring:** testdocumenten hebben verplicht prefix `TEST-`, status `draft_blocked`, nulbedrag en onbepaalde fiscale behandeling. Zij kunnen niet als betaal- of koopbewijs gelden.
- **Dubbele e-mail/retry:** outboxregels hebben een unieke idempotentiesleutel. Workers gebruiken een lease en `SKIP LOCKED`; verlopen leases worden herstelbaar en providerrequests hergebruiken dezelfde sleutel.
- **Misleidende verkopersmail:** de aanvraagreferentie en het e-mailadres worden server-side gecontroleerd voordat Auth mailt. Providerweigering en rate limiting worden zonder ruwe SMTP-details aan de gebruiker gemeld; zonder eigen SMTP mag acceptatie niet suggereren dat willekeurige externe adressen mail ontvangen.
- **Al ingelogde verkoper:** een nieuwe aanvraag wordt niet automatisch aan een bestaande willekeurige sessie gekoppeld. De verkoper bevestigt de koppeling expliciet; PostgreSQL vergelijkt daarna opnieuw het geverifieerde Auth-e-mailadres en weigert staff- en dealeridentiteiten.
- **Notificatielekkage:** aanbodmeldingen gaan uitsluitend naar het zakelijke adres van goedgekeurde bedrijven en bevatten alleen een beveiligde dealerlink. Een overbodenmelding gaat alleen naar het bedrijf achter het vorige hoogste bod en bevat geen identiteit van de nieuwe bieder.
- **Interne jobroute:** een constante-tijdvergelijking controleert een apart geheim. De worker blijft uit zolang de expliciete delivery-schakelaar of Resend-configuratie ontbreekt.
- **Onveilige Preview-configuratie:** een Vercel-build stopt bij ontbrekende of voorbeeldwaarden, niet-HTTPS-origins, localhost, te korte of hergebruikte private geheimen, een publieke/service-role-sleutelmix of een actieve betaalsimulator. Productie vereist daarnaast een afzonderlijke expliciete vrijgaveschakelaar.
- **Statusroute als informatielek:** de openbare statusroute bevat alleen `status: ok`, wordt niet gecachet en krijgt `noindex`. De optionele databasecontrole vereist het operationele servergeheim en retourneert alleen bereikbaarheid, nooit data, sleutelwaarden of interne foutdetails.
- **Geheim in Git:** de lokale en CI-repositorycontrole weigert bijgehouden `.env`-/sleutelbestanden en herkenbare sleutelpatronen. Deze controle vult platformsecret-scanning en menselijke review aan, maar vervangt die niet.
- **Herstelproef:** het script weigert externe hosts, gebruikt willekeurig benoemde tijdelijke databases/buckets, vergelijkt SHA-256 en ruimt in `finally` op. Een bewijsrecord bevat geen dump, sleutel of objectinhoud.
- **Onbesliste commerciële regels:** de eerste veilingpolicy heeft status `test`; kosten blijven leeg. De database weigert status `approved` zolang kosten, betaler, voorwaardenversie, goedkeuringsactor en goedkeuringstijd ontbreken.
- **Vertraagde sluittaak:** een te laat bod wordt onafhankelijk van de taak geweigerd. De idempotente batchfunctie kan een verlopen ronde later sluiten en maakt door een unieke databaseconstraint maximaal één winnaarreservering.
- **Onveilige veilingherstart:** alleen bevoegde staff kan een afgesloten ronde herstarten, met verplichte reden en idempotentiesleutel. Een databaselock en unieke index voorkomen twee gelijktijdige actieve rondes; bestaande biedingen worden nooit aangepast. Zodra afspraak, verkoopdossier of geschil bestaat, weigert de database de herstart.
- **Logging:** technische logs bevatten geen wachtwoorden, tokens, volledige formulierinhoud of onnodige persoonsgegevens. Zakelijke contactnotities en wijzigingsredenen zijn afgeschermde dossiergegevens, geen technische logs.
- **Biedernamen in het dealerportaal:** uitsluitend een staff-account met rol `admin` krijgt op de voertuigpagina de bedrijfsnaam per bod. De server vraagt deze namen met de eigen Supabase-sessie op onder de bestaande RLS-policies; er wordt geen service-role gebruikt. Gewone dealers krijgen geen namenmap of extra identiteitsvelden in hun antwoord. Handelsnaam heeft voorrang, met juridische bedrijfsnaam als terugval. Geheime automatische maximumbiedingen blijven buiten deze weergave.

## Herstel beheeraccount

Wachtwoordherstel gebruikt de beveiligde e-mailroute; een wachtwoordwijziging trekt bestaande sessies globaal in. Herstel van beheerbevoegdheid vereist schriftelijke, handmatige identiteit- en eigendomscontrole door minimaal één andere bevoegde beheerder of via een gecontroleerde noodprocedure. Deze procedure moet vóór livegang worden vastgesteld en getest. De eerdere verplichting om een MFA-herstelprocedure voor de applicatie vast te stellen is vervangen door het inlogbesluit; bestaande Auth-factorrecords worden hierbij niet verwijderd.

## Resterend vóór livegang

- Verlopen, niet-afgeronde uploadobjecten moeten periodiek uit Storage worden verwijderd; de onderhoudstaak wordt bij de hostinginrichting geactiveerd en getest.
- Rate limits moeten tijdens de besloten proef met realistische belasting worden geëvalueerd.
- Juridische bewaartermijnen bepalen de uiteindelijke automatische verwijderregels.

Wachtwoordwijziging en het opvragen van een extra verificatiecode vereisen de bestaande geverifieerde sessie. De nonce wordt alleen aan Supabase Auth doorgegeven; de clientstatus bepaalt geen autorisatie en de provider blijft de verificatie uitvoeren. Foutdiagnostiek bevat uitsluitend een willekeurige referentie, HTTP-status en toegestane foutcode; geen onbewerkte fouttekst, wachtwoord, OTP, e-mailadres of token. Er wijzigen geen rollen, grants, RLS of gehoste Auth-beveiligingsinstellingen.

De wachtwoordherstelfoutcode en eventuele reden zijn vertaald via een vaste allowlist van bekende Auth-codes en drie bekende redenen voor een zwak wachtwoord. De browser ontvangt geen onbewerkte providerfout. Een technische storing of rate limit krijgt een willekeurige referentie en minimale operationele diagnostiek zonder persoonsgegevens. De nieuwe melding is geen bevestiging van een geslaagde wijziging; accountbeveiliging en wachtwoordbeleid blijven ongewijzigd.

Het dealeraanbod gebruikt een vaste `active`-filter op de server, ongeacht URL-parameters, en controleert daarnaast de actuele begin-/eindtijd en de pending-uitkomst vóór het renderen en ondertekenen van voertuigfoto’s. Ook de voertuigdetailroute weigert niet-actieve rondes. De archiefactie wordt niet meer aangeboden in het dealerportaal, ook niet bij een beheeraccount met dubbele toegang; bestaande `requireAdminRole`- en databasecontroles voor archiveren blijven intact. Eigen biedhistorie en gewonnen dossiers blijven beschikbaar, zonder links vanuit afgesloten biedrondes naar het actieve aanbod. Deze wijziging beperkt de websiteweergave en serverpagina’s; de bestaande rechtstreekse Supabase RPC-/tabelrechten zijn niet gewijzigd. Een verdere beperking van die databaseleesrechten vereist afzonderlijke migratie en negatieve databasetests.

Overbodenmeldingen tonen uitsluitend de voertuigidentiteit uit de reeds gepubliceerde momentopname, het hoogste zichtbare bod en de eindtijd van een actuele biedronde. De server controleert eerdere deelname, actuele dealergoedkeuring en gekoppeld e-mailadres, publicatiestatus, verkoop/archief, actuele ronde en hoogste bieder; de mail vermeldt geen identiteit van concurrerende bedrijven, verborgen maximumbiedingen, verkopersgegevens of private opslagpaden. Er wijzigen geen databaserechten, ontvangerstriggers of betaalde instellingen.

Bij verlies van de hoogste positie gebruikt de directe verzendpoging uitsluitend bestaande outboxrecords uit dezelfde actuele ronde en het geactiveerde cohort. De bestaande vergelijk-en-wijzig-lease en provider-idempotentie blijven verplicht. Fanout-events worden niet als afzonderlijke mail verstuurd; afgeleide digests gebruiken unieke opvolgersleutels en eindherinneringen één sleutel per ronde en bedrijf. De inhoud wordt opnieuw afgeschermd op deelname, goedkeuring, ontvanger, actuele ronde en hoogste bieder. Een winnaarbericht vereist de bijbehorende actuele reservering én het opgeslagen hoogste geldige bod en bedrag. Geen verkoperscontact, concurrentidentiteit of verborgen maximumbod in deze mails. Geen gewijzigde RLS, grants of security-definerfuncties.

De aparte interne winnaaroverdracht kan alleen naar het expliciet gekozen zakelijke adres als dit in de afgeschermde bestaande ontvangerconfiguratie is ingeschakeld. Geen CC/BCC en geen hergebruik van alle algemene interne alertadressen voor persoonsgegevens. De interne renderer controleert vóór contactlezing en na gegevensophaling de ontvanger, actuele gepubliceerde ronde, reservering, hoogste bod en koppelingen naar aanvraag, voertuigversie, garage en verkoper. Uitgaande HTML wordt ge-escapet en onderwerp bevat geen contactgegevens. De outboxpayload bevat uitsluitend verwijzingen, geen contactgegevens; foto's, volledige biedhistorie, wachtwoorden en interne notities blijven buiten de mail. De aparte dealerfelicitatie verandert niet. Geen nieuwe databasegrants of functies.

De openbare verkoopteller combineert een vast afgebakende server-side `head: true, count: exact`-query voor aanvragen met een verkoopmarkering binnen de vastgelegde periode met de op 3 december 2026 door de eigenaar aangevraagde automatische weergaveverhoging. Die verhoging telt eens per drie kalenderdagen één tot drie op en schrijft niets naar de database. De route accepteert geen door de browser opgegeven filters en retourneert alleen totaal en rapportagedatum. Geen aanvraag-ID's, kentekens, contactgegevens, biedingen of onbewerkte databasefouten. De succesvolle respons wordt kort publiek gecachet. Bij storing bewaart een geopende pagina het laatst bekende echte verkoopaggregaat en verhoogt alleen het berekende tijdgebonden deel. Geen nieuwe databasegrants, RLS of mutaties.

## 17 december 2026 · Faillissementstracker

Pagina's en serveracties eisen een actieve admin via de centrale toegangscontrole. De sessieclient valt ook onder RLS. De tabellen geven anonieme bezoekers geen rechten, dealers, geblokkeerde accounts en operators geen rijen. De invoer is beperkt tot toegestane kolommen. Alleen de functie log_insolvency_event schrijft historie. Die controleert opnieuw de rol, vergrendelt het dossier en controleert bewijs, bedrag, verzoek-ID en dossierstatus. Geen externe bied- of contactactie.

De geplande servertaak gebruikt een apart gecontroleerd Bearer-geheim en vaste API-host. Zij bewaart alleen de benodigde zakelijke velden, herkende categorieën en kortlevende scansleutels. De dagmail bevat aantallen en een beheerlink. Token, aangeleverde tekst en externe foutinhoud blijven buiten logs en berichten. De beheerder controleert zakelijke contactgegevens en bewaartermijnen van eigen invoer. Ingelezen beëindigde dossiers verdwijnen inclusief historie na 170 dagen via de opruimtaak. Controleer onopgemerkte beëindigingen bij ontbrekende bronupdates en regel ook verwijdering bij een langdurig uitgeschakelde koppeling. Zie [beheer en bewaarregels](FAILLISSEMENTEN.md).

Alleen na de beheerderscontrole leest de pagina de openbare JSON-feed van Geveild.com. De geplande servertaak bewaart één Nederlandse momentopname voor storingen, uitsluitend leesbaar door beheer. De client kiest een bronlink. De server zoekt die opnieuw op in de vaste feed en controleert status, datum en herkomst. Alleen deze dossiers mogen een ontbrekend nummer of een ontbrekende uitspraakdatum hebben. Deze gegevens zijn eenmalig aan te vullen. Verslagcontrole in zo’n dossier blijft in de browser.

De tabel insolvency_vehicle_lots is afgeschermd voor actieve admins en de interne verwerking. De server controleert bij invoer het bedrijf en de veilingdatum in de feed. Alleen toegestane HTTPS-kavelpaden zijn geldig. Ingevoerde links worden niet door de server opgevraagd. De verwerking bewaart geen losse titel, foto of biedinformatie. Verborgen links tellen niet mee. De dagtaak ruimt koppelingen 35 dagen na de veiling op.

## 22 december 2026 – Beveiliging van de fotostap

De browser maakt de QR-afbeelding zelf. De link draagt alleen een willekeurig geheim van 32 bytes in het URL-fragment. De ontvangstpagina draait zonder externe scripts, verwijdert het fragment uit de adresbalk en wisselt de code via een POST op hetzelfde domein in. Antwoorden en tokens horen niet thuis in logging, analytics of caches.

De server valideert de toegestane velden en lengtes. Alleen de serverrol mag de afgeschermde functie aanroepen. De privétabel heeft RLS en geen directe leesrechten voor browsers. Ze bevat alleen de hash van de code, een gehashte afzender voor de limiet, de aanvraagsleutel, een eindtijd en de tijdelijke antwoorden. Per afzender mogen maximaal 30 verschillende pogingen tegelijk in het venster bestaan. Een rijslot voorkomt dubbel inwisselen. Na ophalen of annuleren verdwijnt de inhoud direct. Een nieuwe code vervangt de vorige voor dezelfde poging. Vanaf minuut 15 is de code ongeldig. Een opruimtaak verwijdert verlopen rijen elke vijf minuten.

Het concept geeft geen upload- of accountrechten. Statuscontrole op de computer vereist code én aanvraagsleutel en levert uitsluitend een status terug. De bestaande validatie, voorwaarden en eenmalige definitieve verwerking blijven verplicht.

## 22 december 2026 – Tijdelijk cameragebruik

Alleen het document op `/auto-aanmelden` staat cameratoegang voor de eigen herkomst toe. De navigatie naar en van het formulier laadt een nieuw document zodat de browser het passende beleid toepast. Microfoon en locatie blijven geblokkeerd. De browser vraagt op initiatief van de gebruiker alleen video aan, met voorkeur voor de achtercamera. Sluiten, afronden, een verborgen pagina en het verlaten van de fotostap beëindigen de cameraverbinding. Ook een vertraagd toegestane verbinding wordt na sluiten direct gestopt.

De browser zet een stilstaand videobeeld zonder bediening om naar JPEG, maximaal 2400 pixels aan de langste zijde en maximaal 10 MB. De beelden blijven in het geheugen van het formulier tot de bestaande verzendstap. Vernieuwen wist de selectie. De QR-overdracht en de browseropslag voor het concept bevatten geen foto’s. Er zijn geen extra uploadroutes, opslagrechten of databasetabellen nodig.

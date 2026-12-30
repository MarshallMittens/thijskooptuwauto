# Bouwplan en voortgang

## Kerstversiering verwijderd — 30 december 2026

De lichtslinger is uit de navigatie gehaald. Op de homepage is de kerstman verwijderd en sluit het kentekenformulier weer aan op de introductie.

## Dealeractiviteit uitsluitend in beheer — 16 december 2026

Het dealeroverzicht toont Online/Offline en de laatst gemeten activiteit in Nederlandse tijd. Een zichtbaar dealerportaal registreert maximaal eens per 30 seconden; verborgen tabbladen en vijf minuten zonder interactie pauzeren registratie. Online is een benadering met een grens van twee minuten. Beheer ververst elke 30 seconden. Bestaande accounts zonder meting tonen eerlijk dat er nog geen activiteit is gemeten. Geen historische aanwezigheid wordt verzonnen. 654 unit-tests en 86 geïsoleerde SQL-controles slagen; vier Chrome/WebKit-weergaven op 320 en 1280 pixels zijn zonder overflow gecontroleerd. De volledige Docker/Auth-ketentest is overgeslagen omdat Docker niet actief is.

## Gekleurde kerstverlichting in de header — 10 december 2026

- Een transparant geschilderd lampje in de stijl van de kerstman vormt een gekleurd snoer aan de onderrand van de openbare header, boven de grote foto. De overlay laat het logo, menu en taalkeuze vrij en heeft voldoende hoogte voor de volledige lampjes en hun gloed.
- De doorlopende kabel krijgt wisselende bogen. Ophangpunten, tussenafstanden en hoeken variëren; elk lampje blijft exact aan zijn eigen kabelpunt vastzitten.
- De mobiele homepage en tekstpagina’s houden 80 pixels bovenruimte onder de header, zodat de hangende verlichting geen koptekst raakt. De bestaande desktopindeling van de homepage en fotobanden blijven behouden.
- Zes kleurvarianten knipperen met verschillende vertragingen en cycli van 2,6 tot 4 seconden. Heldere pieken wisselen af met duidelijk gedimde fasen. Het aantal zichtbare lampjes past zich aan de schermbreedte aan.
- De versiering gebruikt uitsluitend CSS-animaties, onderschept geen klikken en is verborgen voor hulptechnologie. Bij verminderde beweging blijft een zachte vaste verlichting zichtbaar.

## Kerstman bij de kentekenbalk — 10 december 2026

- De twee op verzoek gemaakte kerstmanillustraties vervangen het Pietje: de zijwaartse pose naast de kaart vanaf 1024 pixels en de frontale pose boven de kaart op alle smallere formaten, inclusief tablets tussen 640 en 1023 pixels.
- Transparante WebP-bestanden behouden de oorspronkelijke beeldverhoudingen. Nieuwe handmaskers en offsets sluiten aan op de randen in de nieuwe illustraties, zodat alleen de handschoenen voor de kaart verschijnen.
- De bovenvariant is 120 pixels op mobiel en 144 pixels vanaf 640 pixels. De kaart gebruikt dezelfde maat en overlap om steeds 16 pixels ruimte tussen de titel en illustratie te houden. Er zijn geen losse tabletmarges meer die de kerstman verbergen of de titel laten raken.
- De bestaande eenmalige opkomst na beeldladen, decoratieve toegankelijkheidsinstelling, klikdoorgifte en weergave zonder animatie bij verminderde beweging blijven behouden. Vanaf 1024 pixels blijven de 160 pixels brede zijvariant en de overlap van de kaart met de foto behouden.

## Oude links uit Google Zoeken — 10 december 2026

- De oude dagwaardepagina verwijst permanent naar `/auto-aanmelden`. De pagina over verkopen aan een opkoper verwijst permanent naar `/hoe-werkt-het`.

## Aanvraagmeting en oude publieke routes — 9 december 2026

- De bestaande Google-tag ontvangt afzonderlijke gebeurtenissen voor een echte start, bereikte formulierstappen, technische foutfasen en een serverbevestigde taxatieaanvraag. Een bedankpaginaweergave telt niet zelfstandig als aanvraag.
- Een bedrijfsregistratie wordt gemeten nadat `register_company` succesvol een bedrijfs-ID heeft teruggegeven; de client krijgt uitsluitend een willekeurige ontvangstbevestiging voor lokale ontdubbeling en navigeert daarna naar de wachtpagina.
- Het transport gebruikt alleen de bestaande `gtag`-functie en bestaande Analytics-bestemming. Er komen geen extra tagloader, configuratieopdracht of handmatige paginaweergaven bij. Nieuwe events bevatten vaste parameters en opgeschoonde URL-velden. Lokale en previewhosts sturen deze events niet naar productie.
- Twee gerichte permanente redirects herstellen `/home` naar `/` en `/auto-verkopen-als-particulier` naar `/hoe-werkt-het`. Niet-bestaande feedroutes behouden hun 404-respons.
- De technische meetafspraken en de resterende instellingen voor belangrijke gebeurtenissen, aangepaste dimensies en rapportvergelijkingen staan in `docs/ANALYTICS.md`. Codecontrole en daadwerkelijke ontvangst in Analytics zijn afzonderlijke oplevercontroles.

## Google-reviewverzoek 24 uur na verkoop — 8 december 2026

- De bestaande adminactie die een auto daadwerkelijk als verkocht markeert, maakt nu één idempotente outboxmelding met een eerste verzendmoment exact 24 uur na sold_at. De verkoop zelf blijft geldig wanneer e-mailinplanning tijdelijk faalt; beheer krijgt dan een expliciete melding en kan veilig opnieuw proberen.
- De bestaande Resend-worker valideert vlak voor verzending opnieuw de actuele verkoopstatus en het verkoperadres. Hij verwerkt reviewverzoeken uitsluitend wanneer REVIEW_REQUESTS_ENABLED=true; bestaande andere meldingen blijven werken terwijl de reviewfunctie is uitgeschakeld.
- Een aparte beheerderspagina /beheer/reviewmails biedt een expliciete proefmail met [PROEF] in het onderwerp. Die proefmail wijzigt geen verkopen en gaat alleen naar het ingevoerde testadres. De knoppen verwijzen naar de directe link van Google Business Profile via GOOGLE_REVIEW_URL; zonder die instelling faalt de test veilig.
- Uitrol: Google Business Profile-reviewlink en proefontvanger instellen, test versturen en persoonlijk controleren, bestaande vijfminuten-outboxtaak verifiëren, daarna pas REVIEW_REQUESTS_ENABLED=true zetten. Geen reviewverzoeken worden zonder die laatste instelling verstuurd. De live proefverzending en activering zijn nog niet bevestigd.
- De tekst vraagt om eerlijke ervaringen (ook kritische), zonder reviewfiltering of beloning; bevat contactinformatie voor opt-out.



## Zomerse contactfoto en oorspronkelijke tekstheader — 8 december 2026

- De aangeleverde garagefoto is naar een breed panorama uitgebreid, met zomers daglicht, zonder Bongersbord en met een leeg geel kenteken. De definitieve WebP staat in `public/contact-hero-zomer.webp`.
- De foto is eerst als responsieve fotoband op de contactpagina geplaatst en gecontroleerd. Op het daaropvolgende verzoek van de eigenaar is die fotoheader weer verwijderd en de oorspronkelijke tekstheader hersteld.
- De afbeelding en optionele ondersteuning in `PublicPage` blijven beschikbaar voor hergebruik, maar worden op de contactpagina niet meer gebruikt. Navigatie, titel, introductie, contactformulier en contactgegevens blijven behouden.
- Controle: lint, TypeScript, repositorycontrole en productiebuild slagen. De unit-suite heeft 605 geslaagde en drie falende tests in `app/auth/confirm/route.test.ts`; exact dezelfde drie fouten zijn gereproduceerd op de ongewijzigde commit `5ae55c6`. Dit betreft bestaande e-mailbevestigingscontroles buiten de contactheader. Databaseproeven zijn overgeslagen omdat Docker hier niet beschikbaar is.

## Maskers en opkomst van het Pietje — 4 december 2026

- De mobiele achterlaag wordt nu precies op de witte bovenrand gemaskeerd. Een aparte laag met alleen de handschoenen verschijnt op het einde vóór de kaart; er loopt geen rechte afsnijlijn meer door de vingertoppen of de kraag.
- Op desktop komt het bestaande Pietje eenmaal van achter de rechterrand tevoorschijn, met dezelfde scheiding tussen achterlaag en handjes vóór de kaart. SVG-maskers volgen de handschoenen; de oorspronkelijke illustraties blijven intact.
- Beide beeldlagen bewegen gelijk en starten nadat het beeld is geladen. De opkomst duurt 700 milliseconden; de handen verschijnen pas in het laatste deel. Bij verminderde beweging is de eindpositie direct zichtbaar. De mobiele vergroting van 15% blijft behouden.

## Pietje boven de mobiele kentekenkaart — 4 december 2026

- Op verzoek is het mobiele Pietje 15% vergroot: het illustratievlak is nu 147,2 × 101,2 pixels. De bovenruimte is met dezelfde 13,2 pixels verhoogd, zodat 16 pixels afstand tot de titel en maximaal 8 pixels overlap met de kaart behouden blijven.
- Een aparte, transparante mobiele illustratie toont hetzelfde Pietje rechtop met twee handen over een horizontale rand. De ingebouwde beeldgeneratie is gebruikt; de WebP is geoptimaliseerd tot 512 × 482 pixels met behoud van transparantie.
- Onder 640 pixels komt het Pietje rechtsboven achter de witte kentekenkaart vandaan. De gereserveerde ruimte houdt de titel vrij; in de eindpositie steken de handen maximaal 8 pixels over de rand en blijven boven het formulierlabel.
- Het figuurtje komt één keer rustig omhoog en blijft daarna stilstaan. Bij verminderde beweging is het direct zichtbaar. Het element is decoratief en onderschept geen tikken. Tablet en de bestaande zijwaartse desktopillustratie blijven behouden.

## Compacte header bij de eerste paginalaad — 3 december 2026

- De desktopfoto wordt boven en onder bijgesneden en de titel met het kentekenblok schuift mee omhoog. De fotohoogte houdt nu rekening met zowel schermbreedte als beschikbare schermhoogte, met ruimte voor navigatie en de kaart onder de fotorand.
- Op brede, lage schermen schaalt de foto smaller en staat deze rechts tegen een donkere achtergrond. Daardoor blijven Thijs en de auto volledig binnen de uitsnede; de bestaande foto wordt niet vervormd. Het donkere verloop beweegt met de foto mee, zonder zichtbare rand.
- De titel schaalt binnen 52–72 pixels met de schermhoogte. De kaart blijft 620 pixels breed en overlapt de fotorand met 96 pixels. Mobiel en tablet behouden hun bestaande indeling.

## Kentekenblok over de onderrand van de header — 3 december 2026

- Op desktop blijft de grote witte titel op de foto staan en eindigt deze 24 pixels boven het vergrote kentekenblok. De titel is 72 pixels en de kaart is maximaal 620 pixels breed, met iets meer binnenruimte.
- Het witte formulier overlapt de onderste fotorand met 96 pixels. De kaart loopt verder op de witte achtergrond; de voordelen staan daar direct onder. De foto houdt 44vw als minimumhoogte zodat Thijs en de auto zichtbaar blijven.
- Eén desktopgrid houdt de kaart en de voordelen in de normale paginastroom, ook wanneer een foutmelding meer ruimte vraagt. Het Pietje blijft aan de rechterrand hangen. De bestaande weergave op mobiel en tablet blijft behouden.

## Sinterklaasdetail bij het kentekenblok — 3 december 2026

- De aangeleverde illustratie is vrijstaand gemaakt en als compacte transparante WebP aan de rechterrand van het witte kentekenblok geplaatst. De handen overlappen de rand, terwijl het formulier en de kop hun bestaande positie en afmetingen houden.
- Het detail verschijnt uitsluitend bij de desktopindeling vanaf 1280 pixels, is decoratief voor schermlezers en vangt geen muis- of aanraakinteracties af.

## Headertitel en verkoopteller — 3 december 2026

- De titel en het kentekenblok beginnen op desktop ongeveer ter hoogte van Thijs zijn hoofd. De bovenruimte volgt de beeldschaal met 17vw; de ingekorte header houdt 44vw als minimum en groeit alleen als de inhoud op een smaller scherm meer ruimte nodig heeft.
- Op nieuw verzoek van de eigenaar verhoogt de teller iedere drie kalenderdagen met één tot drie, naast geregistreerde verkopen sinds de historische startstand van 4.292. De planning begint op 3 december 2026 om 00:00 in Europe/Amsterdam; de eerste verhoging is op 6 december om 00:00.
- De vaste gedeelde reeks voorkomt extra groei door verversen of opnieuw publiceren. Een bezoek na meerdere perioden haalt alle verstreken verhogingen in. Bij een tijdelijke storing blijft een geopende pagina de laatst bekende echte verkoopstand gebruiken en rekent alleen de tijdgebonden verhoging door.

## Google Tag Manager op alle pagina's — 3 december 2026

- [x] De door de eigenaar aangeleverde container `GTM-M92M58DD` staat in de gedeelde rootlayout, met initialisatie van `dataLayer` en `gtag` voordat het externe script asynchroon wordt geladen.
- [x] Next.js beheert het script centraal en voorkomt dubbel laden bij clientnavigatie. Er zijn geen extra formulier-, kenteken- of contactgegevens aan de datalaag toegevoegd.
- De Google Analytics-tag, publicatie van de container, routewijzigingsmetingen en eventuele toestemmingsinstellingen worden in Google Tag Manager beheerd; het plaatsen van het script bewijst niet dat Analytics al gegevens ontvangt.

## Interne melding bij nieuwe aanvragen — 30 november 2026

Iedere nieuwe ingediende aanvraag maakt in dezelfde transactie per ingeschakelde interne ontvanger één outboxbericht. De eigenaar heeft twee adressen aangewezen; configuratie staat buiten Git in een afgeschermde tabel. Geen backfill, geen melding bij gewone dossierupdates. De actieve vijfminutentaak verstuurt merk/model, kenteken, referentie en een beveiligde beheerlink, met afzonderlijke status, retry en provider-idempotentie per ontvanger. Geen klantcontactgegevens of openbare fotolinks in deze melding. Lint, TypeScript, 524 tests, build en 60 geïsoleerde SQL-controles slagen. Docker is niet actief; volledige Docker-ketentests zijn overgeslagen.

## Algemene voorwaarden bij indienen — 30 november 2026

- Volledige voorwaarden voor de gratis aanmelding en bemiddeling, afzonderlijke koop/kosten/transport, bedenktijd, herroeping, aansprakelijkheid en klachten, met aparte privacyverklaring en het door de eigenaar verstrekte KvK-nummer 53076559. Onbekend btw-identificatienummer is niet verzonnen; offerte/factuurgegevens moeten vóór betaalde opdrachten worden verstrekt.
- Versie 2026-11-30 is vooraf leesbaar en als onveranderlijk tekstbestand te bewaren. Het verplichte vinkje is geen privacy-, marketing-, betaal- of afstand-van-bedenktijdtoestemming.
- De API vereist expliciet akkoord én de actuele versie. De bestaande transactionele finalisatie schrijft versie, tekst-SHA256 en PostgreSQL-tijd in het bestaande afgeschermde auditlog; oude aanvragen krijgen niet achteraf een akkoord toegeschreven.
- 512 unit-tests, lint, TypeScript en build slagen. De nieuwe versie/auditsuite plus openbare-aanvraag- en wachtwoordregressies geven 107 geïsoleerde SQL-controles. Twee lokale browserproeven bevestigen leesbaarheid/download en verplicht akkoord zonder echte aanvraag. Docker is niet actief; volledige Docker/Auth/Storage-ketentests zijn overgeslagen.

## Eerste aanvraagfoto in de klantbevestiging — 30 november 2026

De klantmail sluit de eerste beschikbare aanvraagfoto in als JPEG/CID, gecentreerd tot maximaal 320 pixels breed boven het kenteken. Selectie volgt sort_order en id; pending foto's zijn toegestaan voor de eigen verkoper, verwijderde/afgekeurde foto's niet. Zonder beschikbare foto blijft de mail herstelbaar in de wachtrij. Dezelfde inhoud geldt voor directe verzending en retries. 508 tests, lint, typecontrole en zes Chrome/WebKit-proeven slagen; Docker-databasetests zijn overgeslagen omdat de engine niet actief is.

## Kentekenlettertype in het aanmeldformulier — 30 november 2026

- [x] Homepage en `/auto-aanmelden` laden dezelfde lokale fontdefinitie; ook rechtstreeks openen van het aanmeldformulier laadt het kentekenfont.
- [x] Het aanmeldveld gebruikt de bestaande kentekenstijl die de algemene inputreset overschrijft, met de oorspronkelijke glyphdikte en een passende lettergrootte voor de bestaande veldhoogte.
- Controle: repositoryscan, lint, TypeScript, alle 426 tests in 38 bestanden en productiebouw slagen met Node.js 22. De productie-CSS bevat de gedeelde kentekenstijl en de compacte wizardmaat. SQL-tests zijn overgeslagen omdat Docker niet beschikbaar is. De beheerde lokale browserpreview kon niet starten doordat de previewrunner Vite-vlaggen aan Next.js doorgeeft; de visuele controle gebeurt daarom na de bestaande automatische Vercel-publicatie.

## Volledige mailketen — 29 november 2026

- Klantbevestigingen, biedbevestigingen en dealerfoto-mails delen dezelfde atomische lease en provider-idempotentie met de geplande hersteltaak. Een mailstoring draait een opgeslagen aanvraag of bod niet terug.
- Alle bestaande operationele meldingen krijgen een passende onderwerpregel, HTML/tekst en een link naar het juiste verkopers- of dealerportaal. Ontvangers worden opnieuw tegen de database gecontroleerd; ingetrokken, verouderde en oude simulatorberichten worden niet als actuele meldingen verstuurd.
- De geplande worker verwerkt alleen meldingen vanaf een expliciete UTC-begindatum. De 31 historische berichten van vóór inschakeling blijven buiten automatische bezorging.
- Supabase SMTP, drie Nederlandse Auth-sjablonen en het canonieke hoofddomein worden afzonderlijk ingesteld. De nieuwe bevestigingspagina verbruikt de eenmalige link pas na een bewuste klik, zonder afhankelijkheid van de oorspronkelijke browsercookie.
- Dealergoedkeuring, weigering en blokkering schrijven een eigen duurzame mail. Een aparte beslissingsversie voorkomt dat een herhaalde klik of gewone bedrijfswijziging een geldige mail intrekt; een nieuwe echte statuswisseling vervangt oudere beslissingen.
- Planning gebruikt pg_cron, een synchrone HTTP-aanroep en een afgeschermd Vault-geheim in de bestaande Supabase-omgeving; er wordt geen betaald Vercel-abonnement toegevoegd. Het headergeheim komt niet in een leesbare HTTP-wachtrij. Vault en cron blijven buiten bereik van appgebruikers; de HTTP-extensie is geen publiek API-schema.
- Controle: lint, TypeScript, 426 tests in 38 bestanden, repositoryscan en productiebouw slagen. De nieuwe dealerstatussuite en bestaande password-only regressie geven samen 101 geïsoleerde SQL-controles. Zes negatieve bevoegdheidscontroles zijn op de hosted database herhaald met rollback; de Data API weigert het HTTP-extensieschema (406/PGRST106). Vier offline Chrome/WebKit-bevestigingspagina's slagen op mobiel en desktop. Docker is niet actief; de volledige Docker/Auth/Storage-ketensuite is daarom overgeslagen.

## Dealermail na goedkeuren en aanbieden — 29 november 2026

- [x] Na de ontvangen testmail is de aanvraagfoto gecentreerd en verkleind tot maximaal 320 pixels breed met behoud van verhoudingen. De echte mail blijft de eerste goedgekeurde, niet verwijderde foto van dezelfde aanvraag en publicatierevisie gebruiken; de voorbeeldfoto hoort uitsluitend bij de fictieve testmail.
- [x] Een nieuwe dealermail toont de huisstijl, goedkeuring door Thijs, een foto, autogegevens, geel kenteken, Amsterdamse sluitingstijd en een knop naar het dealerportaal. HTML en een tekstalternatief gebruiken dezelfde feiten.
- [x] Alleen een geslaagde nieuwe publicatie via Akkoord en aanbieden start na de respons een gerichte verzendpoging. Een dubbele goedkeuring, geweigerde actie of gewone aanmelding start die niet. De bestaande publicatietrigger maakt één duurzame melding per goedgekeurde garage.
- [x] De gerichte verzender claimt alleen meldingen van deze listing met de bestaande leasevelden, pogingsteller en idempotentiesleutel. Andere meldingen en de oude wachtrij blijven ongemoeid. Een mailfout draait de goedkeuring niet terug; de duurzame outbox bewaart herstelbare fouten.
- [x] De mail gebruikt gepubliceerde revisiegegevens en uitsluitend een goedgekeurde, niet verwijderde foto van die revisie. Toegang en actuele beschikbaarheid worden vóór fotodownload en direct na de beeldverwerking opnieuw gecontroleerd. De foto wordt als verkleinde JPEG zonder metadata in de mail opgenomen, zonder openbare Storage- of tijdelijke fotolink.
- [x] De afzonderlijke publicatieboom slaagt voor lint, TypeScript, alle 217 unit-tests en productiebouw. Zes offline Chrome-/WebKit-voorbeelden op 320, 390 en 800 pixels bevestigen dat de foto maximaal 320 pixels breed, gecentreerd en niet bijgesneden is; logo, kenteken en dealerknop blijven zichtbaar zonder horizontale overflow.
- [x] De vijf bestaande SQL-suites voor goedkeuring/foto’s, publicatie/bieden, leases, archief en verkoop slagen met 260 controles in geïsoleerd PGlite.
- Docker-databasetests en echte Supabase Auth/Storage-/SMTP-ketentests zijn niet uitgevoerd: Docker is niet actief. De SQL-proef reconstrueert die basisschema’s en gebruikt geen productiegegevens.
- Resend heeft de klant- en dealertestmail geaccepteerd en de eigenaar heeft de ontvangst bevestigd. Beide gebruikten fictieve gegevens; er zijn geen aanvragen aangemaakt of mails naar echte dealers verstuurd. De algemene outboxschakelaar en planning veranderen niet.

## Compacte status in het aanvraagdossier — 29 november 2026

- [x] Het statusblok rekt niet langer mee met de hoogte van het kenteken en de voertuigtekst. Alleen de statusdiv krijgt self-start; kleur, tekst en bestaande witruimte blijven behouden.
- [x] Achttien Chrome-/WebKit-controles op 320, 768 en 1280 pixels bevestigen natuurlijke hoogte, langere tekst, kleuren en geen horizontale overflow. Status Nieuw is op desktop 48 pixels hoog in plaats van 84,8. De tijdelijke proefroute is verwijderd.
- [x] Lint, TypeScript, alle 131 unit-tests, repositorycontrole en productiebouw slagen voor de afzonderlijke publicatieboom.
- Database- en Auth/Storage-ketentests zijn overgeslagen: Docker is niet actief en deze wijziging raakt uitsluitend de uitlijning.

## Dealeraanmeldingen afhandelen — 29 november 2026

- [x] De bedrijvenpagina opent met alleen aanmeldingen die op controle wachten. Goedkeuren en Weigeren gebruiken de bestaande toegangsactie; na een geslaagde serveractie verdwijnt de aanmelding direct uit de wachtlijst en worden de aantallen opnieuw geladen.
- [x] De relatiekolom is verwijderd. Goedkeuren geeft al toegang als koper; er is geen extra kopermarkering nodig. Goedgekeurde en geweigerde/geblokkeerde bedrijven blijven via statusfilters bereikbaar; bestaande goedgekeurde accounts kunnen nog worden geblokkeerd.
- [x] Fouten houden de aanmelding in beeld en maken opnieuw proberen mogelijk. De bestaande toegangsketentests verwachten nu het verdwijnen van de rij en verbergen ook Weigeren voor operators.
- [x] Chrome en WebKit controleren goedkeuren/weigeren met directe rijverwijdering en bijgewerkte aantallen, statusfilters, blokkeren, serverfouten en opnieuw proberen. Op 320, 768 en 1280 pixels is er geen horizontale overflow. De tijdelijke proefroute gebruikte fictieve serveracties met echte Next-revalidatie en is verwijderd; er zijn geen Supabase-mutaties uitgevoerd.
- [x] De afzonderlijke publicatieboom slaagt voor lint, TypeScript, alle 131 unit-tests, repositorycontrole en de productiebouw. Onvoltooide KvK-wijzigingen en eerder staged werk zijn buiten deze publicatie gehouden.
- Docker-DB- en volledige Auth/Storage-ketentests zijn overgeslagen omdat de Docker-engine niet beschikbaar is. De database en autorisatiefuncties veranderen niet.

## Optimalisatie voor telefoon en tablet — 28 november 2026

- [x] De publieke kop gebruikt tot 1280 pixels een compact uitklapmenu; de knop Meld je auto aan blijft zichtbaar. De kop is op telefoon 73 pixels hoog in plaats van 175. Dealer/beheer gebruiken onder 1024 pixels een compact portaalmenu. Volgorde, oranje Autoaanvragen-knop en portaalwissel naast Uitloggen blijven behouden. Menu's sluiten met Escape, buiten tikken en na navigatie.
- [x] Kleinere mobiele marges en kopteksten, leesbare invoervelden, grotere aanraakvlakken, passende lange keuzes/samenvattingen en een compacte lijst van geselecteerde foto's. Bedrijven, lopende veilingen en biedingen krijgen onder 1280 pixels gelabelde rijen als kaarten; vanaf 640 pixels staan de rijgegevens in twee kolommen. Dialoogvensters krijgen een begrensde hoogte, interne scroll en een grotere Sluiten-knop.
- [x] De wizard accepteert invoer pas na clientinitialisatie. Dit voorkomt dat zeer vroege kentekeninvoer tijdens het laden verdwijnt; een test vertraagt bewust de scripts. Scrollen tussen stappen houdt rekening met verminderde beweging.
- [x] Zes mobiele E2E-proeven per browser (Chrome en WebKit) op 320/390 pixels controleren menu, alle zes stappen, fotovoorbeeld en traag laden. Drie bestaande publieke proeven controleren kentekenstart, plakkende kop en mobiele functies. Twaalf aanvullende viewportproeven met fictieve portaalgegevens controleren 320x568 t/m 1280x800, ook liggend, menu's, toegankelijke tabelrollen, kaarten en archief-/herstartdialogen zonder applicatiemutaties. De tijdelijke proefroute is verwijderd.
- [x] De exacte publicatieboom slaagt voor lint, typecontrole, 131 unit tests en productiebouw. Op die gebouwde productieversie slagen opnieuw alle 15 geselecteerde Chrome-/WebKit-browserproeven.
- De RDW-antwoorden en fotobestandskeuze in deze UI-tests zijn gesimuleerd; er wordt geen aanvraag of mail verstuurd. Fysieke iPhone-/iPad-camera's zijn niet bediend. Docker-DB- en volledige Auth/Storage-ketentests zijn overgeslagen omdat de Docker-engine niet beschikbaar is.

## Gelijke breedte voor dealer en beheer — 28 november 2026

- [x] Beide portaallayouts gebruiken dezelfde werkruimteklasse. Alle portal-panel-pagina's daarin hebben een maximale breedte van 100rem (1600 pixels) en dezelfde responsive binnenmarges. Ook Bedrijven, beheer-detailpagina's en overige portaalpagina's volgen nu de breedte van Autoaanvragen en het dealeraanbod.
- [x] Zestien Chrome-/WebKit-proeven op 320 t/m 1920 pixels vergelijken zeven pagina-/klassevarianten: gelijke breedte, horizontale positie, binnenmarges en kopuitlijning, drie aanvraagkaarten op brede schermen en geen horizontale pagina-overflow. Publieke dossierpanelen en inlogkaarten behouden hun bestaande maten. De tijdelijke proefroute met fictieve inhoud is verwijderd.
- Docker-DB- en volledige ketentests zijn overgeslagen omdat de Docker-engine niet beschikbaar is. De wijziging betreft uitsluitend de CSS en layoutomhulling.

## Autoaanvragen als opvallende hoofdknop — 28 november 2026

- [x] Autoaanvragen krijgt een gevulde oranje achtergrond, donker opschrift, auto-icoon en schaduw. Op mobiel beslaat de knop de volle menubreedte; de actieve pagina krijgt een extra rand. De bestaande menuvolgorde en eindgroep met portaalwissel/Uitloggen blijven behouden.
- [x] Chrome en WebKit controleren zes breedtes (320 t/m 1698 pixels) met vier portaal-/rolvarianten: kleur, icoon, actieve pagina, aanraakhoogte, naast elkaar staande eindknoppen en geen horizontale overflow. De tijdelijke proefroutes met fictieve inhoud zijn verwijderd.
- Docker-DB- en volledige ketentests zijn overgeslagen omdat de Docker-engine niet beschikbaar is. Alleen de knopweergave is gewijzigd.

## Autoaanvragen als start na beheerlogin — 28 november 2026

- [x] Algemeen inloggen en een login met terugkeerpad /beheer of /dealer (ook de publieke inlogknop) sturen staff direct naar /beheer/aanvragen. De bestaande veilige interne redirectcontrole blijft actief; specifieke interne dossierlinks blijven behouden. De oude MFA-route gebruikt dezelfde standaardbestemming.
- [x] De domeintest is bijgewerkt; twaalf redirectgevallen en vijf inlogactietests controleren de startbestemming, onveilige doelen, dealers en geweigerde inloggegevens. De bestaande lokale toegangsketentest is aangepast aan de nieuwe startpagina.
- Docker-DB- en volledige Supabase-ketentests zijn overgeslagen omdat de Docker-engine niet beschikbaar is. Er zijn geen RLS-, rollen- of databasewijzigingen.

## Volgorde portaalmenu — 28 november 2026

- [x] Beheer toont eerst Autoaanvragen, daarna Bedrijven, Lopende veilingen en Kosten & facturen. De link Meldingen & controles is uit het menu verwijderd. De portaalwissel staat naast Uitloggen, ook op mobiel; de server bepaalt nog steeds wie de wissel mag zien.
- [x] Chrome en WebKit controleren zes schermbreedtes (320 t/m 1698 pixels), elk met beheer/dealer en met/zonder portaalwissel: juiste volgorde, werkende linkdoelen, naast elkaar staande eindknoppen, aanraakhoogte en geen horizontale overflow. De tijdelijke proefroute is verwijderd.
- Docker-DB- en volledige ketentests zijn overgeslagen omdat de Docker-engine niet beschikbaar is. De wijziging raakt alleen navigatie, geen toegangsregels of databasefuncties.

## Kaartindeling met grote foto's en compacte dealerkentekens — 28 november 2026

- [x] De aanvraagkaarten hebben een foto over de volledige bovenkant, met kenteken/status, voertuig, verkoper, fotoaantal en ontvangstdatum eronder. Bekijk-, herstart- en archiveeracties staan onderaan; de afbeelding heeft geen archiveerkruisje. De vier rubrieken en drie kolommen op brede schermen blijven behouden.
- [x] De aanbodkaarten in het dealerportaal gebruiken een kleine gele kentekenplaat met hetzelfde lettertype, EU-vak en kentekenformaat. De standaardmaat elders blijft behouden.
- [x] Zestien lokale Chrome-/WebKit-proeven op 320 t/m 1920 pixels toetsen fotomaat, kolommen, kentekens, gegevens en acties zonder horizontale overflow. Alleen fictieve gegevens zijn gebruikt; de tijdelijke proefroute is verwijderd.
- Docker is niet beschikbaar; Docker-DB- en volledige ketentests zijn daarom overgeslagen. Er zijn geen database- of toegangsregels gewijzigd.

## Drie aanvraagkaarten naast elkaar — 28 november 2026

- [x] Op verzoek staan de kaarten per rubriek vanaf 1280 pixels in drie kolommen. Tussen 1024 en 1279 pixels blijven twee kolommen beschikbaar; op smallere schermen één.
- [x] Zestien Chrome-/WebKit-proeven op 320, 375, 768, 1024, 1280, 1440, 1698 en 1920 pixels controleren het werkelijke aantal kaarten per rij, alle velden/knoppen en het ontbreken van horizontale overflow. De tijdelijke proefroute is verwijderd.
- Alleen het raster is gewijzigd. Docker-DB-/volledige E2E-tests zijn overgeslagen omdat Docker niet beschikbaar is.

## Twee kolommen en vier aanvraagrubrieken — 28 november 2026

- [x] Autoaanvragen en archief tonen de vaste rubrieken Nieuw binnen, In de veiling, Verkocht en Niet verkocht, elk met een teller. De kaarten staan vanaf 1024 pixels in twee kolommen en op smallere schermen in één kolom. Foto/kenteken, gegevens en onderste actieknoppen hebben een vaste opbouw. Lege rubrieken blijven herkenbaar zichtbaar.
- [x] De indeling gebruikt bestaande publicaties, de laatste biedronde en de koopafhandeling. Gereed zonder publicatie is Nieuw binnen; een actieve/geplande ronde is In de veiling; een expliciete verkoopmarkering of voltooide koop is Verkocht. Afgesloten/ingetrokken aanvragen, expliciet niet verkochte afhandelingen en afgelopen rondes zonder bod vallen onder Niet verkocht. De gebruiker heeft bevestigd dat afgelopen rondes met biedingen onder In de veiling blijven met het label In afhandeling totdat de verkoop is beslist.
- [x] De aanvullende gegevens worden in bulk alleen op de server gelezen, na requireAdmin en met de bestaande sessie/RLS. Bij een lees-/schemafout wordt geen vermoedelijke indeling getoond. Er worden geen aanvraag- of veilingstatussen geschreven en er is geen migratie nodig.
- [x] Zestien nieuwe unitcontroles toetsen de groepsindeling, de sluitingstijd, expliciete verkoop, nieuwe voertuigversies, ontbrekende leesrechten en ongeldige metadata. De 72 bestaande pgTAP-controles voor password-only toegang en RLS slagen in geïsoleerde PGlite/PostgreSQL; de bestaande live kolommen/grants/RLS zijn alleen-lezen gecontroleerd.
- [x] Twintig Chrome-/WebKit-layoutproeven op 320–1920 pixels bevestigen vier correcte rubrieken, twee kaarten naast elkaar vanaf 1024 pixels, passende velden/knoppen en geen horizontale overflow. Ook archief, operatorweergave en lege rubrieken zijn gecontroleerd. De tijdelijke proefroute is verwijderd; er zijn geen echte aanvragen gewijzigd.
- De reguliere Docker-DB-/volledige E2E-proeven zijn overgeslagen omdat Docker niet beschikbaar is. PGlite gebruikt gereconstrueerde Supabase Auth/Storage-basisschema's en vervangt geen servicetest van die diensten.

## Dealerportaal zonder horizontaal scrollen — 28 november 2026

- [x] Het aanbod gebruikt flexibele filters en kaarten met afbreekbare titels en bedragen. De vaste filterkolommen zijn verwijderd. Mijn biedingen en de zichtbare biedhistorie gebruiken gelabelde rijen die zich aan de schermbreedte aanpassen.
- [x] De dealerpanelen benutten de beschikbare breedte met minder binnenruimte. Het biedbedrag en de opslaanknop komen op een smal scherm op afzonderlijke regels. Datumvelden en akkoordknoppen in Gewonnen dossiers hebben passende kolommen en afbreekbare knoppen.
- [x] Alle bestaande gegevens, links, GET-filterparameters, minimum-/maximumbedragen, biedacties en autorisatie blijven behouden. De servercontrole voor namen van andere bieders is niet gewijzigd; gewone dealers zien de bestaande anonieme labels.
- [x] 64 Chrome-/WebKit-layoutproeven op 320, 375, 768, 1024, 1197, 1280, 1440 en 1920 pixels bevestigen passende filters, aanbod, eigen biedingen, biedhistorie en vervolgformulieren. Lange woorden, grote proefbedragen, automatische biedinvoer, linkbestemmingen en filters zijn gecontroleerd zonder muterende applicatie-POSTs. Ook gewone/administratieve naamweergave is visueel gecontroleerd met fictieve gegevens. De tijdelijke voorbeeldroute is verwijderd.
- Alleen de presentatie is gewijzigd. De reguliere Docker-DB-/volledige E2E-proeven zijn overgeslagen omdat Docker niet beschikbaar is; de rol- en gegevensfuncties zijn niet gewijzigd.

## Aanvragenoverzicht zonder horizontaal scrollen — 28 november 2026

- [x] De brede tabel met acht vaste kolommen is vervangen door flexibele, gelabelde rijen in ApplicationOverviewList. Foto, kenteken, merk/model, verkoper, status, fototelling, ontvangstmoment en alle beschikbare acties blijven zichtbaar. Op kleinere schermen staan de onderdelen onder elkaar.
- [x] Alleen dit overzicht en archief benutten een breder paneel met minder binnenruimte. Het kenteken behoudt zijn afgesproken 80-procentmaat. De herstartknop heeft in de lijst een korte, afbreekbare zichtbare tekst en behoudt zijn volledige toegankelijke naam en bestaande werking.
- [x] Twintig Chrome-/WebKit-proeven op 320, 375, 768, 820, 1024, 1080, 1197, 1280, 1440 en 1920 pixels bevestigen geen pagina- of lijstoverflow. Lange woorden, alle gegevens, archiefstatus en zichtbare acties zijn gecontroleerd. Archiveren en herstarten zijn alleen geopend en geannuleerd; er zijn geen echte dossiers gewijzigd. De tijdelijke voorbeeldpagina is verwijderd.
- [x] De bestaande archief-/herstart-E2E-selectors gebruiken nu de aanvraag-ID in de lijst. De volledige Docker-DB-/E2E-proeven zijn overgeslagen omdat Docker niet beschikbaar is. Er zijn geen wijzigingen in gegevensqueries of autorisatie.

## Archiveerkruisje uit overzichtsfoto — 28 november 2026

- [x] Het dubbele archiveerkruisje op de kleine foto in Autoaanvragen is verwijderd. Alleen de bestaande archiveerknop in de rechter actiekolom blijft staan. De afzonderlijke fotoverwijdering binnen het autodossier blijft bestaan.
- [x] De bestaande archief-E2E-proef verwacht nu geen knop in de fotocel en precies één archiveerknop per actieve rij.
- Geen database- of autorisatiewijzigingen. Docker-DB- en volledige archief-E2E-controles zijn overgeslagen omdat Docker niet beschikbaar is.

## Eén akkoord en kruisjes bij foto's — 28 november 2026

- [x] De afzonderlijke Goedkeuren-/Afwijzen-knoppen en de ongebruikte reviewPhoto-serveractie zijn verwijderd. De fotogalerij toont per foto alleen een verwijderkruisje. Eerder afgewezen foto's houden een herkenbaar label en blijven uitgesloten van aanbod.
- [x] Eén knop Akkoord en aanbieden gebruikt de bestaande transactionele aanvraag-/fotogoedkeuring en opent de veiling voor 24 uur. De toelichting en verwijzingen naar de knop zijn bijgewerkt. De bestaande bescherming van de laatste gepubliceerde foto blijft gelden.
- [x] Chrome en WebKit met iPhone-/iPad-emulatie bevestigen één akkoordknop, precies één kruisje per foto, geen losse goedkeuracties, aanraakhoogte, foutafhandeling en passende schermbreedte. De tijdelijke proefpagina is verwijderd. Er zijn geen werkelijke foto's verwijderd of aanvragen gepubliceerd tijdens tests.
- [x] De bestaande 47 pgTAP-controles voor gezamenlijk goedkeuren en fotoverwijdering slagen in geïsoleerde PGlite/PostgreSQL met nagebootste Supabase-basisschema's en rollen. De lokale Docker-DB-/volledige goedkeur-E2E-stack is niet beschikbaar; de bijbehorende E2E-selectors zijn bijgewerkt maar die volledige route is niet opnieuw uitgevoerd.

## Kentekenplaat 20 procent kleiner — 28 november 2026

- [x] De gedeelde kentekenweergave in aanvragenoverzicht, archief en autodossier wordt op 80 procent weergegeven. Plaat, letters, blauwe strook en rand verkleinen samen; de ruimte in de indeling verkleint mee.
- [x] Chrome en WebKit tonen op 320, 375, 768 en 1280 pixels alle proefkentekens op één regel zonder afkappen of horizontale overflow. De hoogte is circa 44,8 pixels tegenover 56 pixels voorheen. De tijdelijke proefpagina is verwijderd.
- Alleen presentatie is gewijzigd. Databasecontroles zijn overgeslagen: Docker is niet beschikbaar en er is geen databasewijziging.

## Verkocht in beheer — 28 november 2026

- [x] Het blok Welke dealers hebben gekeken? is uit het autodossier verwijderd; de bestaande registraties worden niet vernietigd.
- [x] Beheer kan een aanvraag met Als verkocht markeren en een expliciete bevestiging afronden. Het overzicht en dossier tonen Verkocht, ook na archivering. Gewoon Gesloten blijft een afzonderlijke uitkomst.
- [x] Alleen actieve admins mogen de verkoopstatus opslaan. Datum en actor worden vastgelegd; de actieve biedronde stopt en het aanbod wordt ingetrokken. Herpublicatie, herstart en nieuwe vervolgtrajecten zijn ook in de database geblokkeerd. Historie blijft bewaard.
- [x] Lopende afspraken, ontbrekende koopakkoorden en geschillen kunnen niet met deze knop worden overgeslagen. Een al door beide partijen bevestigde online koop wordt afgerond met de bestaande tarievenmomentopname en conceptfactuurtrigger. Een losse administratieve verkoop maakt geen fictieve koopovereenkomst of nieuwe factuur.
- [x] 562 pgTAP-controles slagen in een geïsoleerde PGlite/PostgreSQL-database met alle 33 releasemigraties, inclusief 54 nieuwe verkoopcontroles. De Supabase Auth/Storage-basistabellen en standaardrollen zijn lokaal nagebootst; dit vervangt geen test van de Auth- of Storage-dienst. Docker en de reguliere Supabase-DB/E2E-stack zijn niet beschikbaar.
- [x] De knop is in Chrome en WebKit met iPhone-/iPad-emulatie getest op bevestigen, annuleren, aanraakhoogte, foutafhandeling en schermbreedte. Er zijn geen werkelijke auto's verkocht tijdens tests. De bestaande openbare browserproeven slagen; één proef is na een ontwikkelserver-herlaadactie opnieuw afzonderlijk uitgevoerd.

## Duidelijke knop voor aanvraag bekijken — 28 november 2026

- [x] Elk item in het aanvragenoverzicht en archief heeft onder de klikbare kentekenplaat een oranje Bekijk aanvraag-knop met oogicoon. Beide links openen hetzelfde bestaande dossier. De knop is minimaal 44 pixels hoog en heeft een toegankelijk label met het kenteken.
- [x] Chrome en WebKit met iPhone-emulatie bevestigen zichtbaarheid, dezelfde bestemming, aanraakhoogte, geen extra horizontale overflow en de bestaande inlogbeveiliging. De tijdelijke lokale weergave is verwijderd. Lint, TypeScript, de lokale unit-suite en productiebuild slagen.
- Er zijn geen gegevensqueries, rollen, acties of databasefuncties gewijzigd. SQL-tests zijn overgeslagen: Docker is niet beschikbaar. Online publicatie wordt afzonderlijk gecontroleerd.

## Bedankt-tekst zonder persoonsnaam — 28 november 2026

- [x] Op verzoek is de begeleidende tekst op de bedankpagina algemeen gemaakt: We bekijken je aanmelding en nemen persoonlijk contact met je op zodra er nieuws is over je auto. De mededeling dat geen extra bevestiging nodig is blijft staan.
- Alleen deze tekst is gewijzigd; aanvraagopslag, e-mailverzending en toegang blijven gelijk. Databasecontroles zijn overgeslagen omdat Docker niet beschikbaar is en er geen databasewijziging is.

## Archiveren zonder verplichte toelichting — 28 november 2026

- [x] Op expliciet verzoek is Reden voor archiveren optioneel. Het veld heeft geen minimumlengte meer en de bevestigingsknop is ook met een leeg vak actief; alleen een lopend verzoek schakelt de knop tijdelijk uit.
- [x] De server vult bij een lege/ontbrekende toelichting de audittekst Gearchiveerd zonder toelichting. in. Een korte echte notitie krijgt het label Toelichting, zodat ook die voldoet aan de bestaande databasegrens. De maximale invoerlengte blijft 500 tekens.
- [x] Twaalf nieuwe tests dekken lege/ontbrekende invoer, korte/Unicode-notities, maxima, ongeldige gegevens, afwijzen zonder adminrol en behoud van de lopende-afhandelingblokkade. De volledige lokale unit-suite (96 tests), lint, TypeScript, productiebuild en zeven publieke browsertests slagen.
- [x] In Chrome en WebKit met iPhone-emulatie zijn lege en korte notities verzonden via een onderschepte testaanvraag; annuleren verzendt niets. Geen echte auto is daarbij gearchiveerd. De tijdelijke lokale testpagina is verwijderd.
- [x] Een alleen-lezen controle op het gekoppelde project bevestigt de bestaande grens van 10–500 tekens, de admincontrole en afwezige execute-toegang voor anon. De standaardnotitie is 32 tekens. Er is geen databasefunctie, grant of RLS gewijzigd.
- SQL-tests en de aangepaste geïsoleerde archief-E2E zijn niet uitgevoerd: Docker is niet beschikbaar. De bestaande E2E-proef verwacht voortaan ook archivering zonder toelichting en controleert de standaardnotitie. Online publicatie wordt afzonderlijk gecontroleerd.

## Kenteken niet meer afsnijden — 28 november 2026

- [x] De gemelde weergave is lokaal met dezelfde LicensePlate-component en een smalle tabel nagebootst: het kenteken brak bij de streepjes over drie regels en werd door de vaste hoogte afgeknipt.
- [x] De gedeelde plaat en tekst krijgen intrinsieke breedte, niet-krimpende flexitems en nowrap. De tekst past op kleine schermen mee met de viewport; op grotere schermen is de lettergrootte begrensd op 36 pixels voor voldoende verticale ruimte binnen de bestaande plaathoogte.
- [x] Chrome en WebKit controleren fictieve kentekens op 320, 375, 390, 768 en 1280 pixels: steeds één regel, geen tekstoverflow en voldoende breedte in een portaal. Ook de bestaande zeven publieke browsertests slagen. De tijdelijke lokale demonstratieroute is verwijderd en wordt niet gepubliceerd.
- De kentekeninhoud, streepjesopmaak, het kentekenlettertype en de 24-uurs veilingregels blijven gelijk. Lint, TypeScript, de lokale unit-suite en productiebuild slagen. Publicatie wordt afzonderlijk gecontroleerd; SQL-tests zijn overgeslagen omdat Docker niet beschikbaar is en er geen databasewijziging is.

## Geen gewenste verkoopdatum vragen — 28 november 2026

- [x] Het optionele datumveld en de bijbehorende invoerstate zijn uit de openbare contactstap verwijderd. De vier contactvelden blijven verplicht en de bevestigingsstap blijft bereikbaar.
- [x] Ook het formulier voor verkopersaanvullingen vraagt geen datum meer. Een eventuele bestaande historische datum gaat via het bestaande verborgen veld ongewijzigd mee, zodat deze UI-aanpassing geen oudere gegevens wist.
- [x] Lint, TypeScript, de volledige lokale unit-suite, productiebuild en zeven bestaande publieke browsertests slagen. Gerichte Chrome- en WebKit-controles bevestigen de vier contactvelden, ontbreken van een datumkiezer en doorgang naar bevestigen zonder verzending.
- De vaste biedduur van 24 uur, API-compatibiliteit en database blijven gelijk. SQL-tests zijn overgeslagen omdat Docker niet beschikbaar is en er geen schema-/RPC-wijziging is. Online publicatie wordt afzonderlijk gecontroleerd.

## Schade-icoon van dichtbij — 28 november 2026

- [x] Een zesde transparante illustratie toont een ingezoomd zijpaneel en wielkast met drie duidelijke krassen, passend bij de vijf bestaande donkerblauwe lijntekeningen. De krassen blijven zichtbaar naast de plusknop.
- [x] De optionele schadetegel gebruikt dezelfde Next Image-weergave als de overige fotohoeken. In Chrome en WebKit met iPhone-emulatie zijn laden, plus/hover, camera-invoer, fotovoorbeeld, verwijderen en herstel van het pictogram gecontroleerd; geen horizontale overflow.
- [x] Lint, TypeScript, 84 lokale unit-tests en productiebuild slagen. Er zijn geen extra unit-tests voor de statische illustratie geschreven. SQL-tests zijn overgeslagen: Docker is niet beschikbaar en de database verandert niet.
- Asset, toolkeuze en volledige prompt staan in [PHOTO-ILLUSTRATIONS.md](PHOTO-ILLUSTRATIONS.md). Online publicatie wordt afzonderlijk gecontroleerd.

## Camerafoto verschijnt na maken op iPhone/iPad — 28 november 2026

- [x] De gebruiker verduidelijkt dat de camera wel opent maar de foto daarna niet verschijnt. De correctie richt zich op verwerking en voorbeeld, zonder de camera-permissies te verruimen.
- [x] Native camera-invoer vraagt JPEG. De tijdelijke foto wordt volledig ingelezen en lokaal genormaliseerd voordat de input wordt gewist. Verwerking, foutmelding en ook extra foto's hebben zichtbaar feedback/voorbeeld. Een mislukte vervanging houdt de bestaande foto intact.
- [x] Ontbrekende MIME bij bekende foto-extensie wordt opgevangen. Lokale originelen tot 40 MB worden verkleind naar maximaal 2400 pixels per zijde; de uitgaande JPEG blijft maximaal 10 MB. Navigatie en nieuwe selectie wachten op voltooiing, zodat er geen lege of half verwerkte foto verdergaat.
- [x] Lint, TypeScript, 84 unit-tests, productiebuild en zeven bestaande publieke browsertests slagen. Negen gerichte browserproeven slagen in Chrome en WebKit met iPhone-/iPad-emulatie: EXIF-rotatie, voorbeeld, grote foto, fout/herstel, vervangen, verwijderen, meerdere captures en input pas na verwerken legen.
- SQL-tests zijn overgeslagen: Docker is niet beschikbaar; er verandert geen database of autorisatie. Er is geen echte iPhone/iPad op afstand getest; fysieke camerateruggave blijft een controle op het apparaat. Productiepublicatie en online browserproeven worden afzonderlijk gecontroleerd.

## Aangeleverde foto-illustraties — 28 november 2026

- [x] De vijf aangeleverde transparante PNG-illustraties zijn ongewijzigd opgenomen bij linksvoor, rechtsachter, interieur, dashboard en tellers. De bestaande optionele schadetegel blijft beschikbaar.
- [x] Next.js optimaliseert de afbeeldingen; vaste afmetingen houden de fototegels stabiel. Het plusje, hoverkleur, camera-/bestandskeuze, voorbeeld, vervangen en verwijderen blijven behouden.
- [x] Een verborgen generiek bestandsveld is vervangen door een native veld met uitsluitend sr-only-stijl. Het veld maakte de mobiele fotostap 40 pixels te breed; op 390 pixels is er nu geen horizontale overflow.
- [x] Lint, TypeScript, 75 unit-tests, productiebuild en zeven publieke browsertests slagen. Een gerichte browsercontrole bevestigt alle vijf afbeeldingen, hoverkleur, voorbeeld, vervangen en verwijderen, zonder mobiele overflow.
- SQL-tests zijn overgeslagen: Docker is niet beschikbaar en deze wijziging raakt geen database of autorisatie. Online publicatie wordt afzonderlijk gecontroleerd.


## Maximale kentekeninvoer — 28 november 2026

- [x] Homepage en aanmeldformulier begrenzen de invoer op zes letters/cijfers, met ruimte voor twee opmaakstreepjes. Ook plakken en herstellen van tijdelijk bewaarde formuliergegevens blijven begrensd.
- [x] Lint, TypeScript, 69 unit-tests en build slagen. Een gerichte browsercontrole bevestigt plakken, extra typen en kentekenopmaak in beide invoervelden. SQL-tests zijn niet herhaald: alleen frontendinvoer verandert; API-validatie en database blijven gelijk.

## Herstel automatische publicatie — 28 november 2026

- [x] De echte foutlogs bevestigen ontbrekende Production-variabelen en ontbrekende technische publicatievrijgave; dezelfde code bouwde als Preview wel succesvol.
- [x] Eigenaar heeft Production expliciet toegestaan. De negen bestaande Preview-instellingen hebben aanvullend scope Production gekregen; Production heeft de technische vrijgaveschakelaar. Bestaande database, geheimen en Preview blijven behouden. Geen betaald abonnement gestart.
- [x] `vercel.json` legt `fra1` vast voor automatische deployments.
- [x] GitHub-push `34afbf4` bouwt automatisch als Production met status READY (`dpl_GkTzzTTXzR7m7WET4Md9N7zXyUx1`), source git en regio fra1. Alle drie bestaande adressen zijn geverifieerde projectdomeinen en verwijzen naar deze versie. Zeven online browserproeven, HTTPS-health en gastredirects slagen. Bewijs staat in `docs/DEPLOYMENT.md`.
- Mailbezorging blijft afhankelijk van Resend-DNS en API-key; deze hostingcorrectie activeert geen mailworker, betaalfunctie of commerciële beleidsinstelling.

## Rechteruitlijning hoofdmenu — 27 november 2026

- [x] De openbare header gebruikt een vaste gridindeling: logo links, menulinks en actieknoppen rechts. Op staande middelgrote schermen staan de actieknoppen rechts onder de menulinks; op brede schermen staat alles op één rij.
- [x] Browsercontroles op 390, 768, 850, 1080 en 1440 pixels bevestigen rechteruitlijning, geen horizontale overflow en een bruikbaar taalmenu boven de header. De header blijft sticky.
- [x] Lint, TypeScript, 69 unit-tests en build slagen. SQL-tests zijn niet herhaald: alleen headerklassen veranderen; schema, RPC's en toegangscontrole blijven gelijk. De 508 eerdere SQL-controles blijven eerder bewijs, geen nieuwe run.
- [x] Zeven publieke browserproeven slagen lokaal. Preview `dpl_2CGwm1o5UQUEqeQXaYppB9R1pbrT` is `READY` met codecommit `72c8e81`; alle drie aliases zijn bijgewerkt. Rechteruitlijning op 850 pixels en health HTTP 200 zijn online op elk adres gecontroleerd. Details staan in `docs/DEPLOYMENT.md`.

## Eén handeling voor accepteren en fotokruisjes — 27 november 2026

- [x] In het aanvraagdossier staat `Auto goedkeuren en aanbieden`: statusstappen, beoordeling van overgebleven pending foto's en publicatie gebeuren samen. De veiling begint direct voor 24 uur. Afgewezen of verwijderde foto's worden overgeslagen.
- [x] De expliciete eerdere keuze dat de particulier geen extra bevestiging hoeft te doen, is verwerkt: beheeracceptatie autoriseert publicatie. Het e-mailadres wordt niet als geverifieerd gemarkeerd en er ontstaat geen automatische toegang tot een verkopersdossier.
- [x] Elke foto heeft een aanraakvriendelijk kruisje. De foto verdwijnt uit de aanvraagweergaven en dealer-aanbod; een afgeschermd historisch record blijft bewaard. De laatste goedgekeurde foto van een aangeboden, niet-gearchiveerde auto kan niet zomaar weg.
- [x] Lint, TypeScript, 69 unit-tests en build slagen. De volledige lokale SQL-suite slaagt met 508 controles in 14 bestanden, waaronder 47 nieuwe controles op toegang, complete gegevens, publicatie, rollback, fotofilters, Storage en audit.
- [x] De gerichte lokale browserproef slaagt: foto met één klik weghalen, aanvraag met één klik publiceren zonder verkopersverificatie, dealer ziet auto en alleen de bedoelde foto, laatste gepubliceerde foto blijft beschermd. Acceptatiemigratie is toegepast; Preview `dpl_6m2dg8yZuJsxEC6FchQ9vHEnwuy1` is `READY` met codecommit `595efb3` en alle drie aliases zijn bijgewerkt. HTTPS-health en gastredirects slagen op elk adres. Details staan in `docs/DEPLOYMENT.md`. Tests wijzigden uitsluitend fictieve lokale aanvragen; mailbezorging is hiermee niet geactiveerd.

## Eenvoudige veilingherstart — 27 november 2026

- [x] Na afloop verschijnt `Opnieuw starten voor 24 uur` direct in het aanvragenoverzicht en bij de biedronde in het dossier. De bevestiging bevat een aanpasbare voorgestelde reden.
- [x] De nieuwe RPC `admin_reopen_auction_24h` rondt een verlopen ronde zo nodig af en roept de bestaande herstartfunctie aan in één transactie. Een fout draait beide stappen terug. Exact 86.400 seconden, lege nieuwe biedlijst, historische biedingen en bestaande blokkades blijven behouden.
- [x] De lokale SQL-suite slaagt met 461 controles in 13 bestanden, waaronder 32 nieuwe controles voor toegang, tijdgrens, rollback, idempotentie, oude winnaar, archief en overzicht. Lint, TypeScript, 69 unit-tests en build slagen.
- [x] De lokale browserproef slaagt: verlopen ronde vanuit het dossier, afgeronde ronde vanuit het overzicht, annuleren, voorgestelde reden, exacte nieuwe looptijd en nieuw actief dealeraanbod. Acceptatiemigratie is toegepast en Preview `dpl_HbF7yfTrRvKVgw3g7uWbx57xzcMx` is `READY` met codecommit `3c80101`; alle drie aliases zijn bijgewerkt. HTTPS-health en gastredirects slagen op elk adres. Details staan in `docs/DEPLOYMENT.md`. Er is geen echte veiling door de tests herstart.

## Archiveren van autoaanvragen — 27 november 2026

- [x] Alleen admin krijgt een kruisje in het aanvragenoverzicht, op de thumbnail, bij lopende veilingen en op aanbodkaarten wanneer die admin ook dealer is.
- [x] Een bevestiging en reden zijn verplicht. Archiveren stopt actieve/geplande rondes, haalt de auto uit dealer-aanbod en bewaart foto's, biedingen, dossiers en auditgegevens.
- [x] Het archief is bereikbaar via `Bekijk archief`. Een lopende afspraak, koopafhandeling of geschil blokkeert archiveren; herpublicatie en nieuwe afhandeling van een gearchiveerde aanvraag worden database-side geweigerd.
- [x] Lint, TypeScript, 69 unit-tests en build slagen. De volledige geïsoleerde SQL-suite slaagt met 429 controles in 12 bestanden; de gerichte lokale Playwright-proef slaagt voor thumbnail, rij, annuleren, archief en weigering voor gewone dealers.
- [x] Acceptatiemigratie toegepast; Preview `dpl_7ov2sAAgv4NvrmUUgHugc1sbAFU2` is `READY` met codecommit `3d96b35`. Alle drie aliases zijn bijgewerkt en zeven publieke online proeven slagen. De releasegegevens staan in `docs/DEPLOYMENT.md`. Er is geen echte auto door deze tests gearchiveerd; mailbezorging is hiermee niet ingericht of getest.

Update 27 november: de knop 'Klachten' is op verzoek uit de dealernavigatie verwijderd en staat online op alle drie de testadressen. Codeversie `bb6f1fd`; het actuele deploymentdoel staat bovenaan `DEPLOYMENT.md`. Lint, TypeScript, 69 unit-tests, build en repositorycontrole slagen. Health en loginredirect zijn op alle drie de adressen gecontroleerd; de ingelogde omgeving is niet met een echt account getest. SQL-tests zijn overgeslagen omdat Docker niet beschikbaar is; er is geen databasewijziging.

Laatste testrelease op 26 november: `ea4a128`, met het herstelde taalmenu. Alle vier de talen zijn zichtbaar vóór de vaste header; gecontroleerd op vier schermbreedtes en op alle drie de webadressen. De zeven publieke browserproeven op `www` slagen opnieuw in 23,0 seconden. De echte Home-flow voor `05-pk-rb` haalt RDW-gegevens op met HTTP 200 en vult TOYOTA / TOYOTA RAV4 in. Er is geen aanvraag ingediend of e-mail verstuurd.

Legenda: `[x]` gebouwd en lokaal geverifieerd, `[~]` gebouwd maar nog niet volledig end-to-end of extern gekoppeld, `[ ]` nog niet gebouwd.

## Gratis prototype en latere publicatie — 26 november 2026

- [x] Taalmenu-overlap hersteld: alleen bij een geopende taalkeuze komt de voordelenbalk met `has-[details[open]]:z-[60]` vóór de sticky header. Acht lokale controles op 390, 768, 850 en 1440 pixels, telkens home en contact, bevestigen alle vier zichtbare taalregels en behoud van het vaste hoofdmenu. Online raakpunttests van alle taalregels slagen op acceptatie, apex en `www`. Lint, TypeScript, 69 unit-tests en build geslaagd. Geen databasewijziging of nieuwe SQL-test; Docker was niet beschikbaar.
- [x] De eigenaar heeft publicatie toegestaan en vervolgens om gratis testen gevraagd. De huidige versie blijft uitsluitend een niet-commercieel prototype met fictieve aanvragen en biedingen op bestaande acceptatie/Preview, nu ook via hoofddomein en `www` als directe deploymentaliases. Het password-only besluit blijft gelden; er is geen abonnement of nieuwe Production-build geactiveerd.
- [x] Vercel CLI-login geslaagd; project `prj_GP6uLZmzi6epfLjNtn66QAghXCsR` is aan `MarshallMittens/thijskooptuwauto`, branch `main`, gekoppeld. De projectinstelling Node.js is van 24.x naar 22.x gezet.
- [x] Repositorycontrole (312 bestanden), lint, TypeScript, 69 unit-tests en build zijn op 26 november geslaagd. SQL-tests zijn niet herhaald omdat de Docker-engine niet beschikbaar is; de 398 geïsoleerde SQL-controles en gerichte password-only browserproef van 20 november blijven eerder lokaal bewijs voor dezelfde code.
- [x] [Hoofddomein](https://thijskooptuwauto.nl/) en [www](https://www.thijskooptuwauto.nl/) zijn direct aan dezelfde `READY`-Preview gekoppeld. Onafhankelijke controles om 18:41 CET geven voor beide HTTPS HTTP 200, normale TLS-validatie en dezelfde inhoud/ETag als de acceptatiealias. Het automatisch aangemaakte gratis `www`-certificaat bevat SAN `DNS:www.thijskooptuwauto.nl`; de gemelde www-404/certificaatfout is opgelost. DNS en mailboxrecords zijn niet gewijzigd.
- [x] Gratis prototypepad bevestigd: [Vercel-medewerker Anshuman Bhardwaj](https://community.vercel.com/t/is-hobby-plan-suitable-for-a-saas-prototype/7205) staat ideeën en prototypes op Hobby toe. Een Pro-keuze blokkeert dit niet-commerciële testen niet. Voor echte commerciële livegang blijft passende hosting afzonderlijk nodig volgens de [Vercel-voorwaarden](https://vercel.com/legal/terms#hobby-plan).
- [x] Nieuwste taalmenu-Preview is `READY` als `dpl_DKVACbTsqULG2AyUw6hgs5n9CkpX`, deploycommit `ea4a1283f83ad00a0f2be04aa9d8650a856d8ba8`: [deployment-URL](https://thijskooptuwauto-nuqzt14ye-jeroenderaef-6403.vercel.app), Node.js 22.x, functieregio `fra1`. Acceptatiealias, hoofddomein en `www` zijn naar deze nieuwe versie omgezet.
- [x] Alle zeven publieke Playwright-proeven op de nieuwe versie via `www` slagen in 23,0 seconden, inclusief health, formulier tot bevestiging, mobiel/layout en beschermde redirects. Geen aanvraag ingediend of e-mail verstuurd. De aliases zijn publiek bereikbaar; er is geen private Vercel-toegangslaag aangetoond. Authenticatie en RLS blijven dealer-/beheerdata afschermen.
- [x] Echte RDW-opvraag via het www-homeformulier gaf HTTP 200 met `found: true`; `TOYOTA` en `TOYOTA RAV4` werden automatisch ingevuld met een succesmelding. Hiervoor is geen RDW-code gewijzigd.
- [ ] Bij volgende Preview-releases alle drie directe aliases na controle handmatig naar de nieuwe geslaagde deployment zetten: acceptatiealias, hoofddomein en `www`. Ze verwijzen nu vast naar `dpl_DKVACbTsqULG2AyUw6hgs5n9CkpX`.
- [ ] Ingelogde online E2E en mailbezorging afzonderlijk testen; deze zijn niet uitgevoerd. `RESEND_API_KEY` ontbreekt nog. De 398 SQL-controles van 20 november zijn door de ontbrekende Docker-engine niet opnieuw uitgevoerd.
- [ ] Voor latere commerciële livegang een geschikt plan of andere geschikte hosting kiezen; [Pricing](https://vercel.com/pricing) vermeldt Pro vanaf $20 per maand exclusief btw met mogelijk aanvullende verbruikskosten. Deze betaalde keuze is geen voorwaarde voor de huidige prototypeproef.
- [ ] Productievariabelen, Supabase, mail en exacte Auth-callbacks inrichten. Alle tien aangetroffen Vercel-variabelen hebben alleen scope Preview; Production heeft geen eigen variabelen en `RESEND_API_KEY` ontbreekt als variabelenaam.
- [x] Password-only migratie `202611200001_password_only_portal_access.sql` succesvol toegepast op het bestaande acceptatie-Supabase-project vóór de nieuwe Preview; de gelezen migratielijst bevestigt deze versie lokaal en remote. Rollen, blokkades, objectrechten en bestaande factorrecords blijven behouden. Productie is hiermee niet gemigreerd.
- [ ] Voor latere commerciële productie een geslaagde Production-deployment en formele projectdomeinen inrichten: de laatste Production-build blijft `ERROR` met `npm run build exited 1`, en de Project Domains-API vermeldt alleen `thijskooptuwauto.vercel.app`. De nu werkende directe prototypealiases vervangen deze latere productie-inrichting niet.

De oudere planningsregels hieronder zijn historie. Zij vragen geen hernieuwde publicatietoestemming; de actuele prototypevoortgang hierboven gaat voor. De latere commerciële hostingkeuze blokkeert gratis niet-commercieel testen niet. Vervallen betaal- en simulatoronderdelen blijven uit.

## Inlogkeuze eigenaar — 20 november 2026

- [x] De volledige dealer- en beheeromgeving gebruikt alleen e-mail en wachtwoord. Applicatie en de nieuwe SQL-migratie ondersteunen sessies zonder TOTP; de eigenaar accepteert expliciet het verhoogde risico van een ontbrekende tweede factor.
- [x] Rollen, handmatige garagegoedkeuring, account- en bedrijfsblokkades, actieve lidmaatschappen en eigenaarschap blijven vereist. De volledige lokale SQL-suite slaagt met 11 bestanden en 398 controles in een geïsoleerde omgeving.
- [x] `npm run lint`, `npm run typecheck`, `npm run test` (17 bestanden, 69 tests) en `npm run build` zijn lokaal geslaagd op 20 november 2026.
- [x] De gerichte Playwright password-only toegangstest slaagt lokaal: 1 test met admin, operator, goedgekeurde/pending/geblokkeerde dealer, anonieme toegang en veilige legacyredirects. Dit is geen herhaling van de volledige historische koop-/betaalworkflow.
- [x] Het oude `/auth/mfa`-pad verwijst intern naar het rolgebonden portaal. De lokale MFA-configuratie wijzigt hosted Supabase Auth-instellingen niet automatisch en verwijdert geen bestaande factorrecords.
- [x] `202611200001_password_only_portal_access.sql` is op 26 november remote op acceptatie toegepast en de bijbehorende Preview is `READY`. Health en zeven publieke online proeven slagen; ingelogde online toegangscontrole is niet uitgevoerd. Oude migraties blijven ongewijzigd en productie is niet gemigreerd.

Status op 26 november: acceptatiemigratie toegepast en nieuwste taalmenu-Preview `READY` via alle drie aliases met geldig HTTPS. Zeven publieke proeven via `www`, taalmenucontroles op alle drie domeinen en echte RDW-formulierinvulling slagen; het hoofdmenu blijft sticky. Ingelogde online E2E en mail zijn niet getest. Geen abonnement of nieuwe Production-build geactiveerd; commerciële productie blijft een aparte vervolgstap.

De onderstaande historische MFA-/`aal2`-aannames zijn door dit eigenaarbesluit vervangen. Historische betaal- en simulatoronderdelen blijven buiten gebruik en worden door deze inlogwijziging niet opnieuw geactiveerd.

## Verwerking praktijktestfeedback — 12 oktober 2026

- [x] Bedankpagina toont het kenteken als herkenbare dossiernaam; de onvoorspelbare referentie blijft alleen als technische beveiligingscode beschikbaar.
- [x] Een al ingelogde verkoper kan een nieuwe aanvraag expliciet koppelen; de database blijft het geverifieerde e-mailadres vergelijken en weigert dealer-/staffaccounts.
- [x] Contactgegevens worden vóór fotoverwerking met hetzelfde Zod-schema als de server gecontroleerd, inclusief dubbele punten in een e-maildomein.
- [x] Beheer kan materiële voertuiggegevens gecontroleerd aanpassen; een bestaande veiling wordt daarbij ingetrokken in plaats van stilzwijgend gewijzigd.
- [x] Fotogids, mobiele cameraknop, aparte schadefoto-instructie en de tekst dat foto’s niet met AI worden aangevuld zijn toegevoegd.
- [x] Btw-/margestatus, particulier/zakelijk gebruik, rook-/dierenlucht en fysieke/digitale onderhoudsregistratie worden als voertuigcontext opgeslagen.
- [x] Lopende veilingen hebben een apart staff-overzicht met biedaantal, hoogste bod en biedende bedrijven.
- [x] Veilingen kunnen gecontroleerd opnieuw worden gestart; biedstappen zijn €100 onder €10.000 en €150 vanaf €10.000.
- [x] Er is geen limiet van vijf garages. Nieuwe publicaties en overbiedingen schrijven per betrokken garage een duurzame outboxmelding.
- [x] Dealerinlog en de beknopte gebruiksregels zijn duidelijker benoemd; platformrelatie en toegangsblokkade zijn in beheer zichtbaar gescheiden.
- [~] Lokale Supabase Auth-mails hebben Thijskooptuauto-opmaak. Dezelfde HTML en een geverifieerde eigen SMTP-afzender moeten nog in het gekoppelde Supabase-project worden ingesteld.
- [ ] Sms-berichten vereisen providerkeuze, verwerkersafspraken, toestemming, afzender en kostenbeleid; er wordt niet stilzwijgend een betaalde sms-dienst geactiveerd.
- [ ] Een commerciële KvK-validatie-API of andere betrouwbare externe bron moet nog worden gekozen. Tot die tijd controleert beheer handmatig; alleen formaat en uniciteit zijn technisch afgedwongen.
- [ ] Automatisch/proxy bieden vereist een afzonderlijk transactieontwerp, limietprivacy, gelijktijdigheidstests en dealeruitleg; dit wordt niet als eenvoudige formulieroptie toegevoegd.
- [ ] Registreren wie een veiling heeft bekeken vereist doelbinding, bewaartermijn en privacytekst voordat persoonsgebonden kijklogs worden opgeslagen.
- [ ] De €250 transportservice is besloten voor gekozen transport, maar betaler, btw, factuurmoment, annulering en restitutie blokkeren inning en facturatie.
- [ ] Klant- en garagekosten gaan ieder rechtstreeks naar Thijskooptuauto, maar exacte bedragen, btw, verschuldigdheidsmoment en restitutie ontbreken nog. Testfacturen blijven daarom €0 en `draft_blocked`.
- [ ] Gedragsbadges voor garages blijven een latere productfase en vereisen objectieve criteria, bezwaarroute en anti-manipulatieregels.

## Herijking na fase-0-inventarisatie — bouwplan 22 september 2026

- [x] Fase 0: bestaande repository, UI, koppelingen, infrastructuur en testcommando's vastgelegd in `docs/INVENTARISATIE.md`.
- [x] Fase 1: nieuwe staff/dealer-rolvermenging wordt door databasetriggers geweigerd; bestaande gecombineerde identiteit krijgt geen dealer-RPC- of biedrechten.
- [x] Historisch fase 1: TOTP/`aal2` was vereist in DAL, RLS en dealer-RPC's; vervangen door het inlogbesluit van 20 november 2026.
- [x] Fase 1: wachtwoordherstel en globale sessie-intrekking na wachtwoordwijziging toegevoegd.
- [x] Fase 1: versieerbare veilingpolicy toegevoegd met exact 86400 seconden, uitsluitend een testminimumstap en een harde blokkade op onvolledig goedgekeurde kosteninstellingen.
- [x] Historisch fase 1: negatieve unit- en database-tests voor MFA, identiteitsscheiding en testbeleid toegevoegd. De oude verplichte MFA-verwachtingen zijn vervangen door de password-only keuze; identiteitsscheiding en testbeleid blijven vereist.
- [x] Fase 1: gecontroleerde admin-/dealeruitzondering voor expliciet aangewezen platformadmins toegevoegd; per account standaard uit, admin-only, bedrijfsgescheiden en negatief getest. De eerdere MFA-verplichting is vervangen door het inlogbesluit van 20 november 2026.
- [x] Nieuwe fase 2: wachtwoordloze verkoperverificatie en beveiligd eigen dossier boven op de bestaande aanmeldwizard.
- [x] Nieuwe fase 2: verkoper ziet uitsluitend eigen aanvraag en private foto’s via vijf minuten geldige links; andere verkopers, dealers en staff-identiteiten kunnen niet koppelen.
- [x] Nieuwe fase 2: aanvullen is alleen mogelijk bij `needs_information`; daarna gaat het dossier gecontroleerd terug naar `in_review`.
- [x] Nieuwe fase 2: PostgreSQL weigert iedere publicatie zolang geen geverifieerde verkoper aan de aanvraag is gekoppeld.
- [x] Nieuwe fase 3: zichtbare biedbedragen, globale minimumstap, winnaarreservering en herstelbare sluitfunctie.
- [~] Nieuwe fase 4: afspraakvoorstellen, inspectie, apart prijsvoorstel en dubbele koopconceptbevestiging zijn lokaal gebouwd en database-side getest; browser-E2E volgt nog.
- [~] Nieuwe fase 5: provideradapter, lokaal uitgeschakelde simulator, ondertekende webhooks, overdracht, vrijgave, uitbetaling, refunds en reconciliatie zijn gebouwd en database-side getest. Een echte providersandbox en browser-E2E ontbreken nog.
- [~] Nieuwe fase 6: klachten, geblokkeerde testfactuurgegevens, operationeel dashboard, outbox-retries en een lokale geïsoleerde herstelproef zijn gebouwd; externe monitoring en productieback-ups ontbreken nog.
- [~] Nieuwe fase 7: lokaal vrijgavedossier, interne technische controle, negatieve klachttests, vijf Chrome-rookproeven, één volledige lokale Chrome-route met vier fictieve identiteiten en tijdswisselings-/policy-snapshottests. Herhaling in een afzonderlijke acceptatieomgeving, externe juridische/providergoedkeuring, onafhankelijke review en vijf tot tien echte proefdeelnemers ontbreken nog; er is geen livegangbesluit.
- [~] Nieuwe fase 8: draaiboek en harde toegangspoort in `docs/PHASE8_LIVE_PILOT.md` voorbereid. De livepilot zelf is **niet gestart**: fase-7-bewijzen, echte betaalprovider, productie-inrichting en expliciet vrijgavebesluit ontbreken.

De onderstaande oorspronkelijke voortgang blijft als technische historie behouden. Waar deze nog spreekt over besloten biedingen, geldt het nieuwe bouwplan als opvolgende productrichting.

## Fase 1 — ontwerp en fundament

- [x] Git-nulpunt en aparte fase-1-branch.
- [x] Standaard Next.js/Vercel-basis zonder Cloudflare, D1, R2 of ChatGPT-auth.
- [x] Gegevensmodel en gescheiden statusmodellen.
- [x] Supabase SSR-adapter en sessieverversing.
- [x] Dealeraccount, bedrijfsregistratie met status `pending` en wachtroute.
- [x] Beheerrol en bedrijfsgoedkeuring/blokkering. De oorspronkelijke TOTP/MFA-poort is historische functionaliteit, vervangen door het inlogbesluit van 20 november 2026.
- [x] Default-deny grants, RLS en gecontroleerde databasefuncties.
- [x] Unit-tests voor toegangsregels.
- [x] PostgreSQL/RLS-tests draaien tegen de lokale Supabase/PostgreSQL-runtime.

## Fase 2 — publieke website en aanvragen

- [x] Publieke pagina’s, metadata, sitemap en navigatie met herkenbare conceptteksten.
- [~] Zesstaps aanvraagformulier met tijdelijk concepttoken en idempotentie; databasepad is geverifieerd, browser-E2E volgt nog.
- [x] Formulier vraagt btw-/margestatus, particulier/zakelijk gebruik, onderhoudsregistratie en rook-/dierenlucht als duidelijke keuzes en valideert contactgegevens vóór upload.
- [x] RDW-opvraag via de officiële openbare kentekendataset met handmatige terugval.
- [~] Private signed upload, serverinspectie, hercodering zonder metadata en fotoreview; geautomatiseerde browser-E2E volgt nog.
- [~] De fotostap geeft vaste hoekvoorbeelden, schade-instructies en een mobiele cameraknop; HEIC-decodering blijft afhankelijk van browserondersteuning en krijgt een duidelijke terugvalmelding.
- [~] Onvoorspelbare referentie en duurzame notificatie-outbox zijn lokaal geverifieerd; Resend is optioneel en nog niet ingesteld.
- [~] Beheeroverzicht, statusovergangen, interne notities en fotocontrole; databasefuncties zijn geverifieerd, browser-E2E volgt nog.
- [~] Magic-linkverificatie en eigen verkopersdossier zijn lokaal gebouwd en database-side getest; volledige browser-E2E van de e-mailklik volgt nog.

## Fase 3 — dealerportaal en biedingen

- [~] Gepubliceerd aanbod, filters, private gecontroleerde foto’s en detailpagina werken lokaal; geautomatiseerde browser-E2E volgt nog.
- [x] Nieuwe publicaties starten op database-transactietijd en duren exact 86400 seconden.
- [x] Alle goedgekeurde garages zien dezelfde bedragen en tijdstippen, zonder bedrijfsidentiteit van concurrenten of verkopersgegevens.
- [x] De testminimumstap komt uit een onveranderlijke policy-snapshot per ronde: €100 onder €10.000 en €150 vanaf €10.000.
- [x] Transactionele append-only biedfunctie gebruikt een biedrondelock, `clock_timestamp()`, globale hoogste bieding en idempotentie.
- [x] Negatieve rechten-, deadline-, minimumstap-, append-only- en idempotentietests slagen tegen lokale PostgreSQL.
- [x] Twee echte gelijktijdige databaseverbindingen bewijzen dat gelijke biedingen exact één winnaar opleveren.
- [x] Sluiten is idempotent, maakt maximaal één winnaarreservering en maakt geen koop of verkoopdossier.
- [x] Beheer kan een definitief afgesloten ronde gemotiveerd opnieuw starten; oude biedingen blijven historie, de nieuwe ronde is leeg en vervolgafhandeling blokkeert herstart.
- [x] Beheer heeft een apart overzicht van lopende veilingen met eindtijd, hoogste bod, biedaantal en uitsluitend voor staff zichtbare bedrijfsnamen.
- [~] `close_due_bid_rounds` kan verlopen rondes herstelbaar in batches sluiten; het externe schema dat deze functie periodiek aanroept wordt pas bij hosting ingericht.
- [~] Ieder opgeslagen bod, iedere nieuwe publicatie, iedere overbieding en iedere uitslag krijgt transactioneel een outboxnotificatie; Resend-verzending is afhankelijk van de apart ingestelde worker.
- [x] Er is geen productlimiet van vijf garages; alle goedgekeurde garages krijgen hetzelfde aanbod en de beheerpagina toont alle aanmeldingen met aantallen.
- [x] Reviewfix: tijdelijke uploadpaden zijn gescheiden van definitieve, alleen server-schrijfbare fotopaden.
- [x] Reviewfix: rate limiting gebruikt geen wijzigbare User-Agent en concepttokens blijven geldig bij een netwerkovergang.

## Fase 4 — afhandeling en kwaliteitscontrole

- [x] Alleen de gereserveerde hoogste bieder kan één tot drie afspraakmomenten voorstellen; de verkoper kiest actief of vraagt een alternatief.
- [x] Verkoperscontact wordt pas aan de winnaar vrijgegeven nadat de verkoper exact één moment heeft bevestigd.
- [x] Inspectie, kilometerstand, bevindingen, afwijkingen en maximaal acht private inspectiefoto’s worden apart geregistreerd.
- [x] Een lager voorstel verandert nooit het oorspronkelijke bod en vereist een afzonderlijke actieve verkopersacceptatie.
- [x] Dealer en verkoper bevestigen vervolgens ieder exact hetzelfde voertuig, bedrag en dezelfde voorwaardenversie; pas beide bevestigingen leveren status `agreed` op.
- [x] Afwijzing schakelt niet automatisch door naar een tweede bieder; beheer krijgt een vervolgtaak.
- [x] Afspraak-, inspectie-, prijs- en koopreacties schrijven transactioneel duurzame outboxmeldingen; een e-mailstoring draait de bedrijfsstatus niet terug.
- [x] Contactmomenten blijven uitsluitend beheerinformatie met auditspoor.
- [x] Materiële wijzigingen trekken de publicatie in, annuleren de ronde en bewaren versie- en biedhistorie; herpublicatie maakt een nieuwe versie.
- [~] Voorwaarden zijn bewust `test`; contractreview, browser-E2E, externe beveiligingsreview en daadwerkelijke herstelproef blijven vóór livegang verplicht.

## Fase 5 — betaaladapter en sandbox

Deze voortgang beschrijft de historische sandboxbouw. Vervallen betaal- en simulatorfuncties blijven buiten gebruik; de password-only wijziging activeert ze niet opnieuw.

- [x] Providerneutrale adaptergrens met uitsluitend een lokale `simulated/test`-implementatie.
- [x] Simulator staat database-side standaard uit en wordt door de server geweigerd in een productie-runtime.
- [x] Fictieve ontvanger-onboarding bewaart geen echte identiteit, IBAN of bankgegevens.
- [x] Checkout gebruikt het bevestigde voertuigbedrag; onbesliste behandelingskosten blijven expliciet `test_unconfigured` en €0.
- [x] Alleen ondertekende testwebhooks kunnen betaalstatus wijzigen; retourpagina’s veranderen niets.
- [x] Bedrag, EUR-valuta, ontvanger, eventvolgorde en idempotentie worden in PostgreSQL opnieuw gecontroleerd.
- [x] Gedeeltelijk, mislukt, verlopen, ontvangen/vastgehouden, vrijgave, uitbetaling, geschil en refund hebben afzonderlijke statussen.
- [x] Vrijgave vereist bevestiging door verkoper en dealer plus aparte testcontrole van de vrijwaring door beheer.
- [x] Refundverzoeken en providerevents zijn idempotent; dagelijkse reconciliatielogica detecteert afwijkingen.
- [x] Statuswijzigingen schrijven transactioneel audit- en outboxregels.
- [~] Lokale database- en handtekeningtests slagen; geautomatiseerde browser-E2E en een officiële providersandbox volgen na provideracceptatie.
- [ ] Echte provider, echte onboarding, echte checkout, productie-webhook, fee-split en uitbetaling blijven geblokkeerd.

## Fase 6 — klachten en operatie

- [x] Verkopers en betrokken winnende dealers kunnen een afgeschermd klachtendossier openen met categorie, referentie en tijdlijn.
- [x] Bewijsafbeeldingen worden server-side gecontroleerd, opnieuw als JPEG opgeslagen en alleen via vijf minuten geldige links getoond.
- [x] Een klacht over een als platformverbonden gemarkeerde koper kan niet zonder aantoonbare tweede medewerker worden afgerond.
- [x] Klachtberichten, bewijs, tweede beoordeling, status en uitkomst krijgen auditregistratie zonder bewijsinhoud naar technische logs te kopiëren.
- [x] Platformfactuur- en correctierecords staan los van de autokoop en blijven `draft_blocked`, `test`, €0 en fiscaal `unconfigured`.
- [x] De outbox-worker gebruikt leases, `SKIP LOCKED`, provider-idempotentie, maximaal acht pogingen en oplopende retrytermijnen.
- [x] ‘Meldingen & controles’ toont de e-mailwachtrij, mislukte verzendingen, klachten, open problemen en herstelcontroles in begrijpelijke taal. Oude testbetalingen en testdocumenten staan niet meer in dit overzicht.
- [x] Dealer- en beheerpagina’s delen dezelfde navigatieknoppen: oranje omlijnd, huidige pagina gevuld, met een aparte ingang voor Kosten & facturen en een aanraakvriendelijke mobiele indeling.
- [x] Een strikt lokaal script heeft een database-export naar een tijdelijke database en een private Storage-checksumherstel aantoonbaar doorlopen.
- [~] Resend-bezorging, periodieke jobs en dagelijkse reconciliatie zijn voorbereid maar default-off tot hosting en afzender zijn goedgekeurd.
- [ ] Productieback-upretentie, versleutelde opslag, externe uptimebewaking, storingscontact en onafhankelijke herstelcontrole blijven livegangblokkades.

## Fase 7 — acceptatie en Vercel Preview

- [x] Volledige lokale browserroute met verkoper, twee dealers en beheerder is geautomatiseerd doorlopen.
- [x] Node.js is voor lokale ontwikkeling, CI en Vercel vastgezet op 22.x.
- [x] Vercel-build weigert ontbrekende/onjuiste Preview-waarden, localhost, hergebruikte geheimen, de betaalsimulator en een niet-goedgekeurde productiedeployment.
- [x] Niet-schrijvende Preview-smoketest, minimale statusroute, repositoryscan en GitHub-controle zijn voorbereid.
- [x] Het draaiboek voor een afzonderlijke acceptatieomgeving staat in `docs/VERCEL_PREVIEW.md`.
- [~] Historische voorbereiding: bedrijfsaccounts, privérepository, acceptatie-Supabase en afgeschermde Vercel Preview. De publicatieopdracht is op 26 november expliciet gegeven; de actuele hostingstatus en resterende technische stappen staan bovenaan dit document.
- [ ] Gebruikersproef, onafhankelijke beveiligingsreview, provideracceptatie en juridische/commerciële keuzes blijven livegangblokkades.

- Interne winnaaroverdracht: afzonderlijk outboxrecord met gecontroleerde actuele winnaar en contactgegevens voor het geautoriseerde zakelijke info-adres. Hosted ontvangerconfiguratie en daadwerkelijke mailbezorging afzonderlijk controleren.

- Homepage: 15 jaar ervaring en mechanische verkoopteller met historische door de eigenaar opgegeven startstand 4.292, afgeschermd verkoopaggregaat, verminderde beweging en tests. Op 3 december is de oorspronkelijke wekelijkse telling vervangen door de hierboven beschreven drie-daagse ophoging op verzoek van de eigenaar. De automatische weergaveverhoging verandert geen echte verkoopregistraties. Urenregistratie staat in `docs/URENREGISTRATIE.csv`.

- Mobiele header: taalkeuze in een eigen kolom, binnen viewport begrensd taalmenu, horizontale native USP-scroll met automatische beweging en pauze. Desktop statisch; bij verminderde beweging alleen handmatig scrollen. Browserproeven voor 320–1440 px toegevoegd.

- Verkoopteller herontworpen als zes mechanische cijferrollen; mobiele USP-balk toont één gecentreerd voordeel tegelijk. Urenregistratie herberekend naar een tiende van de ervaren ontwikkeltijd. Unit- en browserproeven bijgewerkt.

- Homepage-intro bijgewerkt en USP-bediening vereenvoudigd zonder zichtbare play-/pauzeknop. Handmatige navigatie stopt autoplay en de taalkeuze blijft vrij van overlap.

- Mobiele USP-balk vereenvoudigd zonder zichtbare pijl of scheidingslijn naast taalkeuze; swipe, toetsenbord en automatisch wisselen blijven. Cijferweergave van de mechanische teller op telefoons vergroot.

## 17 december 2026 · Faillissementen in beheer

Beheer → Faillissementen opent met de gratis Nederlandse meldingen uit Geveild.com. De beheerder filtert op potentiële wagenparken en lopende veilingen en kan een melding volgen. Curatoren, dossiercontrole, contactmomenten en interne biedingen staan in hetzelfde afgeschermde portaal. Preview toont de bron met fictieve, alleen-lezen dossiers.

De dagelijkse controle van de gratis bron en de selectie bij het openen werken zonder betaalde sleutel. Eventuele betaalde verslagimport en de optionele dagmail hebben afzonderlijke instellingen. Zie [Faillissementstracker](FAILLISSEMENTEN.md).

De voertuigfilter en de dagmail nemen ook afzonderlijk gekoppelde voertuigkavels uit gemengde veilingen mee. Beheerders kunnen een kavellink toevoegen en een onjuiste koppeling verbergen.

## 22 december 2026 – Aanmelden op twee apparaten

De homepage zet de voordelen boven het kenteken en de klantervaringen direct onder het aanmeldblok. De verplichte vragen bij Staat blijven zichtbaar. De overige technische vragen staan onder Extra technische gegevens. Op desktop verschijnt bij Foto’s vanzelf een QR-code zolang er nog geen foto is gekozen. Op mobiel en tablet staan de camera en fotokiezer meteen bovenaan. De verkoper rondt de aanvraag op het gekozen apparaat af.

Test met twee gescheiden browsers, een fictief kenteken en de normale aanmeldroute. Controleer de overgenomen antwoorden, de bevestiging op desktop, de afwijzing van een tweede scan en het verplichte akkoord bij de eindcontrole. Test vóór publicatie ook het vervallen van een concept en het gewone pad zonder QR-code.

## 22 december 2026 – Alle foto’s in één camerasessie

Op telefoon en tablet biedt stap 4 direct en na de QR-overdracht de keuze tussen Foto’s maken en Galerij. De camera begeleidt de verkoper langs schuin linksvoor, schuin rechtsachter, interieur, dashboard en kilometerstand. Alleen bij schade verschijnt Overslaan. De verkoper kan meerdere schadefoto’s toevoegen of afronden. Na sluiten toont het formulier de gemaakte foto’s. Tik op een foto voor een groter voorbeeld, vervangen of verwijderen.

Controleer op telefoon en tablet het staande en liggende scherm, tussentijds sluiten, hervatten, weigeren van toestemming, de fotolimiet en de combinatie met de galerij. Controleer op desktop de bestaande losse fotovakken, de QR-overdracht en de blokkade van een tweede scan.

In de staande camera staat de hoeknaam op een eigen regel onder de illustratie. In de liggende camera staan beide in de zijbalk. De illustraties blijven vrij van knoppen en plustekens. Op desktop staat Foto toevoegen onder elk voorbeeld. Controleer ook de langste hoeknaam op een smalle telefoon in beide standen.


## Fotostap volgens mobiel voorbeeld — 22 december 2026
Stap 4 gebruikt een gedeeld blauw fotokeuzepaneel met twee knoppen, privacytekst en selectieteller op mobiel en desktop. De begeleide camera, galerij, vervangfuncties en desktopvoorbeelden blijven behouden. De losse camera staat onder een uitklapbare hulpoptie. De teller toont de voortgang tot vijf. Extra foto’s blijven mogelijk en herkenbare schadefoto’s tellen niet mee.

Validatie: lint, typecheck, 734 unit-tests, productiebuild en 13 camera-/fotoselectiecontroles geslaagd. Visueel gecontroleerd op 320 px, iPhone WebKit en desktop. Docker-databasetests overgeslagen: Docker-engine niet actief. Geen databasewijzigingen.

De begeleide camera toont per hoek de blauwe aanwijzing bij het voorbeeld. Opnieuw en Overslaan hebben herkenbare knopvlakken met ruimte voor de schermranden in beide standen.

## Fotovoorbeelden bij de aanmelding — 24 december 2026

De fotovakken en de begeleide camera tonen dezelfde zes fotorealistische voorbeelden van een koperoranje Volkswagen Golf 8. De twee buitenaanzichten zijn vrijstaand. De vier detailbeelden hebben afgeronde hoeken. De volgorde in het transparante WebP-bestand met drie kolommen en twee rijen volgt photoAngles. Controleer bij wijzigingen ook de tweede rij en de liggende camera.

## Kenteken en fototip bij de aanmelding — 24 december 2026

Het invoerveld in stap 1 volgt de verhouding 52 bij 11 van een langwerpige Nederlandse kentekenplaat. De EU-strook en de letters schalen mee. Stap 4 toont boven de fotoknoppen een tip over de kans op een goed bod zolang er ruimte is voor extra foto’s.

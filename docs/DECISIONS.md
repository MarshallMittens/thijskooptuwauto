# Ontwerpkeuzes en open punten

## Homepage na de kerstperiode — 30 december 2026

Op mobiel en tablet vervalt de extra ruimte voor de kerstman. Op desktop behoudt het formulier zijn positie over de onderrand van de foto.

## Online en laatst actief per dealerbedrijf — 16 december 2026

De gebruiker vraagt deze gegevens uitsluitend voor beheer. Een bedrijf is online wanneer ten minste één nog bevoegd actief lid recent vanuit een zichtbaar dealerportaal heeft geregistreerd. De database bepaalt gebruiker, bedrijf en tijd; de browser levert geen identificatie of tijdstip aan. Alleen de laatste meting per gebruiker/bedrijf wordt opgeslagen, geen bezochte pagina’s, IP-adressen of volledige activiteitshistorie. De bestaande expliciet toegelaten beheer/dealercombinatie blijft ondersteund. Een tijdelijk mislukte statusopvraag toont onbekend in plaats van onterecht offline.

## Kerstverlichting aan de onderrand van de header — 10 december 2026

De eigenaar wil gekleurde, knipperende kerstboomverlichting in dezelfde illustratiestijl als de kerstman. Na de eerste preview kiest hij de onderrand van de sticky header, boven de grote foto, met een kronkelende kabel, losser geplaatste lampjes en duidelijker knipperen. Een transparante overlay met ruime hoogte laat alle lampjes en de volledige gloed zien zonder de navigatie te verhogen. De kabelsegmenten delen hun eindpunten en raaklijnen; de lampen gebruiken dezelfde berekende ophangpunten. Kleur, hoogte, afstand, hoek en animatiefase variëren deterministisch. De navigatie en het mobiele menu staan boven de decoratie. Er komen geen timers, extra animatiebibliotheek of bediening bij. Verminderde beweging schakelt de animatie expliciet uit.

## Kerstillustraties op de homepage — 10 december 2026

De eigenaar heeft beide nieuwe kerstmanvarianten gekozen en expliciet gevraagd ze op de website toe te passen, en daarna om de plaatsing op alle formaten te herstellen zoals bij het Pietje. De overgenomen zichtbaarheidsklassen lieten tussen 640 en 1023 pixels beide varianten verdwijnen. De bovenvariant blijft daarom zichtbaar tot de desktopindeling vanaf 1024 pixels; de zijvariant neemt daar zonder gat over. De illustratiemaat, handoverlap en benodigde bovenruimte delen dezelfde CSS-variabelen, met 16 pixels afstand tot de titel. Tablet gebruikt een iets grotere bovenvariant. De bestaande opkomstanimatie en op de illustraties afgestemde handmaskers blijven behouden. De figuren zijn decoratief en onderscheppen geen formulierbediening. Er is geen kalendergestuurde omschakeling toegevoegd.

## Reviewverzoek na afgeronde verkoop — 8 december 2026

De eigenaar wil 24 uur nadat een auto echt is verkocht één persoonlijke Google-reviewmail laten verzenden, en eerst een proefmail ontvangen. De bestaande, expliciet bevestigde beheeractie met sold_at is het startpunt. We gebruiken de bestaande outbox met next_attempt_at = sold_at + 24 uur, een unieke event+application-id sleutel en opnieuw geverifieerde verkopergegevens. Geen berichten bij veilingafsluiting, een bod of een niet-verkochte auto. De outboxworker blijft zijn bestaande veilige forward-only grens toepassen.

Automatische reviewmails blijven uit via REVIEW_REQUESTS_ENABLED=false tot na controle van een afzonderlijke beheerdersproefmail. De officiële directe Google-link wordt door de eigenaar gekopieerd uit Google Bedrijfsprofiel en als GOOGLE_REVIEW_URL gezet; een Google Maps-zoekresultaat wordt niet stilzwijgend als reviewformulier gepresenteerd. De proefmailroute heeft admin-autorisatie, maakt geen verkoop aan en verstuurt slechts op expliciete knopdruk. Herhaling van de verkoopactie kan het ontbrekende queue-item veilig repareren.



## Nieuwe aanvraag naar beide aangewezen beheermailboxen — 30 november 2026

De eigenaar wil naast de klantbevestiging twee afzonderlijke interne meldingen. Een INSERT-trigger voor nieuwe submitted aanvragen legt deze atomisch vast. Ontvangeradressen worden door de database-eigenaar geconfigureerd en niet in Git opgeslagen; gewone gebruikers en de applicatieserver mogen geen adressen toevoegen. De bestaande vijfminutentaak verwerkt de berichten; een fout bij één ontvanger blokkeert de andere niet. De aanvraag wordt hierdoor niet automatisch aan dealers aangeboden. Alleen nieuwe aanvragen na inschakeling tellen mee.

## Algemene voorwaarden voor de bestaande dienstverlening — 30 november 2026

De eigenaar vraagt een volledige tekst en toepassing bij indienen, en geeft KvK 53076559 op. De huidige gratis aanmelding en bemiddelingswerkwijze zijn leidend; er worden geen vaste kosten, betaalprovider of koopverplichting geïntroduceerd. Afzonderlijke betaalde opdrachten vereisen vooraf een prijsafspraak en volledige factuurgegevens. Het ontbrekende btw-identificatienummer en een niet-bevestigde andere juridische bedrijfsnaam worden niet afgeleid of verzonnen. Privacy is afzonderlijke informatie, geen verplichte toestemming voor marketing. Deze redactie is geen onafhankelijke juridische goedkeuring van betaald commercieel beleid.

Dezelfde versie is leesbaar en vooraf op te slaan. De API controleert het expliciete akkoord en de versie, voegt zelf de documenthash toe en laat het bestaande transactionele auditlog de tijd bepalen. Een nieuwe tekst vereist een nieuwe versie en behoud van het oude downloadbestand. Reeds gemaakte afspraken wijzigen niet met terugwerkende kracht.

Bronnen: [ACM over vooraf beschikbaar stellen en downloaden](https://consument.acm.nl/algemene-voorwaarden), [ACM over bedenktijd](https://consument.acm.nl/aankoop-dienst-annuleren/bedenktijd), [AP over grondslagen](https://autoriteitpersoonsgegevens.nl/themas/basis-avg/avg-algemeen/grondslagen-avg-uitgelegd) en [AP over bewaartermijnen en criteria](https://autoriteitpersoonsgegevens.nl/nl/over-privacy/persoonsgegevens/bewaren-van-persoonsgegevens). Bewaarcriteria zijn geen nieuwe automatische verwijderfunctie; bestaande facturatie- en productiebeleidsblokkades blijven intact.

## Klantmail toont de eerste eigen foto — 30 november 2026

De bedankmail gebruikt de eerste niet verwijderde, niet afgekeurde foto van de aanvraag, in uploadvolgorde met id als vaste tweede sortering. De eigen klant hoeft niet te wachten op staffbeoordeling. De JPEG wordt in de mail opgenomen zodat geen tijdelijke opslaglink nodig is. Ontbrekende of onleesbare foto's leiden tot een herstelbare mailfout in plaats van een verkeerde foto of een onvolledige bevestiging.

## Hetzelfde kentekenfont in beide invoervelden — 30 november 2026

Het aanmeldformulier gebruikte nog Impact-utilities die bovendien door de algemene `input { font: inherit; }`-regel werden overschreven. Homepage en aanmeldformulier delen nu één `next/font/local`-definitie van het bestaande `Kenteken.ttf` en de bestaande `.license-plate-text`-opmaak. De wizard houdt een eigen lettergrootte van 1.8rem zodat de letters binnen het 56 pixels hoge invoerveld passen. De fontvariabele is beperkt tot beide formulieren; de algemene inputreset en de kentekenweergave in de portalen wijzigen niet.

## Mailbezorging en herstel zijn één keten — 29 november 2026

De eigenaar vraagt alle mailstromen werkend te maken. Directe bevestigingen en geplande retries gebruiken daarom dezelfde outboxlease, dezelfde actuele inhoud en dezelfde Resend-idempotentiesleutel. De worker wordt uitsluitend in Production ingeschakeld met een expliciete begindatum; bestaande oude testmeldingen worden niet met terugwerkende kracht bezorgd. Supabase plant iedere vijf minuten een beveiligde GET met een apart Vault-geheim. Vercel Hobby biedt onvoldoende frequente cronplanning, zodat een betaald abonnement hiervoor vermeden wordt.

Auth-mail blijft bij Supabase, met Resend als eigen SMTP-provider. Site-URL en mailknoppen gebruiken het hoofddomein. TokenHash-links openen eerst een bevestigingspagina; alleen de daaropvolgende POST verifieert het token. Daardoor gebruiken scanners de link niet alvast en is dezelfde browsercookie niet nodig. Oude PKCE-links blijven ondersteund.

## Beschikbaarheidsmail volgt de goedkeuring — 29 november 2026

Op verzoek krijgen goedgekeurde garages een mail met foto zodra Thijs de aanvraag accepteert en aanbiedt. De bestaande transactionele publicatie maakt de meldingen; uitsluitend created=true van admin_approve_and_publish_application start een gerichte achtergrondpoging. Herhaald goedkeuren maakt geen extra verzending. De algemene wachtrij wordt hiervoor niet geactiveerd. Het goedkeurresultaat blijft geldig bij een mailstoring.

De foto wordt als CID-bijlage opgenomen vanuit de goedgekeurde publicatierevisie. Dat voorkomt openbare privéfoto's en fotolinks die verlopen voordat de dealer de mail opent. Na de testmail is de weergave op verzoek beperkt tot maximaal 320 pixels breed, gecentreerd en zonder bijsnijden. De eerste goedgekeurde, niet verwijderde foto van dezelfde aanvraag en revisie is de bron; de illustratie uit de fictieve testmail is geen terugval voor echte aanvragen. De mail noemt een vaste sluitingstijd in Nederlandse tijd, geen nieuwe termijn van 24 uur vanaf ontvangst.

## Goedkeuren maakt een dealer direct koper — 29 november 2026

Nieuwe aanmeldingen worden afgehandeld met Goedkeuren of Weigeren en verdwijnen na succes uit de standaardwachtlijst. De bestaande status approved geeft al toegang tot het koperportaal en bieden; weigeren gebruikt de bestaande blokkadestatus. Statusfilters houden accountbeheer bereikbaar. De relatiekolom vervalt uit deze goedkeurflow. Platformaffiliatie blijft een afzonderlijk intern gegeven voor belangenconflicten en wordt niet automatisch aan alle kopers toegekend.

## Mobiele bediening en compacte navigatie — 28 november 2026

De mobiele controle vond een publieke kop van 175 pixels, kleine aanraakvlakken en brede beheertabellen. Daarom krijgen de publieke website en portalen een herbruikbaar native details-menu met ondersteuning voor Escape, buiten tikken en navigatie. De publieke aanmeldknop blijft zichtbaar; de bestaande beheerknoppen behouden hun volgorde en hoofdactie. Telefoonmarges, kopteksten en formulierkeuzes gebruiken de beschikbare breedte zonder overflow te verbergen.

Tabellen behouden hun tabelrollen en kolomkoppen, maar tonen op kleinere schermen per cel een zichtbaar data-label. Dialoogvensters blijven binnen de dynamische schermhoogte en kunnen intern scrollen. Invoervelden blijven op 16 pixels; de bijzondere kentekenstijl blijft behouden. De wizard wacht met interactie tot de client gereed is, omdat in WebKit de eerste invoer anders bij het laden verloren kon gaan. Er is hiervoor een regressieproef met vertraagde scripts toegevoegd.

## Eén breedte voor beide portaalomgevingen — 28 november 2026

Dealer en beheer krijgen dezelfde werkruimteomhulling in hun bestaande Next-layouts. Een gezamenlijke CSS-regel geeft de panelen maximaal 100rem breedte en gelijke binnenmarges, zodat het scherm niet smaller wordt bij het wisselen naar Bedrijven of een detailpagina. De oude uitzonderingsregel voor alleen Autoaanvragen en de dealerpanelen is daarmee overbodig. De regel geldt binnen de twee portalen; publieke verkopersdossiers en auth-kaarten behouden hun bestaande maten. Rolcontroles en gegevensopvragen veranderen niet.

## Prominente knop voor Autoaanvragen — 28 november 2026

Autoaanvragen is de eerste menuoptie en de startpagina na beheerlogin. Op verzoek wordt die optie ook visueel de hoofdknop: oranje gevuld met donker opschrift en een auto-icoon. Op mobiel gebruikt zij de volle breedte. aria-current blijft de daadwerkelijke actieve pagina aangeven; Autoaanvragen krijgt bij selectie tevens een extra rand. Dit wijzigt geen bestemmingen, loginlogica of rechten.

## Autoaanvragen als startpagina voor beheer — 28 november 2026

De gebruiker wil na inloggen direct Autoaanvragen openen. De gedeelde standaardbestemming voor staff wordt daarom /beheer/aanvragen. Omdat de rolcontrole bij een verlopen sessie het algemene terugkeerpad /beheer meegeeft, zet de inlogactie dat pad en de algemene /dealer-inloglink op de publieke website (met of zonder afsluitende slash) om naar de nieuwe startpagina. Specifieke interne bestemmingen blijven behouden, zodat een geopende dossierlink bruikbaar blijft. Een beheerder kan na inloggen via de portaalwissel naar het dealeraanbod. Bedrijven blijft bereikbaar via de menuknop.

## Volgorde en eindknoppen in het portaalmenu — 28 november 2026

Op verzoek begint het beheermenu met Autoaanvragen en Bedrijven. Meldingen & controles vervalt als menulink. Portaalwissel en Uitloggen staan als laatste samen in een groep, zodat zij ook bij een omgeslagen menu naast elkaar blijven. Dezelfde eindgroep wordt gebruikt in het dealerportaal. Alleen de navigatie is aangepast; de bestaande servercontroles en achterliggende pagina's blijven behouden.

## Grote fotokaarten en kleine dealerkentekens — 28 november 2026

Op verzoek volgen de beheerkaarten de aangeleverde dealerkaart: een grote foto bovenaan en de gegevens eronder, met de acties onderaan. De rubrieken en bestaande responsive kolommen blijven behouden. De archiveeractie blijft buiten de beheerfoto, conform het eerdere verzoek om het kruisje daar te verwijderen.

Het gedeelde LicensePlate-component krijgt een optionele kleine maat voor de dealer-aanbodkaarten (75% van de bestaande weergave). De standaardmaat en het lokale kentekenlettertype blijven behouden. Dit betreft uitsluitend de weergave; gegevensselectie, statusindeling en rolcontroles veranderen niet.

## Drie kolommen op brede schermen — 28 november 2026

De gebruiker vervangt de eerdere voorkeur voor twee door drie kaarten naast elkaar. Het bestaande raster krijgt daarom vanaf 1280 pixels een derde kolom. Kleinere breedtes gebruiken twee of één kolom om de eerdere eis van leesbaarheid zonder horizontaal scrollen te behouden. De vier rubrieken en hun statusindeling blijven de bestaande implementatie gebruiken.

## Aanvragen als kaarten onder vier rubrieken — 28 november 2026

De gebruiker wil twee kolommen en de koppen Nieuw binnen, In de veiling, Verkocht en Niet verkocht. Elke rubriek krijgt daarom een teller en een raster met twee kaarten op brede schermen, zonder velden te verbergen. De bestaande kentekenmaat, bekijkknop, losse archiveeractie en herstartmogelijkheid blijven onderdeel van de kaart.

De aanvraagstatus Gereed is geen bewijs van een actieve veiling. Daarom wordt bestaande publicatie-/ronde-/verkoopmetadata in bulk opgehaald met de gewone staff-sessie. De nieuwste publicatie en ronde bepalen het beeld. Een voltooide koop of expliciete verkoopmarkering is verkocht; een winnaarreservering of hoog bod is dat niet. De gebruiker heeft expliciet gekozen om afgelopen rondes met biedingen onder In de veiling te houden met In afhandeling, tot een verkoopbesluit is vastgelegd. Deze indeling is alleen een weergave en wijzigt geen bedrijfsstatussen.

## Dealergegevens passen binnen de schermbreedte — 28 november 2026

De gebruiker wil dezelfde passende weergave als in beheer. Daarom verdwijnen de vaste filterbreedtes en horizontale biedingentabellen uit het dealerportaal. Flexibele kaarten en gelabelde rijen houden alle velden leesbaar, ook bij lange namen en grote bedragen. Dezelfde beperkte paneelvulling geldt voor aanbod, eigen biedingen, voertuigdetail en gewonnen dossiers. Native datumvelden krijgen kolommen met een minimum van nul; biedbedrag en verzendknop mogen onder elkaar staan. De schermindeling wijzigt geen biedregels of gegevensrechten.

## Aanvragenoverzicht past op schermbreedte — 28 november 2026

De gebruiker wil alle aanvraaggegevens en acties kunnen zien zonder horizontaal te schuiven. De vaste minimumtabelbreedte, brede kolomvulling en niet-afbreekbare actietekst maakten dat onmogelijk op staande schermen. Daarom groepeert een semantische lijst de gegevens per auto in responsieve rijen. Elk gegevensveld houdt een zichtbaar label; er worden geen kolommen of gegevens verborgen om het passend te maken. Foto/voertuig, gegevens en acties staan naast elkaar als de breedte dat toelaat en schuiven op kleinere schermen onder elkaar. De paneelruimte wordt uitsluitend voor deze overzichtspagina aangepast; de afgesproken kentekenmaat blijft gelijk.

## Eén archiveerknop in het aanvragenoverzicht — 28 november 2026

De gebruiker wil het kruisje uit de kleine afbeelding in het aanvragenoverzicht verwijderen. Alleen de dubbele ArchiveApplicationButton in de fotocel wordt weggehaald. De archiveeractie rechts in de rij blijft beschikbaar met dezelfde admincontrole en bevestiging. Fotoverwijdering in het autodossier is een afzonderlijke actie en blijft daar zichtbaar.

## Eén akkoord voor de aanvraag en foto's — 28 november 2026

De gebruiker wil geen afzonderlijke fotogoedkeuring. Het autodossier toont daarom één Akkoord en aanbieden-knop en bij elke afbeelding uitsluitend het verwijderkruisje. De bestaande admin_approve_and_publish_application-RPC keurt alle overgebleven pending foto's in dezelfde transactie goed en publiceert de aanvraag. Er is geen nieuwe individuele akkoordstap of databasefunctie nodig. De oude losse fotoformulieren en hun ongebruikte serveractie zijn verwijderd. Historisch afgewezen foto's blijven herkenbaar en worden niet stilzwijgend opnieuw goedgekeurd.

## Kentekenweergave verkleinen — 28 november 2026

De gebruiker vraagt het nummerbord 20 procent kleiner. Daarom krijgt de gedeelde LicensePlate-component een CSS-zoom van 0.8. Zo verkleinen letters, plaat, EU-strook, rand en benodigde indelingsruimte in dezelfde verhouding, met behoud van de bestaande responsive opmaak en het verbod op regelafbreking. Browserproeven controleren de werkelijke afmetingen en tekstpassing. De afzonderlijke kentekeninvoer op de publieke startpagina gebruikt deze weergavecomponent niet.

## Verkocht is een expliciete beheerhandeling — 28 november 2026

De gebruiker vervangt het overzicht met dealerweergaven door een verkoopstatus. Verkocht wordt daarom gebaseerd op sold_at en sold_by, met de bestaande aanvraagstatus closed. Een gewone afsluiting wordt nooit automatisch als verkoop uitgelegd. Alleen de adminrol kan de verkoop vastleggen; de interface vraagt één bevestiging zonder toelichtingsplicht. De markering is definitief, terwijl archiveren mogelijk blijft. Publicatie en bieden stoppen transactioneel; eerder aanbod, foto's, biedingen en audit blijven bewaard.

De knop geeft geen akkoord namens koper of verkoper. Een bestaande online afhandeling mag alleen vanuit agreed naar completed met een passend door beide partijen bevestigd koopakkoord. De bestaande factuurtrigger gebruikt de eerder vastgelegde tarieven en maakt geen dubbele conceptfacturen. Een handmatig vastgelegde verkoop zonder online kooproute schept geen fictief contract of factuur. Lopende afhandeling en geschillen blijven beschermd. De eerdere kijkregistraties blijven historisch opgeslagen; alleen de weergave en bijbehorende aanvraagquery in het dossier zijn verwijderd.

## Toelichting bij archiveren optioneel — 28 november 2026

De gebruiker wil in de archiveringsbevestiging kunnen doorgaan zonder een commentaar in te vullen. Deze expliciete keuze vervangt de eerdere verplichte reden in de interface. De bevestiging zelf blijft bestaan. Lege invoer wordt server-side omgezet naar de herkenbare auditnotitie Gearchiveerd zonder toelichting.; dit is geen verzonnen inhoudelijke reden. Korte ingevulde notities blijven behouden met een prefix Toelichting. Het tellen van korte notities gebruikt Unicode-codepunten, passend bij PostgreSQL char_length. Zo blijven de bestaande databasefunctie en haar grens van 10–500 tekens bruikbaar zonder een migratie of het verliezen van actor-/tijdregistratie.

## Kentekenweergave in smalle tabellen — 28 november 2026

De screenshot toont geen ontbrekende kentekendata maar afgebroken tekst: het smalle inline-flex-element liet regelafbreking bij de streepjes toe en overflow-hidden verborg de bovenste en onderste regels. De component krijgt daarom w-max, shrink-0 en whitespace-nowrap op plaat/tekst. De bestaande tabelwrapper kan horizontaal scrollen in plaats van de kentekenplaat samen te drukken. Responsieve letters en een smallere blauwe strook houden de plaat passend in kleine portaalschermen; het bestaande kentekenfont en de hoogte van 56 pixels blijven behouden. De gedeelde component herstelt zowel het aanvragenoverzicht als het dossier.

## Verkoopdatum uit formulier — 28 november 2026

De gebruiker wil geen gewenste verkoopdatum opgeven omdat de biedronde 24 uur duurt. Daarom verdwijnt de datumkiezer uit de openbare contactstap en het formulier voor latere aanvullingen. De termijn wordt niet afgeleid van een particuliere datum; de bestaande veilinglogica bepaalt de vaste biedduur. Het optionele legacy-API-veld blijft compatibel met oudere formulieren en historische data worden niet verwijderd. Bij een aanvulling blijft een bestaande waarde behouden in plaats van die door het verwijderen van het zichtbare veld leeg te maken. Het technische privacyregister vraagt voor nieuwe aanvragen geen gewenste datum meer op.

## Detailpictogram voor schade — 28 november 2026

De gebruiker wil bij Schade van dichtbij een ingezoomd autodeel met een kras in dezelfde stijl. Daarom vervangt een transparante donkerblauwe PNG het eerdere kleine volledige auto-icoon. De nieuwe illustratie is gemaakt met de ingebouwde image_gen-tool, met de bestaande twee autotekeningen als stijlreferenties. Drie krassen staan rechts van het midden zodat de bestaande plusknop ze niet bedekt. De hoekindex, optionele status en uploadwerking blijven gelijk. Asset en gebruikte prompt zijn vastgelegd in [PHOTO-ILLUSTRATIONS.md](PHOTO-ILLUSTRATIONS.md).

## Apple-camera: verwerken vóór voorbeeld en reset — 28 november 2026

De gebruiker bevestigt dat de camera op iPhone/iPad wel opent, maar de teruggegeven foto niet verschijnt. Daarom wordt de native capture behouden en om JPEG gevraagd. De eerdere algemene image/*-keuze kon Apple-originelen teruggeven die niet overal als voorbeeld worden gedecodeerd; [Safari 17 voegde HEIC-decodering toe](https://webkit.org/blog/14445/webkit-features-in-safari-17-0/). Het bestandsveld wordt pas gewist nadat de tijdelijke fotobytes zijn ingelezen en het voorbeeldbestand is gemaakt. De verwerking gebruikt de native afbeeldingsdecoder en maakt meteen een compacte JPEG, zodat voorbeeld en latere upload hetzelfde bestand gebruiken.

Ook foto's buiten de hoekvakken krijgen een thumbnail. Fouten staan direct bij de fotostap en behouden een vorige geldige foto. Een lokale bronlimiet van 40 MB vangt grotere camera-originelen op, terwijl de bestaande uploadlimiet van 10 MB en servercontrole behouden blijven. Er wordt geen live camerastream toegevoegd. [WebKit bevestigt](https://bugs.webkit.org/show_bug.cgi?id=226223) dat native file-capture apart werkt van getUserMedia-permissies; de bestaande Permissions-Policy wordt daarom niet zonder noodzaak aangepast.

## Bestaande illustraties bij fotohoeken — 28 november 2026

De gebruiker levert vijf definitieve illustraties aan. Deze worden exact als aangeleverde transparante PNG-bestanden opgeslagen onder public/photo-angles en met Next Image in de bestaande fototegels getoond. Er worden geen nieuwe illustraties gegenereerd. De volgorde en hoek-N-bestandskoppeling blijven gelijk, zodat de foto bij dezelfde tegel blijft verschijnen. De bestanden hebben transparante ruimte rondom de tekening; een vast gecentreerd beeldvlak toont de tekeningen zonder de bronbestanden te bewerken. De bestaande schadetegel en alle uploadacties blijven behouden.


## Kentekeninvoer begrenzen — 28 november 2026

De gebruiker vraagt een maximum bij het invullen van het kenteken. Beide openbare kentekenvelden accepteren maximaal zes alfanumerieke tekens, met maximaal acht zichtbare tekens inclusief opmaakstreepjes. De begrenzing geldt voor typen, plakken en tijdelijk opgeslagen wizardinvoer. Bestaande servernormalisatie, schema's en opgeslagen kentekens worden niet gewijzigd door deze interfaceaanpassing.

## Automatische Vercel Production-publicatie — 28 november 2026

De eigenaar heeft na de eerdere Preview-beperking expliciet toestemming gegeven om Vercel Production in te richten met de bestaande Supabase-database, zonder betaald abonnement. De negen bestaande configuratievariabelen zijn via een extra scope beschikbaar voor Production; geheime waarden zijn niet uitgelezen of vervangen. `PRODUCTION_DEPLOYMENT_APPROVED=true` geldt uitsluitend voor Production; Preview behoudt zijn eerdere instelling. Dit is technische publicatietoestemming en wijzigt geen veilingbeleid, tarieven, juridische goedkeuring of mailconfiguratie. Er is geen aparte productiedatabase aangemaakt. `vercel.json` legt functieregio `fra1` ook voor automatische GitHub-builds vast. Een geslaagde Production-build en gekoppelde projectdomeinen moeten voortaan de handmatige Preview-aliasstappen vervangen.

## Hoofdmenu op staande schermen — 27 november 2026

De gebruiker wil de knoppen van het openbare hoofdmenu rechts. De flex-wrap van drie losse blokken is vervangen door een expliciet grid: logo links, navigatie rechtsboven en de dealer-/aanmeldknoppen rechtsonder bij middelgrote schermen. Vanaf de brede desktopindeling staan navigatie en actieknoppen op één rij. Kleine schermen mogen binnen hun eigen rechterkolom doorlopen zonder horizontale overflow. Kleuren, teksten, bestemmingen, sticky gedrag en de taalkeuze blijven behouden.

## Eén keer accepteren; foto's weghalen — 27 november 2026

De gebruiker wil dat Thijs een auto met één knop accepteert en aanbiedt aan dealers, en foto's met een kruisje weghaalt. Daarom combineert `admin_approve_and_publish_application` de bestaande status-, foto- en publicatiehandelingen transactioneel, zonder extra bevestigingsdialoog. De knop benoemt uitdrukkelijk dat alle overgebleven nog te controleren foto's samen worden goedgekeurd. Afgewezen foto's worden niet alsnog goedgekeurd. Basisgegevens en minimaal één bruikbare foto zijn vereist.

De eerder expliciet gekozen afwezigheid van particuliere e-mailbevestiging geldt ook hier: vastgelegde staff-acceptatie is een alternatieve publicatievoorwaarde. Dit is geen verificatie van het e-mailadres en geeft geen dossierinzage. De bestaande geverifieerde verkopersautorisatie blijft intact. Fotoverwijdering haalt foto's uit zichtbare aanvraag- en aanbodqueries met een verwijdermarkering en audit, zonder historische opslag stilzwijgend te vernietigen. Een aangeboden auto houdt minimaal één goedgekeurde foto; na archiveren mag ook de laatste foto uit de aanvraag worden gehaald.

## Eenvoudige herstart na afloop — 27 november 2026

De gebruiker wil dat Thijs eenvoudig een afgelopen veiling opnieuw 24 uur laat lopen. Daarom hoeft de uitslag niet eerst met een aparte knop te worden vastgelegd. Eén bevestiging met een voorgestelde, aanpasbare reden start een nieuwe lege ronde; afsluiten en herstarten vormen één databasetransactie. De eerdere ronde, biedingen en audit blijven behouden. Een lopende afspraak, koopafhandeling, geschil of archivering blijft een blokkade; er wordt geen koop of afspraak automatisch ongedaan gemaakt.

## Besluit archiveren — 27 november 2026

De gebruiker heeft expliciet gekozen voor: “Beheer: auto uit het aanbod halen / archiveren”. Daarom is het kruisje een adminactie met bevestiging en verplichte reden, zonder harde verwijdering. Archivering is een afzonderlijke markering; historische aanvraag- en verkoopstatussen blijven behouden. Het aanbod en actieve biedrondes stoppen, terwijl een archiefoverzicht de aanvraag bereikbaar houdt. Een lopende afspraak, koopafhandeling of geschil moet eerst worden afgerond. Gewone dealers en operators mogen niet archiveren. Herstellen uit het archief is geen onderdeel van deze opdracht.

## Eigenaarbesluit — 20 november 2026

De volledige dealer- en beheeromgeving gebruikt alleen e-mail en wachtwoord. De eigenaar heeft het verhoogde risico door het ontbreken van een tweede factor expliciet geaccepteerd. De eerdere verplichte TOTP-/`aal2`-keuze en alle daarop gebaseerde MFA-aannames hieronder zijn vervangen; rollen, handmatige garagegoedkeuring, account- en bedrijfsblokkades, actieve lidmaatschappen en eigenaarschap blijven gehandhaafd.

Applicatie en SQL ondersteunen een geldige sessie zonder TOTP. Voor uitrol wordt eerst de nieuwe voorwaartse migratie `202611200001_password_only_portal_access.sql` toegepast en daarna de applicatie gepubliceerd; oude migraties blijven ongewijzigd. Lokale MFA-configuratie wijzigt hosted Auth niet automatisch en bestaande factorrecords worden niet verwijderd. Vervallen betaal- en simulatoronderdelen blijven buiten gebruik. Dit besluit is geen bewijs van deployment of voltooide controles.

## Vastgelegde keuzes

1. **Eén Next.js-applicatie.** Geen microservices; publieke website, dealerportaal en beheer delen één codebasis.
2. **Vercel-compatibele Next.js-basis.** Cloudflare Workers, Vinext, D1 en R2 zijn uit de actieve code verwijderd.
3. **Supabase als gegevensplatform.** PostgreSQL, Auth en private Storage; SQL-migraties zijn leidend.
4. **Geen extra ORM.** De Supabase-client en gegenereerde databasetypen voorkomen een tweede schemasysteem.
5. **Server én database controleren toegang.** De DAL bewaakt routes; grants, RLS en databasefuncties blijven de definitieve grens.
6. **Handmatige bedrijfsgoedkeuring.** Een registratie is altijd `pending`; alleen een bevoegde admin kan goedkeuren of blokkeren.
7. **Alleen e-mail en wachtwoord voor dealers en beheer.** Dit vervangt sinds 20 november 2026 de eerdere verplichte TOTP-/`aal2`-keuze voor gevoelige rollen. Het ontbreken van een tweede factor is een expliciet geaccepteerd eigenaarsrisico.
8. **Append-only biedingen en auditlog.** Wijzigen of verwijderen wordt geen normale applicatiefunctie.
9. **UTC in opslag, Europe/Amsterdam in presentatie.** Geldbedragen worden gehele eurocenten.
10. **Foutbestendige e-mail.** Domeinhandelingen worden opgeslagen vóór een e-mailpoging; notificaties krijgen een duurzame outbox.
11. **Directe private foto-upload.** De browser uploadt met kort geldige Supabase-machtigingen zodat grote foto’s niet door één Vercel-request hoeven. De server vertrouwt de browserbewerking niet en inspecteert en hercodeert elk bestand vóór afronding.
12. **RDW aan de serverzijde.** Het kenteken gaat via een POST-route naar de officiële RDW-voertuigdataset `m9d7-ebf2` en brandstofdataset `8ys7-d773`; de server herhaalt de controle bij definitieve opslag. Variant en uitvoering komen alleen mee wanneer RDW ze voor het voertuig publiceert. Uitval van de brandstofdataset blokkeert de overige RDW-gegevens niet en volledige RDW-uitval blokkeert handmatige invoer niet.
13. **Geen externe analysetracker.** Alleen start en afronding worden intern als inhoudsloze gebeurtenis geteld.
14. **Tijdelijke en definitieve fotopaden zijn gescheiden.** Een browsermachtiging kan uitsluitend onder `temporary/` schrijven; na inhoudscontrole schrijft de server een hashgebonden bestand onder `applications/` en verwijdert het tijdelijke object zo mogelijk.
15. **Concepttoken is een capability.** Het token wordt server-side met een geheim afgeleid van de willekeurige idempotentiesleutel, alleen aan de browser getoond en uitsluitend gehasht opgeslagen. Daardoor geven gelijktijdige retries hetzelfde token en verbreekt een IP-wijziging de aanvraag niet; het IP-HMAC dient alleen voor misbruiklimieten.
16. **Biedingen via één PostgreSQL-functie.** De functie vergrendelt eerst de biedronde, leest daarna `clock_timestamp()`, bepaalt het bedrijf uit de sessie, controleert publicatie, deadline en globale minimumstap en schrijft bod, hoogste-bodverwijzing, auditlog en outbox in dezelfde transactie.
17. **Biedbedragen zijn zichtbaar, identiteiten niet.** Alle goedgekeurde dealers zien dezelfde bedragen en tijdstippen en kunnen het hoogste bod verhogen. Zij zien niet welk concurrerend bedrijf achter een bod zit; verkopers- en interne gegevens blijven verborgen.
18. **Afhandeling blijft gescheiden.** Het sluiten van een biedronde wijzigt de verkoopstatus niet. Beheer kiest een bod expliciet en doorloopt gecontroleerde stappen naar akkoord en voltooiing.
19. **Materiële wijzigingen trekken aanbod in.** Een wijziging aan kilometerstand, schade, techniek of onderhoud trekt een gepubliceerde listing in en annuleert de ronde. Oude revisies en biedingen blijven onveranderd; herpublicatie maakt een nieuwe revisie en ronde.
20. **Beheer en inkopen gebruiken gescheiden identiteiten.** Nieuwe staff/dealer-overlap wordt database-side geweigerd. Een eventueel bestaand gecombineerd lokaal account kan blijven beheren maar krijgt geen dealerdata of biedrechten.
21. **Commerciële regels zijn versieerbaar en default-off.** Policyversie 2 is uitsluitend `test`, duurt 86400 seconden en gebruikt €100 minimumverhoging bij een actueel hoogste bod onder €10.000 en €150 vanaf €10.000. Kostenbedragen blijven leeg; een policy kan niet `approved` worden zonder expliciete kostenconfiguratie, voorwaardenversie en goedkeuringsactor.
22. **Verkopers gebruiken een wachtwoordloze Supabase-sessie.** De combinatie van onvoorspelbare aanvraagreferentie en overeenkomend e-mailadres mag uitsluitend een magic link voorbereiden. Na de e-mailklik koppelt een databasefunctie de geverifieerde Auth-identiteit aan precies één eigen aanvraag; staff- en dealeridentiteiten worden geweigerd.
23. **Verificatie is een publicatievoorwaarde.** Een database-trigger weigert iedere gepubliceerde listing zonder geverifieerde verkoper, ook wanneer een browser of alternatieve API de beheerinterface probeert te omzeilen.
24. **Een nieuwe ronde duurt exact 24 uur.** De database bepaalt start en einde tijdens dezelfde publicatietransactie; de browser kan geen tijden kiezen of meesturen.
25. **Sluiten reserveert, maar verkoopt niet.** Een idempotente databasefunctie bevriest na de deadline maximaal één hoogste geldig bod in `winner_reservations`. `deal_cases` blijft onaangeraakt totdat een latere, gecontroleerde afspraak- en akkoordroute dit verwerkt.
26. **Verlopen rondes zijn herstelbaar.** Bieden na de deadline wordt altijd door de biedfunctie geweigerd. `close_due_bid_rounds` verwerkt gemiste sluitingen later alsnog in batches; correcte biedgeldigheid hangt dus niet van een scheduler af.
27. **De winnaar stelt de afspraak voor.** De winnaar kan één tot drie toekomstige momenten aanbieden. Alleen de geverifieerde verkoper kan exact een aangeboden moment bevestigen, een alternatief vragen of afwijzen.
28. **Contactvrijgave volgt pas na afspraakbevestiging.** De winnende garage krijgt naam, e-mail, telefoon en postcode pas nadat de verkoper een moment heeft bevestigd; andere dealers krijgen deze gegevens nooit.
29. **Inspectie en prijswijziging zijn aparte feiten.** Een inspectie bewaart kilometerstand, bevindingen, afwijkingen en private foto’s. Een voorgestelde prijswijziging is een nieuw voorstel en past het oorspronkelijke append-only bod niet aan.
30. **Akkoord vereist twee identieke bevestigingen.** Na inspectie en eventuele geaccepteerde prijswijziging bevestigen dealer en verkoper elk hetzelfde voertuig, exacte bedrag en dezelfde voorwaardenversie. Eén bevestiging is onvoldoende.
31. **Fase-4-voorwaarden blijven test-only.** De lokale versie `phase4-concept-v1` mag de workflow aantonen, maar activeert geen betaling en is geen goedgekeurd productiecontract.
32. **Geen automatische tweede winnaar.** Een afwijzing, no-show of vastgelopen vervolgroute maakt een beheertaak; de tweede bieder wordt niet automatisch koper.
33. **Betalingen zitten achter een adapter.** Fase 5 kent alleen de providernaam `simulated` in omgeving `test`. Een toekomstige echte provider krijgt een afzonderlijke adapter en goedkeuringspad; de simulator wordt nooit als operationele provider gepresenteerd.
34. **Historische simulator blijft buiten gebruik.** Het oorspronkelijke sandboxontwerp was default-off en productieverboden. Die beschrijving geeft geen toestemming de vervallen simulator opnieuw te activeren; de eerdere MFA-aanname is vervangen door keuze 7.
35. **Geen verzonnen behandelingskosten.** Zowel de particuliere klant als de garage betaalt de eigen platformkosten rechtstreeks en exclusief aan Thijskooptuauto. De bedragen, btw-behandeling, het verschuldigdheidsmoment en restitutieregels zijn nog niet vastgesteld; daarom gebruikt de testsimulator €0 vergoeding en de blijvende markering `test_unconfigured` en blijven fiscale facturen geblokkeerd.
36. **Providerbericht is de betaalautoriteit.** Een terugkeerpagina of browseractie bewijst geen betaling. Alleen een tijdgebonden HMAC-ondertekend bericht wordt verwerkt, waarna PostgreSQL bedrag, EUR-valuta, ontvanger en toegestane statusvolgorde opnieuw controleert.
37. **Ontvangst, vrijgave en uitbetaling zijn verschillende feiten.** Volledig ontvangen geld krijgt `received_held`; vrijgave vereist dubbele overdrachtsbevestiging en beheercontrole; provideracceptatie en uiteindelijke uitbetaling blijven afzonderlijke events.
38. **Uitbetaling verdwijnt niet bij een geschil.** Een geschil kan een reeds uitbetaalde transactie markeren en een opvolgtaak maken, maar `paid_out_at` blijft als historisch feit staan. Terugbetaling is een afzonderlijk, idempotent proces.
39. **Reconciliatie vergelijkt twee administraties.** Een test-providerbeeld staat in een afgeschermde private tabel en wordt met de lokale administratie vergeleken. Verschillen worden als afzonderlijke reconciliatie-items bewaard; zij worden niet stilzwijgend gecorrigeerd.
40. **Klachten zijn afzonderlijke dossiers.** Een klacht heeft een onvoorspelbare referentie, gekoppelde aanvraag/transactie, tijdlijn, privébewijs en eigen status. De klacht wist of herschrijft geen bod, akkoord, betaling of uitbetaling.
41. **Platformkoper vereist functiescheiding.** Een admin kan een bedrijf expliciet als platformverbonden markeren. Nieuwe klachten over zo’n koper vereisen een geregistreerde beoordeling door één medewerker en afronding door een andere medewerker.
42. **Bewijs blijft private Storage.** Alleen JPEG-afgeleiden zonder bronmetadata worden geregistreerd. De database controleert actor, bestaand object, hashgebonden pad en maximaal acht bewijsstukken.
43. **Geen fictieve fiscale factuur.** Zolang vergoeding, betaler en btw-behandeling niet zijn vastgesteld, zijn documentrecords uitsluitend `test`, `draft_blocked`, €0 en `unconfigured`. Zij staan los van het koopbedrag.
44. **Outboxbezorging is lease-gebaseerd.** Eén service-worker claimt met `FOR UPDATE SKIP LOCKED`; een andere worker kan die lease niet afmaken. Provider-idempotentie voorkomt dubbele verzending bij herstel na een onzekere respons.
45. **Operationele taken zijn default-off.** De interne workerroute vereist een apart servergeheim en `OUTBOX_DELIVERY_ENABLED=true`. Zonder geverifieerde afzender en hostingplanning worden geen achtergrondmails verstuurd.
46. **Lokale herstelproef is synthetisch en geïsoleerd.** Het script weigert niet-lokale Supabase, herstelt naar een tijdelijke database en tijdelijke private buckets, controleert checksums en ruimt die testmiddelen altijd op. Dit vervangt geen productieherstelproef.
47. **Klachten kunnen vanaf de winnaarreservering.** Een winnende garage mag een afspraak- of no-showprobleem melden zonder eerst een betaalorder te maken. De database leidt bedrijf en aanvraag uit de reservering af; een vreemd of geblokkeerd bedrijf wordt geweigerd.
48. **Klachtbewijs vereist autorisatie vóór opslag.** De sessie vraagt eerst via een afgeschermde databasefunctie toegang tot een actief dossier. Registratie onder servicebevoegdheid controleert de actor en actieve status opnieuw onder rijvergrendeling. Een gesloten klacht blijft gesloten en de tweede beoordeling is eenmalig.
49. **Fase 7 is geen automatische vrijgave.** Interne tests en een door Codex uitgevoerde codecontrole vervangen geen externe juridische/providergoedkeuring, onafhankelijke beveiligingsreview of gebruikersproef. Alle blijven expliciete blokkades in `docs/PHASE7.md`.
50. **De eerste hostingstap is uitsluitend Preview.** Node blijft op 22.x; Preview gebruikt een eigen Supabase-project en afzonderlijke geheimen. De build weigert localhost, voorbeeldwaarden, hergebruikte private geheimen, een actieve betaalsimulator en productie zonder de afzonderlijke schakelaar `PRODUCTION_DEPLOYMENT_APPROVED=true`.
51. **Statuscontrole is minimaal en gelaagd.** `/api/health` toont openbaar alleen dat de Next.js-app reageert. Databasecontrole vereist het server-only operationele geheim en geeft geen queryresultaten, foutdetails of configuratie terug.
52. **Cryptografische extensiefuncties zijn expliciet gekwalificeerd.** Hosted Supabase bewaart `gen_random_bytes` in schema `extensions`. De fase-6-migratie gebruikt daarom `extensions.gen_random_bytes`; deze correctie is gemaakt nadat de eerste acceptatiepoging transactioneel was teruggedraaid en voordat migratie 12 ooit remote als toegepast werd geregistreerd.
53. **Uitsluitend expliciet aangewezen platformadmins mogen een gecombineerde admin-/dealeridentiteit gebruiken.** Dit is een per account ingestelde uitzondering via `staff_memberships.can_use_dealer_portal`, uitsluitend mogelijk voor `admin`. De uitzondering vereist een actief bedrijfslidmaatschap en een goedgekeurd, niet-geblokkeerd bedrijf; de eerdere MFA-eis is vervangen door keuze 7. Iedere aangewezen admin handelt alleen namens het eigen gekoppelde bedrijf. Gewone staff- en dealeridentiteiten blijven door triggers gescheiden. Omdat dezelfde sessie ook adminrechten heeft, is dit geen technische functiescheiding; platformaffiliatie, expliciete aanwijzing en auditregistratie blijven daarom verplicht.
54. **Een slechte uitslag wordt niet overschreven maar krijgt een nieuwe ronde.** Alleen bevoegd beheer kan een definitief afgesloten biedronde gemotiveerd opnieuw aanbieden. Oude biedingen en de oude uitslag blijven onveranderlijk bewaard, een nog niet opgevolgde winnaarreservering wordt vrijgegeven en de nieuwe ronde start leeg voor exact 24 uur. Zodra afspraak, koopafhandeling, geschil of een verkoopdossier bestaat, wordt herstart geweigerd.
55. **Er geldt geen maximumaantal aangesloten garages.** Iedere afzonderlijk geregistreerde en goedgekeurde garage kan deelnemen; beveiliging, filters en notificaties mogen geen impliciete limiet van vijf bedrijven introduceren.
56. **Transport is een expliciete keuze in de afhandeling.** Wanneer de transport-/ophaalservice wordt gekozen is het afgesproken tarief €250. Betaler, btw-behandeling, annuleringsregels en het precieze factuurmoment blijven open en daarom wordt dit bedrag nog niet geïnd of gefactureerd.
57. **Dealergoedkeuring staat los van platformaffiliatie.** Goedkeuren geeft toegang als koper; weigeren of blokkeren voorkomt dealerportaaltoegang. Platformaffiliatie is uitsluitend een interne markering voor belangenconflicten en functiescheiding en staat niet meer in de goedkeurflow.
58. **Nieuwe aanbod- en overbodenmeldingen worden duurzaam vastgelegd.** Publicatie maakt per goedgekeurde garage één outboxbericht en een nieuw hoogste bod maakt voor de vorige hoogste garage één overbodenbericht. Externe bezorging blijft afhankelijk van de apart geactiveerde mailworker.

## Veilige tijdelijke keuzes

- npm is de enige package manager.
- De eerste uploadversie accepteert JPEG, PNG en WebP, maximaal 12 bestanden van 10 MB.
- KvK-controle is handmatig; er wordt geen extra commerciële API toegevoegd.
- Het dealerportaal ververst actieve biedingen iedere vijftien seconden en bij terugkeer naar het tabblad. Dit is doelbewuste polling; Supabase Realtime is niet nodig voor correcte biedverwerking.
- Policyversie 2 blijft uitsluitend een testconfiguratie. De werkende veilingtechniek en afgesproken biedstappen activeren geen productiebeleid of livegang.
- Een afspraakreactietermijn van 24 uur is voorlopig een operationeel signaal, geen automatische juridische vervaldatum of koopbinding.
- Fictieve ontvanger-onboarding vraagt geen echte identiteits- of bankgegevens en bewijst niets over provideracceptatie.
- `@supabase/ssr` blijft achter de adapter in `lib/supabase` zodat een toekomstige API-wijziging lokaal blijft.
- `APP_URL` is server-only en verplicht buiten development/test; er is in productie geen stille localhost-terugval voor bevestigingslinks.

## Open vóór livegang

- Juridische rol: inkoper, bemiddelaar of beide.
- Moment van gebondenheid, geldigheidsduur en intrekking van biedingen.
- Exacte platformkosten per klant en garage, btw-/factuurbehandeling, betaalmoment, restitutie en een eventuele minimale openingsbieding. De staffel voor minimumverhogingen is wel vastgesteld.
- Bewaartermijnen en verwijderprocedure per gegevenscategorie.
- Definitief KvK-nummer, juridische bedrijfsidentiteit, privacy- en voorwaardeninhoud. Het vestigingsadres, telefoonnummer en algemene e-mailadres zijn door de ondernemer aangeleverd voor de contactpagina.
- Productiebeheerder(s), gecontroleerd wachtwoord- en bevoegdheidsherstel en functiescheiding.
- Bedrijfsdomein, e-mailafzenders en EU-regio’s voor Supabase en Vercel.

## 1 december 2026 — gerichte biedmeldingen
Op verzoek van de eigenaar worden oude fanoutmeldingen gebundeld en daadwerkelijke verliezen van de hoogste positie direct geprobeerd te bezorgen. De laatste vijf minuten krijgen deelnemers die niet bovenaan staan maximaal één herinnering per ronde; in de laatste tien minuten geen digest. De winnaar krijgt een felicitatie en het winnende bod pas nadat de bestaande databasefunctie een winnaarreservering heeft vastgelegd. Dit is geen definitieve koop. De bestaande wachtrij, privacy- en financiële regels blijven leidend. De vijfminutenplanning is geen garantie voor exact vijf minuten voor sluiting of onmiddellijke inboxbezorging.

## 1 december 2026 — interne melding gewonnen veiling
Naast de felicitatie aan de winnende garage ontvangt Thijs een afzonderlijke operationele overdrachtsmail met voertuiggegevens, vastgelegd winnend bod en contactgegevens van de betrokken verkoper en garage. Gebruik uitsluitend het zakelijke info-adres na controle van de bestaande interne ontvangerconfiguratie, niet alle algemene ontvangers. De foto’s en volledige historie blijven in het beveiligde dossier. Er wordt per vastgelegde winnaar en ronde eenmaal een interne melding afgeleid uit de bestaande duurzame bronmelding; geen automatische koop of factuur. Geen nieuwe betaalde diensten of databasefuncties.

## 1 december 2026 — openbare verkoopteller en urenregistratie
De eigenaar geeft een historische startstand van 4.292 verkochte auto's en 15 jaar ervaring op. Deze bedrijfsclaims zijn niet zelfstandig geaudit. De teller toont die startstand op 1 december 2026 om 11:28 Nederlandse tijd en telt wekelijks uitsluitend aanvragen met een daadwerkelijk door beheer vastgelegd `sold_at` na de start en uiterlijk op de verstreken weekgrens bij. Geen willekeurige ophoging of gefingeerde verkopen; nul werkelijke verkopen betekent geen stijging, meer dan zeven worden niet weggelaten. De telling is een gedateerde momentopname, geen bevestiging van een specifieke verkoop. De mechanische flapanimatie eindigt steeds op een heel cijfer en respecteert verminderde beweging. De blijvende urenregistratie bevat schattingen, geen gemeten tijd, en rekent per wijziging de helft van een normale ervaren ontwikkelaarstijd.

## 1 december 2026 — mobiele USP-balk en taalkeuze
De taalkeuze neemt eigen ruimte in en ligt niet meer als overlay op de voordelen. Onder 1280 px schuift de native scrollviewport geleidelijk van het eerste naar het laatste voordeel, houdt kort stil en begint opnieuw. Handmatig scrollen blijft mogelijk; aanraken pauzeert de automatische beweging, toetsenbordfocus en hover houden deze tijdelijk tegen, en er is een expliciete pauze-/hervatknop. Bij verminderde beweging blijft de balk handmatig scrollbaar. De bestaande, nog niet beschikbare vertalingen blijven uitgeschakeld. Geen nieuwe tracking of databasewijzigingen.

## 1 december 2026 — klassieke kilometerteller, gecentreerde voordelen en urenfactor
Onder 1280 px staat telkens één USP gecentreerd in de beschikbare ruimte naast de taalkeuze. Deze wisselt elke vier seconden; handmatig volgende, swipe, pauzeren en verminderde beweging blijven ondersteund. Desktop toont vier voordelen tegelijk. De verkoopteller gebruikt minimaal zes cijferwielen (004292 bij de start), met een lichte eenhedenrol rechts zoals op een klassieke kilometerteller en verticale rolbeweging in plaats van flappen. De zichtbare bijtekst verdwijnt en de titel luidt 'Auto’s verkocht – ben jij de volgende?'; de peildatum blijft beschikbaar in het title-attribuut. Werkelijke verkoopregistraties blijven de bron, zonder verzonnen aantallen. De urenfactor wordt voor bestaande en nieuwe schattingen een tiende in plaats van de helft.

## 1 december 2026 — vereenvoudigde USP-bediening en homepage-intro
Op verzoek vervalt de zichtbare play-/pauzeknop. De volgende-knop en swipe blijven beschikbaar; handmatige bediening stopt automatisch wisselen tot de volgende paginalaad, zodat ook zonder een afzonderlijke pauzeknop rustig lezen mogelijk blijft. Verminderde beweging blijft gerespecteerd. De eerder aangevraagde hero-titel wordt 'Benieuwd wat uw auto oplevert?'. De begeleidende tekst vermeldt een vrijblijvend bod bij interesse, omdat een aanvraag geen bod garandeert.

## 1 december 2026 — mobiele USP-balk zonder zichtbare bediening
Verwijder de volgende-knop en mobiele verticale scheidingslijn naast de taalkeuze volledig uit de gedeelde headerweergave. Eén USP wisselt automatisch om de vier seconden; swipe en pijltjestoetsen blijven mogelijk en stoppen autoplay bij handmatige navigatie. De taalkeuzepijl zelf blijft als bediening van het taalmenu bestaan. Desktop behoudt de bestaande vier voordelen en scheidingslijnen. De tellercijfers zijn op telefoons circa 40% groter en vetter zonder de rolgeometrie of werkelijke verkooptelling te veranderen.

## 3 december 2026 — Google Tag Manager centraal laden

Gebruik de door de eigenaar opgegeven URL en container `GTM-M92M58DD` via `next/script` in `app/layout.tsx`. De kleine inline-initialisatie draait vóór interactie, waarna de externe tagmanager na de eerste paginahydratatie asynchroon laadt. Daarmee geldt dezelfde integratie voor alle normale Next-pagina's en blijft de container één keer aanwezig tijdens clientnavigatie. Er wordt geen tweede, los GA4-script of eigen pageview-event toegevoegd; de gepubliceerde GTM-configuratie bepaalt welke tags en gebeurtenissen actief zijn. De afzonderlijke beveiligde HTML-respons voor auth-bevestigingen blijft buiten deze layout.

## 3 december 2026 — titel op hoofdhoogte en teller per drie dagen

De eigenaar vraagt na het inkorten van de foto om de titel ongeveer op Thijs zijn hoofdhoogte te laten beginnen. De desktop-bovenruimte is daarom 17vw en de onderruimte 24px; de foto blijft bovenaan verankerd. Het blok blijft in de normale documentstroom zodat formulier en voordelen op smallere desktops niet worden afgeknipt.

Het nieuwe expliciete verzoek vervangt de wekelijkse tellerkeuze van 1 december: vanaf 3 december 2026 om 00:00 Nederlandse tijd geldt ieder derde lokale middernacht een verhoging van één tot drie. De gedeelde reeks 1, 3, 2, 2, 1, 3 herhaalt zich; alle verstreken perioden worden berekend vanaf dezelfde vaste startdatum. Browserverversingen, sessies en deployments maken geen nieuwe verhoging. De eerste stap is 6 december 2026 om 00:00 Europe/Amsterdam. Zomer- en wintertijd volgen de lokale kalenderdatum.

De weergegeven stand is de historische 4.292 plus de automatische verhogingen plus daadwerkelijk geregistreerde verkopen sinds de oorspronkelijke peildatum, tot en met de laatste rapportagegrens. Het automatische deel is een presentatiekeuze van de eigenaar en vormt geen registratie van een specifieke verkoop. Het gaat niet de database in. Bij API-uitval kan de browser het tijdgebonden deel bijwerken op basis van het laatst ontvangen echte aggregaat, zonder dat deel dubbel op te tellen. De bestaande vijftienminutenverversing en herladen bij terugkeer naar de tab blijven in gebruik.

## 3 december 2026 — vrijstaande illustratie aan het kentekenblok

De eigenaar vraagt de aangeleverde Piet-illustratie uit te knippen en op het witte kentekenblok te plaatsen, met uitzondering van mobiel. De transparante lokale WebP steekt aan de rechterrand naar buiten; een absolute positie voorkomt verschuiving van titel, formulier of vervolgcontent. Het detail gebruikt dezelfde desktopgrens van 1280 pixels als de hero, zodat het op kleinere schermen geen extra ruimte inneemt. Lege alttekst, aria-hidden en pointer-events-none houden het uitsluitend decoratief en laten alle formulierbediening vrij.

## 3 december 2026 — kentekenkaart over de fotorand

Na verduidelijking van de feedback geeft de eigenaar opdracht de besproken overlap toe te passen: een iets grotere witte titel vlak boven een groter kentekenblok, waarbij het formulier de onderrand van de foto doorbreekt. Vanaf 1280 pixels deelt de titel een gridrij met de foto; de kaart staat in de volgende rij met 96 pixels negatieve bovenmarge en de voordelen volgen op wit. De titel eindigt 24 pixels boven de kaart. Dit vervangt voor desktop de eerdere positie op hoofdhoogte met 17vw bovenruimte; de foto houdt zijn bestaande minimumhoogte van 44vw en bovenverankering.

De kaart blijft in de normale documentstroom. Er is één kentekenformulier en één set veld-ID's; foutmeldingen kunnen vervolgcontent omlaag duwen. De Piet blijft aan de kaart gekoppeld en alleen op desktop zichtbaar. De mobiele en tabletindeling, formulierlogica en inhoud veranderen niet.

## 3 december 2026 — kentekenblok direct zichtbaar op desktop

De eigenaar vraagt na de overlapwijziging om de foto boven en onder in te korten, het formulier bij de eerste paginalaad volledig te tonen en Thijs plus de auto heel te houden. De desktopfotohoogte volgt daarom `clamp(18rem, min(36vw, 100svh - 20rem), 42.5rem)` in plaats van 44vw. De ruimte van 20rem houdt rekening met navigatie, de onderzijde van het kentekenblok en de voordelen; de minimale hoogte bewaart ruimte voor de kop op zeer lage vensters.

De foto staat rechts, met een maximale breedte van 2,9 keer de fotohoogte en een verticale positie op 90%. Dit snijdt vooral dak en vloer weg, zonder links of rechts in de auto te snijden. De breedtebegrenzing voorkomt dat object-cover op brede, lage schermen Thijs zijn hoofd of schoenen afsnijdt. De verlooplaag zit binnen dezelfde fotolaag en sluit links volledig donker aan op de achtergrond. De kop schaalt met de schermhoogte van 52 tot maximaal 72 pixels. Het formulier blijft in normale flow en de bestaande mobiele/tabletweergave blijft behouden.

## 4 december 2026 — Pietje kijkt op mobiel omhoog over de kaart

De eigenaar vraagt een opnieuw getekende mobiele pose die van onder naar boven achter de witte balk vandaan komt. De nieuwe variant is met de ingebouwde beeldgeneratie getekend op basis van `public/seasonal-piet.webp`. De ontwerpbrief behoudt het herkenbare gezicht, paarse muts, gouden rand en gele veer, witte kraag en zwarte handschoenen, maar toont het hoofd rechtop met twee handen op dezelfde horizontale kaartrand. Het resultaat heeft echte transparantie en bevat geen getekende witte balk; `public/seasonal-piet-mobile.webp` is de geoptimaliseerde versie van 512 × 482 pixels.

Alleen onder 640 pixels staat de nieuwe illustratie in een vlak van maximaal 128 × 88 pixels, rechtsboven op de kaart. De mobiele bovenmarge is 96 pixels, zodat het figuurtje maximaal 80 pixels boven de kaart uitsteekt en minimaal 16 pixels vrij blijft tot de titel. De handen komen maximaal 8 pixels over de rand; het formulierlabel begint op 16 pixels binnen de kaart. De verhouding van de afbeelding blijft behouden. De vaste illustratieruimte en clipping voorkomen verschuivingen of overlap met de bediening tijdens het omhoogkomen.

De opkomst duurt eenmaal 700 milliseconden met een korte vertraging; `prefers-reduced-motion` schakelt die beweging uit. Lege alt-tekst, `aria-hidden` en `pointer-events: none` maken het element uitsluitend decoratief. De tabletindeling, desktopillustratie, formulierlogica en bestaande fotouitsnede veranderen niet.

De eigenaar vraagt vervolgens om het mobiele Pietje 15% groter te tonen. Beide afmetingen van de wrapper zijn exact met 1,15 vermenigvuldigd: 147,2 × 101,2 pixels. Met behoud van de beeldverhouding is de zichtbare illustratie circa 107,5 pixels breed; `sizes` is daarom 108 pixels. De mobiele kaartmarge stijgt van 96 naar 109,2 pixels om de bestaande 16 pixels vrije ruimte tot de titel te bewaren. De handen blijven maximaal 8 pixels over de kaartrand komen.

## 4 december 2026 — maskers volgen de echte kaartrand

De eigenaar meldt dat de mobiele opkomst verkeerd wordt gemaskeerd en vraagt dezelfde animatie voor desktop. De eerdere mobiele overflow-grens lag 8 pixels onder de bovenrand, waardoor tijdens de beweging een rechte strook door handen en kraag vóór de witte kaart zichtbaar was. De achterlaag eindigt nu exact op de kaartrand. Alleen de handschoenen mogen via een aparte voorlaag en transparante SVG-maskers over de kaart komen; de voorlaag krijgt geen afsnijlijn door de vingers. Het masker en het beeld delen dezelfde verhouding en objectpositie, ook bij de horizontale lege ruimte van de mobiele afbeelding.

Een gedeelde decoratieve component bevat beide lagen, met dezelfde transformatie. Op mobiel beweegt het beeld omhoog; op desktop naar rechts vanuit de kaart. De handen blijven onzichtbaar gedurende de eerste 72% en komen pas zacht in wanneer de beweging vrijwel op de eindpositie is. Zo verschijnt tijdens het omhoogkomen geen stuk gezicht, muts of kraag vóór de witte balk. De vaste handlaaggrens op de kaart voorkomt dubbele beeldranden buiten de kaart. De bestaande mobiele maat van 147,2 × 101,2 pixels en desktopmaat van 160 × 154,25 pixels blijven behouden.

De animatie start via `Image.onLoad` nadat het hoofdbeeld is geladen. Beide kopieën delen dezelfde afbeeldings-URL; de browser kan deze hergebruiken. De totale beweging duurt eenmaal 700 milliseconden na 160 milliseconden vertraging. Reduced motion toont direct de eindpositie. Alle illustratielagen blijven niet-interactief en verborgen voor hulptechnologie. De mobiele maskercorrectie telt niet opnieuw mee in de uren; alleen de nieuw gevraagde desktopopkomst wordt geregistreerd.

## 8 december 2026 — zonnige panoramaheader voor contact

De eigenaar vraagt de aangeleverde foto breder te maken, een zomerse dag te tonen, het Bongersbord te verwijderen en het kenteken leeg te maken, en het resultaat op de contactpagina te plaatsen. Gebruik hiervoor één geoptimaliseerde lokale WebP met Next Image. De fotoband staat direct onder de navigatie; de bestaande tekst staat eronder op wit voor leesbaarheid zonder Thijs of de auto te bedekken. Een optionele `heroImage`-prop houdt de andere openbare pagina's ongewijzigd. De mobiele uitsnede gebruikt 16:9 en een horizontaal focuspunt op 60%; vanaf 640 pixels blijft de volledige 3:1-verhouding behouden.

De eigenaar vraagt aansluitend de header te verwijderen. Dit betreft de zojuist toegevoegde fotoheader van de contactpagina. Verwijder daarom uitsluitend de `heroImage`-prop op `/contact`, zodat de oorspronkelijke tekstheader terugkeert. De algemene navigatie blijft behouden, evenals de gegenereerde afbeelding en de optionele fotobandondersteuning voor eventueel later hergebruik. Deze kleine revisie valt binnen dezelfde urenregel, zonder extra uren.

## 9 december 2026 — betrouwbare aanvraagmeting en oude openbare routes

De eigenaar vraagt de bevindingen uit de Analyticscontrole uit te voeren. Een taxatie telt als `generate_lead` nadat de bestaande aanvraag-API bevestigt dat de aanvraag is opgeslagen; ook de reeds afgeronde idempotente retry gebruikt hetzelfde succespad. Dealerregistratie telt pas nadat `register_company` een bedrijfs-ID heeft teruggegeven. De server geeft daarvoor uitsluitend een willekeurig succesbewijs aan het formulier terug. Bezoek aan een bedank- of wachtpagina is geen conversietrigger.

De bestaande Google-tag blijft de enige transportlaag. De nieuwe gebeurtenissen richten zich met `send_to` op de gecontroleerde bestemming `G-28J293WH3D`, zonder tweede loader, configuratie of pageview. Een ontbrekende of falende tag mag een geslaagde aanvraag niet blokkeren. Lokale ontdubbeling per poging beperkt herhaalde signalen in dezelfde browser, maar is geen servergarantie voor exact één ontvangen Analyticsgebeurtenis. Alleen de twee productiedomeinen mogen deze gebeurtenissen verzenden.

Gebeurtenisparameters bevatten uitsluitend vaste categorieën en stapnummers. De nieuwe gebeurtenissen gebruiken een vaste formulier-URL zonder querystring en hoogstens de herkomst-origin. Kentekens, contactgegevens, referenties, bedrijfs-ID's en vrije foutteksten worden niet meegestuurd. Deze beperking verandert de bestaande automatisch gemeten gebeurtenissen niet. Zie `docs/ANALYTICS.md` voor het volledige meetcontract, de interpretatie van bereikte formulierstappen en de nog te controleren instellingen in GA4.

De oude openbare routes `/home` en `/auto-verkopen-als-particulier` krijgen permanente 308-doorverwijzingen naar respectievelijk `/` en `/hoe-werkt-het`. Voormalige feedroutes krijgen geen ongerelateerde bestemming. Er zijn geen wijzigingen aan database, RLS of productie-authenticatie.

Op 10 december zijn twee oude sitelinks uit Google toegevoegd aan de permanente redirects. `/wat-is-de-dagwaarde-van-uw-auto` gaat naar het actuele taxatieformulier op `/auto-aanmelden`. `/auto-verkopen-aan-een-opkoper` gaat naar `/hoe-werkt-het`, waar het huidige verkoopproces met deelnemende garages wordt uitgelegd.

Validatie onder Node 22: lint, typecheck, productiebuild en alle 643 tests slagen. Drie verouderde auth-tests zijn aangepast aan de al bestaande afwijzing van de verwijderde verkoperactivatieflow; de tests blijven afwijzing vóór tokenverificatie en mutaties afdwingen. De fotoverwerking heeft negen geslaagde gerichte tests. Databasetests zijn overgeslagen omdat Docker ontbreekt. Na geslaagde publicatie is de Chrome-flow met fictieve gegevens tot de bevestigingsstap gecontroleerd, inclusief fotoverwerking. Tag Assistant bevestigt de verzending van de nieuwe start- en stapmetingen. Historische productieaantallen zijn daarna geaggregeerd en alleen-lezen vergeleken; de uitkomsten blijven in het private analyserapport. Een echte Safari-/iOS-apparaattest ontbreekt. De GA4-beheerinstellingen zijn door een rechtenmelding niet verifieerbaar en gelden niet als afgerond.

## 17 december 2026 · Inkoop uit faillissementen

De tracker gebruikt de gedocumenteerde API van Faillissement.app pas na expliciete configuratie. De gratis CIR-webservice kent een doelbinding. Voor dit gebruik moet de gekozen bron de verwerking specifiek toestaan. De zakelijke licentie, tarieven en eventuele beperkingen worden vooraf gecontroleerd. De handmatige invoer werkt afzonderlijk voor rechtmatig verkregen informatie.

De acht prioriteitsbranches worden herkend via SBI of tekst. Ook een bedrijf daarbuiten kan relevant zijn als een verslag voertuigen vermeldt. Een indicatie blijft gescheiden van een door beheer onderbouwd eigendomsoordeel. De nieuwe biedhistorie is een intern logboek en heeft geen koppeling met de dealerveilingen of de betaalstroom. Alleen de beheerder kan vastleggen dat Thijs op de opkoperslijst van een curator staat.

Geveild.com is de standaardbron voor de Nederlandse meldingen. Het portaal vermeldt de bron met link en maakt onderscheid tussen een uitspraak en een veiling. De selectie op naam en rubriek is indicatief. Een dossier ontstaat pas bij Volgen. Bij het ontbreken van de curator vult beheer die zelf aan. De gratis bron geeft geen garantie dat alle Nederlandse faillissementen zijn opgenomen. De andere import en dagmail blijven opties.

Een voertuigkavel kan een lopende veiling uit elke hoofdrubriek laten meetellen. Eén melding per veiling en datum blijft het uitgangspunt. De gratis feed levert geen volledige kavelinventaris. Het portaal koppelt daarom losse kavellinks aan een specifieke veiling en herkent modellen uit de titel in de link.

## 22 december 2026 – Eenmalige overstap bij Foto’s

Een QR-code brengt de verkoper vanaf desktop rechtstreeks naar stap 4 op een ander apparaat. De code verschijnt bij een groot scherm met een nauwkeurige aanwijzer en hover, met uitsluiting van bekende telefoons en tablets. Een hervat formulier toont geen nieuwe code. De overdracht duurt maximaal 15 minuten en bewaart de bewerkbare voertuigvelden, opties en antwoorden over de staat. Dezelfde aanvraagsleutel voorkomt een tweede aanvraag. Contactgegevens, akkoord, ruwe RDW-brongegevens en fotobestanden gaan niet mee. De reguliere foto-upload en eindcontrole blijven leidend. Bij een storing kan de verkoper op de computer doorgaan.

## 22 december 2026 – Eén cameraverbinding voor de hele fotoreeks

De fotostap herkent mobiele apparaten en tablets, ook een iPad met trackpad. De verkoper opent zelf de camera. Elke opname gaat na een korte bevestiging door naar de volgende ontbrekende hoek. Opnieuw maken vervangt alleen de gekozen foto. Dezelfde zes illustraties en hoeknamen worden op desktop en mobiel gebruikt. Galerijfoto’s vullen de reeks aan. Een vervangende galerijfoto behoudt de oorspronkelijke hoek.

Een onderbroken sessie hervat binnen het open formulier bij de eerste ontbrekende hoek. Voor de aanvraag blijven minimaal één en maximaal twaalf foto’s gelden. De bestaande losse camera en galerij zijn beschikbaar als de browser de begeleide camera niet ondersteunt of de gebruiker toegang weigert.


## Fotostap volgens mobiel voorbeeld — 22 december 2026
Stap 4 gebruikt een gedeeld blauw fotokeuzepaneel met twee knoppen, privacytekst en selectieteller op mobiel en desktop. De begeleide camera, galerij, vervangfuncties en desktopvoorbeelden blijven behouden. De losse camera staat onder een uitklapbare hulpoptie. De bestaande limiet van 12 foto’s blijft gelden.

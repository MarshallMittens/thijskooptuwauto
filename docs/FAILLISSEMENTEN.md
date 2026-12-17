# Faillissementen in beheer

## Dagelijks gebruik

1. Ga als beheerder naar **Beheer → Faillissementen → Meldingen**. Kies **Voertuigveilingen** voor lopende veilingen in de voertuigrubriek én gemengde veilingen met een gekoppelde voertuigkavel. Zoek op plaats, bedrijf of herkend model. **Kansrijk** toont ook uitspraken die op basis van de bedrijfsnaam of rubriek bij de inkoop passen.
2. Bekijk via **Veiling** of **Bron** de melding bij [Geveild.com](https://geveild.com/faillissementen/). Controleer de kavels en de exacte sluitingstijd bij het veilinghuis. Het kavelgetal telt alle soorten goederen. Bij een uitspraak kan een veiling nog ontbreken.
3. Kies **Volgen** om één bedrijf in **Mijn dossiers** te bewaren. Een tweede klik opent hetzelfde dossier. Vul het officiële nummer en de uitspraakdatum aan als je ze hebt gecontroleerd. Bevestigde waarden kun je daarna niet meer overschrijven. Maak via **Curatoren** een nieuw contact en koppel dit aan het dossier. Bij **Zelf een verslag controleren** kun je in de browser een toegestane passage op voertuigtermen controleren.
4. Noteer in de beoordeling wie heeft bevestigd welke voertuigen tot de boedel behoren, wanneer dat gebeurde en of de curator ze mag verkopen. Sla de verkooplink en een opvolgdatum op. Een vermelding kan ook betrekking hebben op lease of een afgelopen verkoop.
5. Leg onder **Contact en biedingen** elk gesprek, elke e-mail of elk uitgebracht bod apart vast. Een bod vereist een open dossier, onderbouwing en eigendom of gemengd bezit. Noteer bij een gemengd wagenpark precies welke eigen voertuigen het bod betreft. Een klik verstuurt geen bericht en brengt geen bod uit.
6. Houd per curator het kantoor en de status van de opkoperslijst bij. Kies **Op de opkoperslijst** na bevestiging. Respecteer **Geen contact gewenst**. De lijst koppelt dossiers aan de curator via de broncode of handmatige selectie, nooit uitsluitend op basis van de naam. Een handmatig gekozen curator blijft staan. Kies **Nog onbekend** om latere bronaanvulling weer mogelijk te maken.
7. Voeg een eigen dossier toe met het officiële insolventienummer, bijvoorbeeld F.00/26/123. Gebruik alleen toegestane gegevens van rechtspersonen. Een meegegeven verslagtekst wordt eenmalig geanalyseerd. De tekst gaat niet naar een externe AI-dienst en wordt niet opgeslagen. Een bestaand handmatig dossier houdt zijn eigen herkomst en wordt niet stilzwijgend vervangen bij een nummerovereenkomst.

## Voertuigen in een gemengde veiling

De bron levert één hoofdrubriek en het totale aantal kavels. Een bus kan dus onder magazijninventaris vallen. **Voertuigveilingen** en de dagmail gebruiken dezelfde aanvullende controle. Een geldige voertuigkavel telt alleen mee bij de juiste bedrijfslink en veilingdatum zolang de veiling loopt. Ook met meerdere voertuigen telt een veiling één keer. Een gekoppeld model is rechtstreeks aanklikbaar.

Zie je zelf een voertuig bij **Lopende veilingen**? Kies **Voertuigkavel toevoegen**, plak de rechtstreekse kavellink van Geveild.com of Troostwijk en controleer het bedrijf, de datum en het voertuig. Bevestig de koppeling. Via **Voertuigkavels beheren** kun je een onjuiste link verbergen en een verborgen link opnieuw koppelen. Bij een onbekend model, ontbrekende titelinformatie of een andere aanbieder kan de herkenning tekortschieten.

De website herkent voertuigen aan de titel in de kavellink en sluit onder meer onderdelen, speelgoed en machines uit. De gratis feed bevat geen volledige kavellijst. Geveild.com staat [gebruik van de feed](https://geveild.com/voor-curatoren/) en [losse bronvermeldingen](https://geveild.com/voorwaarden/) toe. De site leest geen detailpagina’s stelselmatig uit.

## Gratis bron

De [JSON-feed van Geveild.com](https://geveild.com/faillissementen/feed/?format=json) levert een beperkte selectie, zonder sleutel of abonnement. De bronvermelding en links blijven zichtbaar. Alleen Nederlandse meldingen worden getoond. De feed kan tussen twee controles veranderen en levert geen volledig register, zaaknummer, curator, verslag of bewijs van eigendom. Verifieer dat het gaat om een relevant bedrijf. Bewaar uitsluitend zakelijke informatie die je voor dit doel mag gebruiken. Vul ontbrekende gegevens in via toegestane bronnen. Er is geen automatische benadering van bedrijven of curatoren.

Bij openen en vernieuwen vraagt de server de bron opnieuw op. Een veiling met een verstreken datum verdwijnt uit de actieve selectie. De eerste sortering is op de eerstvolgende veilingdatum, daarna komen de nieuwste uitspraken. Ook vervoer, logistiek en voertuigcategorieën zijn aanwijzingen voor mogelijke voertuigen. Een veilingdatum wordt nooit als uitspraakdatum ingevuld.

## Interpretatie van dossiers

Koeriers, installatie, bouw en autoverhuur krijgen vijf sterren. Schoonmaak, beveiliging, hoveniers en thuiszorg krijgen vier sterren. De score ordent de lijst en is geen kanspercentage. Een branche levert 20 of 25 punten op, een voertuigvermelding 35 extra, een aanwijzing voor eigendom of gemengd bezit 15 extra en een verkoopaanwijzing 25 extra. Alleen lease krijgt 10 punten. Een aanwijzing voor afwezigheid of eerdere verkoop verlaagt de score naar nul. Onderzoek altijd de context. Een ontkenning, onvolledig verslag of verkeerde SBI-code kan de indeling beïnvloeden.

De optionele koppeling met Faillissement.app betreft gepubliceerde Nederlandse F-zaken met herkenbare rechtspersoon. Natuurlijke personen, eenmanszaken, personenvennootschappen, surseances en niet-openbare aanvragen vallen erbuiten. De bron levert geen garantie van volledigheid. De koppeling leest het recentste beschikbare verslag per gewijzigd dossier. Bij meerdere verslagen tussen controles kunnen oudere vermeldingen ontbreken. De verkoopindicatie volgt uit de tekst. Een losse veiling zonder vermelding wordt niet automatisch gekoppeld.

## Ingebruikname

De preview vereist een adminsessie en toont de openbare feed met fictieve, alleen-lezen dossiers. De productieomgeving gebruikt de gratis bron standaard. Pas de migratie `20261217094653_insolvency_tracker.sql` voor de applicatie-update toe. Test met fictieve gegevens, inclusief weigering voor dealers, operators en geblokkeerde admins. Gebruik `INSOLVENCY_PREVIEW_DB=true` uitsluitend voor een apart testproject.

Een extra import is optioneel. Controleer vóór activering de toegestane doeleinden en de kosten van de leverancier. Gebruik geen directe CIR-import voor acquisitie. Raadpleeg [de CIR-voorwaarden](https://www.rechtspraak.nl/registers/voorwaarden-voor-gebruik-cir), [de API-voorwaarden](https://faillissement.app/voorwaarden), [de tarieven](https://faillissement.app/ontwikkelaars) en [de technische documentatie](https://faillissement.app/ontwikkelaars/docs).

| Servervariabele | Werking |
| --- | --- |
| `CRON_SECRET` | Minimaal 32 tekens. Vercel geeft dit door als Bearer-token. Controleer ook bestaande interne taken voordat een gedeeld geheim wordt gewijzigd. |
| `INSOLVENCY_IMPORT_ENABLED` | Alleen `true` met ingestelde sleutel activeert de import buiten Preview. |
| `INSOLVENCY_API_KEY` | Zakelijke sleutel voor cases:read en reports:read. Gebruik de vastgestelde licentie en stel een harde bestedingslimiet in bij de leverancier. |
| `INSOLVENCY_FULL_REPORTS` | Standaard analyse van beschikbare kopjes en bronfragmenten. Alleen `true` met reports:text voor volledige paginatekst. |
| `INSOLVENCY_VEHICLE_ALERTS_ENABLED` | Met `true` krijgt Thijs alleen mail over nieuwe lopende voertuigveilingen. Deze filter heeft voorrang op de brede dagmail. |
| `INSOLVENCY_DIGEST_ENABLED` | Brede dagmail over kansrijke veilingen en relevante dossierwijzigingen. Beide mailopties werken alleen op productie met actieve bezorging, een geldige begindatum en een ingeschakelde ontvanger. |

## Dagtaak en herstel

Vercel plant `GET /api/internal/operations/insolvency` dagelijks om 06.00 UTC, in Nederland doorgaans 07.00 in de winter en 08.00 in de zomer. De taak verwerft een exclusieve lease van 330 seconden. Bij succes vervangt de taak de vorige momentopname van Geveild.com. Deze wordt bij een storing maximaal 48 uur getoond, met een waarschuwing en zonder een nieuw dossier te kunnen aanmaken vanuit die kopie. De eerstvolgende mislukte controle na die termijn verwijdert de oude kopie. Volgen vereist altijd een nieuwe controle van de bron. Gevolgde dossiers blijven apart bewaard.

Voor de optionele extra import kijkt de eerste controle zes dagen terug. Daarna overlapt de controle drie dagen met de vorige geslaagde run. De import controleert registerwijzigingen en doorzoekt recentste verslagen ook voor oudere faillissementen. Per run verwerkt de taak maximaal 500 verslagen met een tijdbudget. Onvoltooide verslagen schuiven mee tot maximaal 30 dagen terug. Controleer na een langere onderbreking of aanvullende handmatige dossiers nodig zijn.

De voertuigmelding gebruikt dezelfde selectie als **Voertuigveilingen**. De dagcontrole bundelt alle nieuwe treffers in één bericht aan info@thijskooptuwauto.nl. De link opent de filter in beheer. Zonder nieuwe treffers blijft de mailbox stil. Een herhaling met dezelfde Geveild-link en veilingdatum telt pas na bevestiging door de maildienst als verwerkt. Een andere veilingdatum kan een nieuwe melding opleveren. De mail bevat alleen aantallen, bronvermelding en een beheerlink. De details, notities en biedingen blijven in beheer.

Bij een fout blijft het laatste succes zichtbaar. Bekijk de beperkte foutcode in insolvency_sync, de rechten van de API-sleutel, het aantal openstaande verslagen en de geplande taak. Controleer bij 429 het krediet en het toegestane tempo. Een handmatige herhaling gebruikt dezelfde beveiligde route met de serverauthenticatie. De geplande taak is uit in de preview. Zet beide mailopties uit en rol opnieuw uit om de dagmail te stoppen.

De dagelijkse opruiming blijft op productie draaien wanneer de import uitstaat. De taak wist technische scansleutels na 35 dagen en via Faillissement.app ingelezen dossiers inclusief historie 170 dagen na de vastgelegde beëindiging. Ongekoppelde broncuratoren zonder aangevulde gegevens of relatiestatus verdwijnen. Controleer eigen invoer, contactvoorkeuren, ontbrekende einddatums en bewaartermijnen afzonderlijk. Houd noodzakelijke administratieve documenten buiten deze tijdelijke tracker.

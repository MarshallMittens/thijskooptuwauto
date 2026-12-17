# Faillissementen in beheer

## Dagelijks gebruik

1. Open **Beheer → Faillissementen** als actieve admin. Bekijk eerst **Mogelijke verkoop** en **Nu opvolgen**. De datum boven een dossier is de uitspraakdatum. De bron kan later worden bijgewerkt.
2. Bekijk de dossierlink en het laatste verslag. Noteer in de beoordeling wie heeft bevestigd welke voertuigen tot de boedel behoren, wanneer dat gebeurde en of de curator ze mag verkopen. Sla de verkooplink en een opvolgdatum op. Een vermelding kan ook betrekking hebben op lease of een afgelopen verkoop.
3. Leg onder **Contact en biedingen** elk gesprek, elke e-mail of elk uitgebracht bod apart vast. Een bod vereist een open dossier, onderbouwing en eigendom of gemengd bezit. Noteer bij een gemengd wagenpark precies welke eigen voertuigen het bod betreft. Een klik verstuurt geen bericht en brengt geen bod uit.
4. Houd per curator het kantoor en de status van de opkoperslijst bij. Kies **Op de opkoperslijst** na bevestiging. Respecteer **Geen contact gewenst**. De lijst koppelt dossiers aan de curator via de broncode of handmatige selectie, nooit uitsluitend op basis van de naam. Een handmatig gekozen curator blijft staan. Kies **Nog onbekend** om latere bronaanvulling weer mogelijk te maken.
5. Voeg een eigen dossier toe met het officiële insolventienummer, bijvoorbeeld F.00/26/123. Gebruik alleen toegestane gegevens van rechtspersonen. Een meegegeven verslagtekst wordt eenmalig geanalyseerd. De tekst gaat niet naar een externe AI-dienst en wordt niet opgeslagen. Een bestaand handmatig dossier houdt zijn eigen herkomst en wordt niet stilzwijgend vervangen bij een nummerovereenkomst.

## Interpretatie

Koeriers, installatie, bouw en autoverhuur krijgen vijf sterren. Schoonmaak, beveiliging, hoveniers en thuiszorg krijgen vier sterren. De score ordent de lijst en is geen kanspercentage. Een branche levert 20 of 25 punten op, een voertuigvermelding 35 extra, een aanwijzing voor eigendom of gemengd bezit 15 extra en een verkoopaanwijzing 25 extra. Alleen lease krijgt 10 punten. Een aanwijzing voor afwezigheid of eerdere verkoop verlaagt de score naar nul. Onderzoek altijd de context. Een ontkenning, onvolledig verslag of verkeerde SBI-code kan de indeling beïnvloeden.

De selectie betreft gepubliceerde Nederlandse F-zaken met herkenbare rechtspersoon. Natuurlijke personen, eenmanszaken, personenvennootschappen, surseances en niet-openbare aanvragen vallen erbuiten. De bron levert geen garantie van volledigheid. De koppeling leest het recentste beschikbare verslag per gewijzigd dossier. Bij meerdere verslagen tussen controles kunnen oudere vermeldingen ontbreken. De verkoopindicatie volgt uit de tekst. Een losse veiling zonder vermelding wordt niet automatisch gekoppeld.

## Ingebruikname

De testbranch activeert niets op productie. Preview vereist een adminsessie en gebruikt standaard alleen leesbare fictieve dossiers. Invoer, automatische controle en mail staan daar uit.

1. Controleer het toegestane doel voor zakelijke inkoop, inclusief de onderliggende bronvoorwaarden en bewaring. Vraag zo nodig schriftelijke bevestiging bij de leverancier. Gebruik geen directe CIR-import voor acquisitie. Een betaalde sleutel alleen garandeert geen gebruiksrecht voor dit doel. Raadpleeg [de CIR-voorwaarden](https://www.rechtspraak.nl/registers/voorwaarden-voor-gebruik-cir), [de API-voorwaarden](https://faillissement.app/voorwaarden), [de tarieven](https://faillissement.app/ontwikkelaars) en [de technische documentatie](https://faillissement.app/ontwikkelaars/docs).
2. Pas de migraties eerst toe op een geïsoleerd Supabase-testproject en voer de pgTAP-suite uit met `npm run test:db`. Alleen als de preview expliciet aan dat testproject gekoppeld is, kan `INSOLVENCY_PREVIEW_DB=true` de lees- en schrijfproef met fictieve dossiers mogelijk maken. Controleer admin, operator, geblokkeerde admin en dealer. Controleer herhaald opslaan, een dubbel verzoek, lease, een beëindiging en de mobiele indeling.
3. Pas na goedkeuring van de uitrol de migratie `202612170001_insolvency_tracker.sql` voor de applicatie-update toe. Laat de bron uit tot de licentie is gecontroleerd. De beheerder kan zonder bron of mail al eigen dossiers, relaties en biedingen registreren.
4. Stel servervariabelen in en rol opnieuw uit. Houd de dagmail uit tot de eerste import, het bereik, de credits en de ontvanger zijn gecontroleerd. Een ontbrekende sleutel kan niet via het dashboard worden ingevuld.

| Servervariabele | Werking |
| --- | --- |
| `CRON_SECRET` | Minimaal 32 tekens. Vercel geeft dit door als Bearer-token. Controleer ook bestaande interne taken voordat een gedeeld geheim wordt gewijzigd. |
| `INSOLVENCY_IMPORT_ENABLED` | Alleen `true` met ingestelde sleutel activeert de import buiten Preview. |
| `INSOLVENCY_API_KEY` | Zakelijke sleutel voor cases:read en reports:read. Gebruik de vastgestelde licentie en stel een harde bestedingslimiet in bij de leverancier. |
| `INSOLVENCY_FULL_REPORTS` | Standaard analyse van beschikbare kopjes en bronfragmenten. Alleen `true` met reports:text voor volledige paginatekst. |
| `INSOLVENCY_DIGEST_ENABLED` | Alleen `true` op productie met actieve bezorging via de bestaande Resend-instellingen, een geldige begindatum en een ingeschakelde ontvanger. |

## Dagtaak en herstel

Vercel plant `GET /api/internal/operations/insolvency` dagelijks om 06.00 UTC, in Nederland doorgaans 07.00 in de winter en 08.00 in de zomer. De taak verwerft een exclusieve lease van 330 seconden. De eerste controle kijkt zes dagen terug. Daarna overlapt de controle drie dagen met de vorige geslaagde run. De import controleert registerwijzigingen en doorzoekt recentste verslagen ook voor oudere faillissementen. Per run verwerkt de taak maximaal 500 verslagen met een tijdbudget. Onvoltooide verslagen schuiven mee tot maximaal 30 dagen terug. Controleer na een langere onderbreking of aanvullende handmatige dossiers nodig zijn.

De dagmail gaat alleen bij relevante, nog niet gemelde imports naar het ingeschakelde interne adres info@thijskooptuwauto.nl in application_alert_recipients. De mail bevat enkel aantallen en een beheerlink. De details, notities en biedingen blijven in beheer. De bestaande configuratie voor bezorging en de begindatum gelden ook hier. De taak gebruikt een idempotentiesleutel per selectie. Na een onduidelijke bezorgstatus en een gewijzigde selectie kan een eerder signaal opnieuw meetellen.

Bij een fout blijft het laatste succes zichtbaar. Bekijk de beperkte foutcode in insolvency_sync, de rechten van de API-sleutel, het aantal openstaande verslagen en de geplande taak. Controleer bij 429 het krediet en het toegestane tempo. Een handmatige herhaling gebruikt dezelfde beveiligde route met de serverauthenticatie. Preview doet nooit een bronaanroep. Stop de import en dagmail door de twee schakelaars uit te zetten en opnieuw uit te rollen.

De dagelijkse opruiming blijft op productie draaien wanneer de import uitstaat. De taak wist technische scansleutels na 35 dagen en ingelezen dossiers inclusief historie 170 dagen na de vastgelegde beëindiging. Ongekoppelde broncuratoren zonder aangevulde gegevens of relatiestatus verdwijnen. Controleer eigen invoer, contactvoorkeuren, ontbrekende einddatums en bewaartermijnen afzonderlijk. Houd noodzakelijke administratieve documenten buiten deze tijdelijke tracker.

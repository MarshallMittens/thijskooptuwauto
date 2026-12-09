# Analytics: aanvragen, registratie en rapportage

## Meetcontract vanaf 9 december 2026

De bestaande Google-tag (`GTM-M92M58DD`) is de enige tagloader. De gebeurtenishelper gebruikt de bestaande `gtag('event', ...)`-functie met `send_to: G-28J293WH3D`. Voeg voor dezelfde events geen tweede GTM-gebeurtenistag toe: dat zou de resultaten dubbel kunnen verzenden.

| Gebeurtenis | Betekenis | Aanvullende vaste parameters |
| --- | --- | --- |
| `taxatie_start` | Eerste daadwerkelijke formulierinteractie of kentekenopvraag | `site_section=publiek` |
| `taxatie_step` | Stap bereikt of gebruikt; eenmaal per stap per aanvraagpoging | `step_number=1..6`, `step_name=kenteken/voertuig/staat/fotos/contact/bevestigen`, `site_section=publiek` |
| `generate_lead` | API bevestigt dat de taxatieaanvraag opgeslagen is | `lead_type=taxatie`, `site_section=publiek` |
| `taxatie_error` | Technische verwerking mislukt | `error_stage=foto_verwerken/upload_voorbereiden/foto_uploaden/aanvraag_opslaan`, `site_section=publiek` |
| `dealer_registration_complete` | Bedrijfsgegevens succesvol opgeslagen via `register_company` | `site_section=dealer` |

Een bereikte stap is geen afgeronde stap. De succesgebeurtenis wordt uitsluitend vanuit de bevestigde succesroute verstuurd. Bezoek, refresh of direct openen van de bedank-/wachtpagina vormt geen nieuwe conversie. De algemene automatisch gemeten `form_start` en `form_submit` omvatten ook andere formulieren en zijn geen vervanging van deze bedrijfsgebeurtenissen.

## Aflevering en ontdubbeling

De poging-ID en de willekeurige registratie-ontvangstbevestiging blijven lokaal. De helper ontdubbelt per gebeurtenis en poging via sessionStorage, met een geheugenfallback wanneer opslag geblokkeerd is. Twee afzonderlijke aanvragen in dezelfde browsersessie kunnen twee leads opleveren. Browsergebeurtenissen blijven afhankelijk van aanwezige tags, toestemming, blockers en netwerk; de opgeslagen aanvragen blijven de bron voor operationele aantallen. De helper garandeert geen precies-eenmaal netwerkaflevering.

Nieuwe hits sturen geen vrije invoer of identificatoren. `page_location` bevat alleen de vaste formulierroute en `page_referrer` alleen een geldige HTTP(S)-origin. De bestaande automatische pageviews en hun URL-configuratie worden door deze helper niet gewijzigd. Alleen `thijskooptuwauto.nl` en `www.thijskooptuwauto.nl` sturen nieuwe bedrijfsgebeurtenissen; ontwikkel- en previewhosts zijn uitgesloten.

## Instellingen die afzonderlijk in GA4 bevestigd moeten worden

1. Markeer `generate_lead` en `dealer_registration_complete` als belangrijke gebeurtenissen. Kies eenmaal per gebeurtenis, zonder verzonnen standaardgeldwaarde. Maak geen tweede regel op basis van een bedankpagina of `form_submit`.
2. Registreer `site_section`, `lead_type`, `step_name` en `error_stage` als aangepaste dimensies op gebeurtenisniveau als deze uitsplitsingen nodig zijn. Gebruik voor stappen eventueel ook `step_number` op gebeurtenisniveau.
3. Maak afzonderlijke rapportvergelijkingen voor publieke website, dealerportaal, beheer en accountpagina's. Bewaar alle data; een permanente uitsluitingsfilter voor alle dealers verwijdert nuttige bedrijfsinformatie.
4. Controleer nieuwe events in Tag Assistant en Realtime/DebugView. Een correct opgeslagen instelling of een queue-aanroep bewijst nog geen ontvangen hit.

Het beheerwerk is pas afgerond nadat de instellingen zichtbaar zijn teruggelezen. Nieuwe dimensies en belangrijke gebeurtenissen herstellen historische conversiedata niet. Een eerdere aanmaakpoging van `generate_lead` kon tijdens de uitvoering niet worden teruggelezen door een rechtenmelding; controleer daarom eerst of deze al bestaat voordat een beheerder opnieuw iets aanmaakt.

## Afzonderlijke analyses op basis van paginapad

Gebruik voor bestaande paginaweergaven het paginapad, omdat `site_section` alleen op de nieuwe bedrijfsgebeurtenissen staat. De rubriek beschrijft de bezochte pagina, niet de identiteit van een persoon.

| Rubriek | Afbakening |
| --- | --- |
| Beheer | Paginapad voldoet aan `^/beheer(/.*)?$` |
| Dealers | Paginapad voldoet aan `^/dealer(/.*)?$` |
| Accounts | Inloggen, registreren inclusief bevestiging, wachtwoordherstel en auth-routes |
| Publieke website | Publieke content en taxatie; beheer-, dealer-, account- en verkopersportaalroutes uitsluiten |

Een gebruiker kan meerdere rubrieken bezoeken. Tel gebruikersaantallen uit verschillende rubrieken daarom niet zomaar bij elkaar op. Een vergelijking van bronnen is pas een conversieanalyse als de relevante succesgebeurtenis betrouwbaar wordt ontvangen.

Een funnel kan `taxatie_start`, de vereiste bereikte stappen en `generate_lead` in de juiste volgorde volgen. Houd rekening met hervatte aanvragen: die kunnen midden in de periode of halverwege de stappen beginnen. Een GA4-funnel op gebruikersniveau is niet hetzelfde als het aantal opgeslagen aanvragen.

## Gerichte verificatie

- Geslaagde versus mislukte opslag; geen succesevent voor validatie- of opslagfouten.
- Dezelfde succesmelding tweemaal en opnieuw importeren/remounten binnen dezelfde tab: één lokale verzending.
- Twee verschillende aanvragen: twee verzendingen.
- Directe bedank-/wachtpagina, refresh en terug/vooruit: geen nieuwe succesgebeurtenis.
- Ontbrekende tag, fout in de tagfunctie en geblokkeerde opslag: bedrijfsproces blijft werken.
- Nieuwe hits bevatten uitsluitend het vaste contract en de opgeschoonde URL-velden.
- Chrome-flow controleren met fictieve gegevens; een werkelijke testaanvraag of registratie kan e-mails activeren en is geen noodzakelijke voorwaarde voor de unitproeven.
- Safari en echte iPhone-/iPad-camera's moeten afzonderlijk op die apparaten worden gecontroleerd. Chrome en nagebootste browserobjecten bewijzen dat niet.

## Officiële documentatie

- [Google-tag installeren](https://developers.google.com/tag-platform/gtagjs)
- [Gebeurtenissen versturen](https://developers.google.com/tag-platform/gtagjs/configure)
- [Gebeurtenissen naar een bestaande bestemming sturen](https://developers.google.com/tag-platform/gtagjs/routing)
- [Belangrijke gebeurtenissen](https://support.google.com/analytics/answer/13128484)
- [Aangepaste dimensies op gebeurtenisniveau](https://support.google.com/analytics/answer/14240153)
- [Rapportvergelijkingen](https://support.google.com/analytics/answer/9269518)

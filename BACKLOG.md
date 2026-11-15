# Backlog — nog te bouwen

Deze punten zijn besproken, maar nog niet gebouwd. Ze worden één voor één
opgepakt; bij elk punt staat wat al beslist is.

## A. Volgen, zoals TV Time of Bingers: gebouwd in 1.2.0

Wat er gebouwd is, staat in [CHANGELOG.md](CHANGELOG.md). Niet gebouwd,
voor later als het nodig blijkt:

- Specials (seizoen 0) staan niet in de lijst met seizoenen.
- Op het tabblad Nieuw een teller met het aantal nieuwe afleveringen.
- Een serie op pauze zetten, zonder ze van je lijst te halen.

## B. Lokale diensten voor andere landen

`LOCAL` in `app.js` heeft nu alleen een regel voor België. Een land toevoegen
is één regel, bijvoorbeeld NPO Start en Videoland voor Nederland.

## C. Pickx

Pickx (Proximus) staat niet bij TMDB. Als extra dienst met een zoeklink,
zoals Play, Streamz en Arte in 1.0.1.

## D. Synchroniseren tussen toestellen

Nu niet gekozen. Mogelijke wegen:

- **Trakt:** volgt ook afleveringen. Vraagt een geheime appsleutel en dus een
  eigen server.
- **Een eigen server.**

Allebei betekenen meer aanvalsoppervlak dan de statische site van nu.
Waarschijnlijk een 2.0.0, want de omvang verandert.

## E. De app ook in het Frans

Gevraagd door Jos op 2026-11-14. Nog niet besproken hoe; dit is een
eerste aanzet.

- **Taal kiezen:** standaard de taal van het toestel (`fr-BE`, `fr-FR` →
  Frans, anders Nederlands), plus een keuze NL/FR die bewaard blijft.
- **Teksten:** alle teksten van de interface op één plek, per taal:
  - de vaste teksten in `index.html`;
  - `MESSAGES` en de andere teksten in `app.js`;
  - de uitleg voor de TMDB-sleutel.

  Ook `lang` op `<html>` en de naam op het beginscherm gaan mee.
- **Gegevens van TMDB:** titels en samenvattingen komen met
  `language=fr-FR` in het Frans terug.
- **Landnamen en datums:** de landnamen via `Intl.DisplayNames(['fr'])`.
- **Diensten:** Auvio en RTL Play zijn voor Franstaligen belangrijker dan
  Play en Streamz. Mogelijk komen in het Frans andere diensten bovenaan, of
  in een andere volgorde.
- **Arte:** linkt nu al naar de Franse site.
- **Vertalen:** de Franse teksten schrijf ik. Iemand die Frans spreekt,
  leest ze best na.
- **Versie:** er komt een taalkeuze bij, dus het tweede cijfer.

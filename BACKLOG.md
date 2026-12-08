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

## E. De app ook in het Frans: gebouwd in 1.5.0

Wat er gebouwd is, staat in [CHANGELOG.md](CHANGELOG.md). Nog te doen:

- Iemand die Frans als moedertaal heeft, leest de teksten na. Ze staan
  allemaal in `i18n.js`, onder `fr`.

# Changelog — Waar kijk ik het?

Een versie staat live op https://struqtor.github.io/waar-kijk-ik-het/ zodra ze
naar `main` gepusht is. Het nummer staat ook onderaan in de app en in het
venster **Mijn diensten**. Zo zie je welke versie je toestel echt draait. De
app op het beginscherm kan de vorige versie nog tonen tot je haar sluit en
opnieuw opent.

## Versieafspraak

Dezelfde regel als bij het U12-scorebord:

| | wanneer | voorbeeld |
|---|---|---|
| **derde cijfer** (1.0.x) | correcties en toevoegingen waarvoor je niets nieuws moet leren | 1.0.1, meer diensten in dezelfde lijst |
| **tweede cijfer** (1.x.0) | een knop komt erbij, verandert of verhuist | 1.1.0, de schakelaar "Hier te zien" |
| **eerste cijfer** (x.0.0) | de omvang verandert; dat beslist Jos | bijvoorbeeld synchroniseren tussen toestellen |

Bij elke versie:

1. `VERSION` in `app.js` en de `?v=` achter `app.css`, `i18n.js`,
   `library.js` en `app.js` in `index.html` krijgen het nieuwe nummer. GitHub Pages bewaart bestanden tot
   10 minuten; met een nieuw nummer haalt de browser ze opnieuw op.
2. Deze changelog krijgt zijn regel **in dezelfde commit** als de
   versieverhoging.
3. Een annotated tag, bijvoorbeeld `git tag -a v1.0.1 -m "Korte omschrijving"`,
   en die tag meepushen.

Wat besproken is maar nog niet gebouwd, staat in [BACKLOG.md](BACKLOG.md).

## 1.5.0 — 2026-12-08

**De app ook in het Frans.** Er komt een taalkeuze bij, dus het tweede cijfer.

- **Nederlands of Français:** de app neemt de taal van je toestel. Is dat geen
  van beide, dan Nederlands. Wisselen kan via de landknop bovenaan ("Land en
  taal") en op het scherm waar je de sleutel invult. De app onthoudt je keuze.
- **In het Frans heet de app "Où regarder ?"**, ook op het beginscherm als je
  ze daar vanuit de Franse versie op zet.
- **Alles gaat mee:** knoppen, meldingen, landnamen, datums, en de titels en
  samenvattingen van TMDB. Heeft TMDB geen Franse tekst bij een aflevering, dan
  toont de app de Engelse en zegt ze dat erbij, net als in het Nederlands.
- **Je lijst:** titels staan bewaard in de taal waarin je ze toevoegde. Na een
  wissel haalt de app ze één keer op in de nieuwe taal, als je ze te zien
  krijgt. Wat je gezien hebt, blijft staan. Een back-up werkt in beide talen.
- **Diensten in België:** in het Frans staan Auvio en RTL Play bovenaan in Mijn
  diensten, en Arte vóór Play en Streamz.
- **Onder de motorkap:** alle teksten staan in `i18n.js`, op de vaste
  Nederlandse teksten in `index.html` na. Een test controleert dat geen enkele
  tekst in een taal ontbreekt.
- De Franse teksten zijn nog niet nagelezen door iemand die Frans als
  moedertaal heeft.

## 1.4.0 — 2026-12-08

**Voor wie?** Er komt een vraag bij Kies voor mij, dus het tweede cijfer.

- **Nieuwe vraag "Voor wie?"** bij Kies voor mij: **Volwassenen**, **Met
  kinderen** of **Maakt niet uit**. Standaard staat ze op Volwassenen, zodat
  je geen My Little Pony of Pokémon meer voorgesteld krijgt. Dat geldt ook
  voor titels op je lijst.
- **Hoe de app dat weet:** uit de Amerikaanse leeftijd bij TMDB (die is het
  vaakst ingevuld) en het genre. Genre alleen volstaat niet: Pokémon staat bij
  TMDB als animatie en actie. Een hoge leeftijd wint van het genre, dus The
  Simpsons en Attack on Titan blijven bij Volwassenen.
- Familiefilms zoals Toy Story vallen onder Met kinderen.
- Kent TMDB geen leeftijd en geen kindergenre, dan telt een titel als voor
  volwassenen. Er kan dus nog eens een kindertitel doorglippen. "Met
  kinderen" is een hulp bij het kiezen, geen kinderslot.

## 1.3.0 — 2026-12-08

**Kies voor mij.** Er komt een tabblad bij, dus het tweede cijfer.

- **Nieuw tabblad "Kies voor mij"**, rechts in de tabbalk. Drie vragen, elk
  met "Maakt niet uit":
  - **Waar heb je zin in?** Lachen, spanning of iets meeslepends. De app
    kijkt naar de genres bij TMDB.
  - **Film of serie?**
  - **Waar kijk je?** In mijn diensten, mijn diensten of gratis, of maakt
    niet uit (dan tellen huren en kopen mee).

  De app onthoudt je antwoorden.
- **Eerst uit Mijn lijst:** een film die je nog niet zag, of een serie met
  een aflevering die je nog niet zag, in willekeurige volgorde. **Iets
  anders** toont de volgende. Past er niets meer uit je lijst, dan stelt de
  app iets nieuws voor: populaire titels bij TMDB die in je land te zien zijn.
  Wie alles gezien heeft, begint opnieuw.
- **Bij een serie** stelt de app altijd de eerste aflevering voor die je nog
  niet zag, ook als je er een oversloeg. Tik erop voor de korte inhoud.
- **Verder volgt nu dezelfde regel.** In 1.2.0 kwam de volgende aflevering na
  de verste die je zag. Wie bij seizoen 3 instapte, krijgt nu dus seizoen 1
  voorgesteld. Zag je die seizoenen al, zet ze dan op **Alles gezien**.
- **Correctie: series waarvan de nummers doortellen.** Bij sommige series
  begint een seizoen bij TMDB niet bij aflevering 1; seizoen 2 van One Piece
  begint bij 62. De app ging in 1.2.0 altijd uit van 1, 2, 3… Daardoor kon
  Verder een verkeerde aflevering tonen, en vinkte **Alles gezien** op een
  dichtgeklapt seizoen nummers af die niet bestaan. Nu haalt de app eerst de
  echte nummers op. Deed je dat in 1.2.0 bij zo'n serie, klap het seizoen dan
  open en tik nog eens op **Alles gezien**.
- **Privacy:** welke diensten je hebt, gaat niet naar TMDB. Voor iets nieuws
  vraagt de app populaire titels op per genre, en controleert ze zelf of een
  titel in jouw diensten zit.
- Play, Streamz en Arte tellen niet mee: TMDB weet niet wat daar staat.

## 1.2.0 — 2026-11-15

**Volgen, zoals TV Time.** Er komen een tabbalk en knoppen bij, dus het
tweede cijfer.

- **Tabbalk onderaan:** Ontdek · Mijn lijst · Verder · Nieuw. Ontdek is het
  zoeken van voorheen. De app onthoudt welk tabblad je laatst open had.
- **Op mijn lijst:** een knop bij elke film en serie. Films hebben ook een
  knop **Gezien**. Een serie van je lijst halen terwijl je al afleveringen zag,
  vraagt eerst of dat mag.
- **Afleveringen afvinken:** bij een serie staan de seizoenen. Je vinkt
  afleveringen een voor een af, of een heel seizoen met **Alles gezien**.
  Afleveringen die nog niet uit zijn, kun je niet aanvinken. Een aflevering
  aanvinken zet de serie meteen op je lijst.
- **Naam en korte inhoud per aflevering:** "Afl. 3: De val". Tik op een
  aflevering voor de korte inhoud en de duur, ook bij Verder en Nieuw. Heeft
  TMDB geen Nederlandse naam of inhoud (bij veel series), dan toont de app de
  Engelse en zegt ze dat erbij.
- **Mijn lijst:** je series, de films die je wilt zien en de films die je zag,
  elk met waar je ze nu kunt kijken.
- **Verder:** per serie de volgende aflevering die al uit is, met de dienst
  waar ze staat. **Gezien** schuift door naar de volgende; **Ongedaan maken**
  zet de laatste stap terug. De volgende aflevering komt na de verste die je
  zag, dus wie bij seizoen 3 instapt, krijgt geen seizoen 1 voorgesteld.
- **Nieuw:** afleveringen van de afgelopen 14 dagen en de eerstvolgende met
  een datum. Die datum is die van de eerste uitzending; een dienst in jouw land
  kan later zijn.
- **Alleen op dit toestel:** je lijst staat in de browser
  (`wkih.library`), niet op een server. Wat TMDB ziet, is hetzelfde als bij
  zoeken: welke titels je met jouw sleutel opvraagt.
- **Back-up:** onderaan Mijn lijst. Op een telefoon via Delen, anders als
  download. Terugzetten voegt samen en wist niets. Het bestand wordt streng
  gecontroleerd: hoogstens 1 MB, alleen bekende velden, id's als geheel getal,
  posterpaden volgens een vast patroon. De rest wordt overgeslagen.
- Safari wist de gegevens van een website die je 7 dagen niet opent. Daarom
  vraagt de app de browser de lijst te bewaren, en raadt een tip aan de app
  vanaf het beginscherm te gebruiken. Die heeft wel een eigen lijst; je brengt
  hem over met een back-up.
- De rekenregels staan apart in `library.js`, met tests:
  `node --test test/*.test.js`.

## 1.1.0 — 2026-10-31

**De filter "Hier te zien".** Er komt een schakelaar bij, dus het tweede
cijfer.

- **Nieuwe schakelaar** onder Alles · Films · Series, met drie standen:
  - **Alles:** zoals voorheen.
  - **Hier te zien:** verbergt titels die in het gekozen land nergens te zien
    zijn. Huren en kopen tellen mee.
  - **In mijn diensten:** toont alleen titels die in een dienst zitten die je
    aanvinkte. Play, Streamz en Arte tellen hier niet mee, want hun aanbod is
    onbekend.

  De keuze blijft bewaard op het toestel.
- Een regel boven de lijst zegt hoeveel titels de filter verbergt, en
  waarom. Heb je bij "In mijn diensten" nog niets aangevinkt, dan zegt ze dat.
- Een titel blijft verborgen zolang zijn aanbod laadt, zodat de lijst niet
  verspringt. Lukt het laden niet, dan blijft de titel zichtbaar met de
  foutmelding.
- **Meer laden:** onderaan haalt een knop de volgende pagina van TMDB op. Na
  het filteren blijven er soms weinig titels over. Een titel die al in de
  lijst staat, komt er geen tweede keer bij.
- **"In jouw abonnement"** telt ook gratis diensten mee die je aanvinkte. TMDB
  zet VRT MAX en VTM GO vaak bij "gratis" of "met reclame", en dan zag je die
  groene markering niet.

## 1.0.1 — 2026-10-31

**Belgische diensten bovenaan, en Play, Streamz en Arte erbij.** Dezelfde
lijst, alleen vollediger, dus het derde cijfer.

- **Mijn diensten** toont in België eerst "Diensten in België": VRT MAX, VTM
  GO, RTL Play, RTBF Auvio, Telenet en Be TV Go. TMDB kende die al, maar ze
  stonden tussen zo'n 70 andere diensten. Daarna volgen de overige diensten.
  Welke diensten bovenaan komen, staat per land in `LOCAL` in `app.js`; voor
  andere landen blijft de volgorde van TMDB.
- **Play** (ex-GoPlay, nu play.tv), **Streamz** en **Arte** staan niet bij
  TMDB en ook niet bij JustWatch. Niemand weet dus welke titels ze hebben. Ze
  staan apart onder "Zonder gegevens bij TMDB". Bij elke titel staat een blok
  "Zelf zoeken bij" met een link die op de site van die dienst zoekt: de
  diensten die je aanvinkte, of alle drie als je er geen aanvinkte.
  - Streamz en Arte krijgen de titel mee in de link.
  - Play laat dat niet toe; die link opent de zoekpagina.
  - Arte heeft geen Nederlandstalige site, dus de link gaat naar de Franse.
  - De app opent alleen links naar deze drie sites, en pas als je erop tikt.
    Er gaat geen verwijzing (referrer) mee.
- Het versienummer staat onderaan de pagina en in het venster Mijn diensten.
- `app.css` en `app.js` worden geladen met `?v=` en het versienummer, zodat een
  nieuwe versie meteen volledig doorkomt.

## 1.0.0 — 2026-10-30

**Eerste release.** De versie zoals ze op 30 oktober live ging. De tag is
achteraf gezet, op de laatste commit van die dag.

- Zoeken op film of serie, of de populaire titels van de week, met de keuze
  Alles, Films of Series.
- Per titel vier banen: Abonnement, Gratis, Huren en Kopen. De gegevens komen
  van JustWatch, via TMDB. In de details staat ook in welke andere landen de
  titel in een abonnement zit.
- Het land komt uit je locatie, op het toestel omgezet met country-coder. Je
  coördinaten worden niet verstuurd of bewaard. Je kunt het land ook zelf
  kiezen.
- **Mijn diensten:** vink je abonnementen aan. Titels daarin krijgen een groene
  markering.
- Werkt als app op het iPhone-beginscherm, met een eigen icoon.
- Vensters sluiten met "Klaar", dat altijd in beeld blijft, of met de
  terugknop.
- De TMDB-sleutel kun je laten invullen door 1Password. Een volledige sleutel
  wordt meteen opgeslagen.

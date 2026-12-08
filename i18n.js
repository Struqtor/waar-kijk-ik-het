'use strict';

// Alle teksten van de app, per taal. Zonder DOM tot de laatste regels, zodat `node --test` het kan testen.
// - TEXT: teksten die app.js zet. Een tekst met een aantal of naam erin is een functie.
// - PAGE: de vaste teksten van index.html (data-t en data-t-attr). Het Nederlands staat in index.html zelf.
// test/i18n.test.js controleert dat geen enkele tekst in een taal ontbreekt.
const I18N = (() => {
  const LANGS = ['nl', 'fr'];
  const LOCALES = {
    nl: { tmdb: 'nl-NL', dates: 'nl-BE' },
    fr: { tmdb: 'fr-FR', dates: 'fr-BE' },
  };

  // Nederlands: alleen 1 is enkelvoud. Frans: ook 0.
  const nl = (n, one, more) => (n === 1 ? one : more);
  const fr = (n, one, more) => (n < 2 ? one : more);

  const TEXT = {
    nl: {
      'app.version': (v) => `Versie ${v}`,

      'lane.sub': 'Abonnement',
      'lane.free': 'Gratis',
      'lane.rent': 'Huren',
      'lane.buy': 'Kopen',
      'at.sub': 'Inbegrepen bij',
      'at.free': 'Gratis bij',
      'at.rent': 'Huren bij',
      'at.buy': 'Kopen bij',

      'source.gps': 'GPS',
      'source.manual': 'Gekozen',
      'source.taal': 'Geschat',

      'error.auth': 'TMDB herkent je sleutel niet. Kopieer het API Read Access Token opnieuw en plak het hieronder.',
      'error.rate': 'TMDB krijgt even te veel verzoeken. Probeer het over een paar seconden opnieuw.',
      'error.offline': 'Geen verbinding met TMDB. Controleer je internetverbinding.',
      'error.http': 'TMDB gaf een fout terug. Probeer het later opnieuw.',

      'list.saveFailed': 'Je lijst kon niet bewaard worden op dit toestel. Maak een back-up via Mijn lijst.',
      'list.full': (max) => `Je lijst is vol: er passen ${max} titels op.`,

      'find.results': (q) => `Resultaten voor “${q}”`,
      'find.popular': 'Populair deze week',
      'find.loading': 'Laden…',
      'find.more': 'Meer laden',
      'find.nothing': (q) => `Niets gevonden voor “${q}”. Probeer een andere spelling of de originele titel.`,
      'find.empty': 'Geen titels gevonden.',
      'find.noServices': 'Je hebt nog geen diensten aangevinkt. Kies ze via Mijn diensten bovenaan.',
      'find.hiddenHere': (n, all, country) => `${n} van ${all} titels verborgen: niet te zien in ${country}.`,
      'find.hiddenMine': (n, all) => `${n} van ${all} titels verborgen: niet in jouw diensten.`,
      'find.tapMore': 'Tik op “Meer laden” voor meer titels.',

      'card.untitled': 'Zonder titel',
      'card.tv': 'Serie',
      'card.movie': 'Film',
      'card.seen': 'Gezien',
      'card.add': 'Op mijn lijst',
      'card.onList': 'Op je lijst',
      'card.onListSeen': (n) => `Op je lijst · ${n} afl. gezien`,
      'card.thisSeries': 'Deze serie',
      'card.confirmRemove': (title, n) => `${title} van je lijst halen? Je ${n} geziene ${nl(n, 'aflevering wordt', 'afleveringen worden')} ook gewist.`,

      'avail.loading': 'Beschikbaarheid laden…',
      'avail.failed': 'Beschikbaarheid kon niet geladen worden.',
      'avail.mine': (names) => `In jouw abonnement: ${names}`,
      'avail.none': (country) => `Niet te zien in ${country}.`,
      'avail.abroad': (n) => `Wel inbegrepen in ${n} ${nl(n, 'ander land', 'andere landen')}.`,
      'avail.links': (country) => `Aanbieders en links in ${country}`,
      'avail.elsewhere': 'In een abonnement in andere landen',
      'avail.allCountries': (n) => `Toon alle ${n} landen`,
      'avail.noInfo': 'Geen extra informatie.',
      'search.at': 'Zelf zoeken bij',
      'search.unknown': 'TMDB weet niet of de titel hier staat.',
      'search.type': (names) => `Bij ${names.join(' en ')} typ je de titel zelf in.`,

      'day.today': 'vandaag',
      'day.tomorrow': 'morgen',
      'day.yesterday': 'gisteren',
      'day.other': (day) => day,

      'ep.withSeason': (s, e, name) => `S${s} · afl. ${e}` + (name ? `: ${name}` : ''),
      'ep.named': (e, name) => `Afl. ${e}: ${name}`,
      'ep.plain': (e) => `Aflevering ${e}`,
      'ep.minutes': (n) => `${n} min`,
      'ep.english': 'in het Engels: TMDB heeft geen Nederlandse tekst',
      'ep.noOverview': 'TMDB heeft nog geen korte inhoud van deze aflevering.',
      'ep.seen': (title) => `Gezien: ${title}`,
      'ep.from': (date) => `vanaf ${date}`,
      'ep.noDate': 'datum onbekend',
      'ep.list': 'Afleveringen',
      'ep.loading': 'Afleveringen laden…',
      'season.loading': 'Seizoenen laden…',
      'season.noneInShow': 'TMDB kent nog geen afleveringen van deze serie.',
      'season.noneInSeason': 'TMDB kent nog geen afleveringen van dit seizoen.',
      'season.title': (n) => `Seizoen ${n}`,
      'season.allSeen': 'Alles gezien',
      'season.notOut': 'nog niet uit',
      'season.confirmUnsee': (n) => `Alle afleveringen van seizoen ${n} weer op “niet gezien” zetten?`,

      'lib.empty': 'Je lijst is nog leeg. Open een film of serie in Ontdek en tik op “Op mijn lijst”.',
      'lib.series': 'Series',
      'lib.toWatch': 'Films die je wilt zien',
      'lib.watched': 'Films die je zag',
      'lib.showWatched': (n) => `Toon ${n} ${nl(n, 'film', 'films')}`,

      'shows.none': 'Je volgt nog geen series. Open een serie in Ontdek en tik op “Op mijn lijst”.',
      'shows.loading': 'Je series laden…',
      'shows.failed': (n) => `${n} ${nl(n, 'serie kon', 'series konden')} niet geladen worden. Probeer het later opnieuw.`,

      'next.started': 'Verder kijken',
      'next.fresh': 'Nog niet begonnen',
      'next.upToDate': 'Je bent helemaal bij.',
      'next.undo': 'Ongedaan maken',
      'next.left': (n) => `Nog ${n} afleveringen die al uit zijn`,
      'next.last': 'De laatste die je nog niet zag',
      'next.failed': 'De volgende aflevering kon niet geladen worden. Tik op Verder om opnieuw te proberen.',
      'next.done': (n) => `Bij ${n} ${nl(n, 'serie', 'series')} ben je helemaal bij. Nieuwe afleveringen zie je bij Nieuw.`,
      'next.waiting': (n) => `${n} ${nl(n, 'serie is', 'series zijn')} nog niet begonnen met uitzenden.`,

      'new.recent': 'Net verschenen',
      'new.upcoming': 'Binnenkort',
      'new.outSince': (day) => `Uit sinds ${day}`,
      'new.appears': (day) => `Verschijnt ${day}`,
      'new.nothing': 'Geen nieuwe afleveringen in de afgelopen 14 dagen, en nog geen datum voor de volgende.',

      'pick.noServices': 'Je hebt nog geen diensten aangevinkt. Kies ze via Mijn diensten bovenaan, of antwoord “Maakt niet uit” bij “Waar kijk je?”.',
      'pick.busy': 'Even kiezen…',
      'pick.restart': 'Dat waren alle titels die passen. De app begint opnieuw.',
      'pick.nothing': 'Niets gevonden dat bij je antwoorden past. Probeer “Maakt niet uit” bij een van de vragen.',
      'pick.fromList': 'Uit je lijst',
      'pick.fresh': 'Nieuw voor jou, populair bij TMDB',

      'backup.json': 'Dit is geen geldig back-upbestand.',
      'backup.format': 'Dit is geen back-up van Waar kijk ik het?.',
      'backup.version': 'Deze back-up komt van een nieuwere versie van de app. Open de app opnieuw en probeer nog eens.',
      'backup.size': 'Deze back-up is te groot.',
      'backup.empty': 'Je lijst is leeg; er is niets om te bewaren.',
      'backup.file': (day) => `waar-kijk-ik-het-${day}.json`,
      'backup.done': (n, name) => `Back-up van ${n} ${nl(n, 'titel', 'titels')}: ${name}.`,
      'backup.shareFailed': 'Delen lukte niet. Probeer het opnieuw.',
      'backup.tooBig': 'Dit bestand is groter dan 1 MB; zo groot is een back-up niet.',
      'backup.unreadable': 'Dit bestand kon niet gelezen worden.',
      'backup.restored': (added, updated, skipped) => `Teruggezet: ${added} nieuw, ${updated} bijgewerkt` + (skipped ? `, ${skipped} overgeslagen` : '') + '. Er is niets gewist.',

      'country.noData': (country) => `TMDB heeft geen streaminggegevens voor ${country}. Kies een ander land via de landknop bovenaan.`,
      'country.denied': 'Je browser geeft geen toegang tot je locatie. Sta locatie toe in de instellingen van je browser, of kies hieronder een land.',
      'country.unavailable': 'Je locatie kon niet bepaald worden. Probeer het opnieuw of kies hieronder een land.',
      'country.nowhere': 'Op deze plek ligt geen land. Kies hieronder een land.',
      'country.failed': 'Het land kon niet bepaald worden. Kies hieronder een land.',
      'country.unsupported': 'Deze browser kan je locatie niet bepalen. Kies hieronder een land.',
      'country.locating': 'Locatie bepalen…',
      'country.here': (country) => `Je bent in ${country}.`,
      'country.viaGps': (country) => `Bepaald via je locatie: ${country}.`,
      'country.manual': (country) => `Ingesteld op ${country}. Tik op “Gebruik mijn locatie” om weer automatisch te werken.`,

      'subs.loading': 'Diensten laden…',
      'subs.local': (country) => `Diensten in ${country}`,
      'subs.other': 'Overige',
      'subs.extra': 'Zonder gegevens bij TMDB',
      'subs.extraHint': 'TMDB weet niet wat er bij deze diensten te zien is. Bij elke titel krijg je een link om er zelf te zoeken. De filter “In mijn diensten” telt ze niet mee.',

      'token.missing': 'Plak eerst je sleutel in het veld.',
      'token.invalid': 'Deze sleutel bevat tekens die er niet in horen. Kopieer hem opnieuw vanaf themoviedb.org.',
      'token.checking': 'Sleutel controleren…',
      'token.set': 'Ingesteld. De sleutel staat alleen in deze browser.',
    },

    // Landnamen staan in het Frans los of tussen haakjes: "en Belgique", "au Canada" en "aux États-Unis"
    // vragen elk een ander voorzetsel.
    fr: {
      'app.version': (v) => `Version ${v}`,

      'lane.sub': 'Abonnement',
      'lane.free': 'Gratuit',
      'lane.rent': 'Location',
      'lane.buy': 'Achat',
      'at.sub': 'Inclus chez',
      'at.free': 'Gratuit chez',
      'at.rent': 'À louer chez',
      'at.buy': 'À acheter chez',

      'source.gps': 'GPS',
      'source.manual': 'Choisi',
      'source.taal': 'Estimé',

      'error.auth': 'TMDB ne reconnaît pas votre clé. Copiez à nouveau le jeton API Read Access Token et collez-le ci-dessous.',
      'error.rate': 'TMDB reçoit trop de demandes pour l’instant. Réessayez dans quelques secondes.',
      'error.offline': 'Pas de connexion à TMDB. Vérifiez votre connexion internet.',
      'error.http': 'TMDB a renvoyé une erreur. Réessayez plus tard.',

      'list.saveFailed': 'Votre liste n’a pas pu être enregistrée sur cet appareil. Faites une sauvegarde via Ma liste.',
      'list.full': (max) => `Votre liste est pleine : elle peut contenir ${max} titres.`,

      'find.results': (q) => `Résultats pour « ${q} »`,
      'find.popular': 'Populaire cette semaine',
      'find.loading': 'Chargement…',
      'find.more': 'Charger plus',
      'find.nothing': (q) => `Aucun résultat pour « ${q} ». Essayez une autre orthographe ou le titre original.`,
      'find.empty': 'Aucun titre trouvé.',
      'find.noServices': 'Vous n’avez encore coché aucun service. Faites votre choix via Mes services, en haut.',
      'find.hiddenHere': (n, all, country) => `${n} ${fr(n, 'titre', 'titres')} sur ${all} ${fr(n, 'masqué : non disponible', 'masqués : non disponibles')} (${country}).`,
      'find.hiddenMine': (n, all) => `${n} ${fr(n, 'titre', 'titres')} sur ${all} ${fr(n, 'masqué', 'masqués')} : pas dans vos services.`,
      'find.tapMore': 'Touchez « Charger plus » pour voir d’autres titres.',

      'card.untitled': 'Sans titre',
      'card.tv': 'Série',
      'card.movie': 'Film',
      'card.seen': 'Vu',
      'card.add': 'Dans ma liste',
      'card.onList': 'Dans votre liste',
      'card.onListSeen': (n) => `Dans votre liste · ${n} ép. ${fr(n, 'vu', 'vus')}`,
      'card.thisSeries': 'cette série',
      'card.confirmRemove': (title, n) => `Retirer ${title} de votre liste ? ${fr(n, 'L’épisode vu sera aussi effacé', `Les ${n} épisodes vus seront aussi effacés`)}.`,

      'avail.loading': 'Chargement de la disponibilité…',
      'avail.failed': 'La disponibilité n’a pas pu être chargée.',
      'avail.mine': (names) => `Dans vos abonnements : ${names}`,
      'avail.none': (country) => `Non disponible (${country}).`,
      'avail.abroad': (n) => `Inclus dans un abonnement dans ${n} ${fr(n, 'autre pays', 'autres pays')}.`,
      'avail.links': (country) => `Offres et liens (${country})`,
      'avail.elsewhere': 'Dans un abonnement dans d’autres pays',
      'avail.allCountries': (n) => `Afficher les ${n} pays`,
      'avail.noInfo': 'Pas d’autres informations.',
      'search.at': 'Chercher vous-même sur',
      'search.unknown': 'TMDB ne sait pas si le titre s’y trouve.',
      'search.type': (names) => `Sur ${names.join(' et ')}, tapez vous-même le titre.`,

      'day.today': 'aujourd’hui',
      'day.tomorrow': 'demain',
      'day.yesterday': 'hier',
      'day.other': (day) => `le ${day}`,

      'ep.withSeason': (s, e, name) => `S${s} · ép. ${e}` + (name ? ` : ${name}` : ''),
      'ep.named': (e, name) => `Ép. ${e} : ${name}`,
      'ep.plain': (e) => `Épisode ${e}`,
      'ep.minutes': (n) => `${n} min`,
      'ep.english': 'en anglais : TMDB n’a pas de texte en français',
      'ep.noOverview': 'TMDB n’a pas encore de résumé de cet épisode.',
      'ep.seen': (title) => `Vu : ${title}`,
      'ep.from': (date) => `à partir du ${date}`,
      'ep.noDate': 'date inconnue',
      'ep.list': 'Épisodes',
      'ep.loading': 'Chargement des épisodes…',
      'season.loading': 'Chargement des saisons…',
      'season.noneInShow': 'TMDB ne connaît pas encore d’épisodes de cette série.',
      'season.noneInSeason': 'TMDB ne connaît pas encore d’épisodes de cette saison.',
      'season.title': (n) => `Saison ${n}`,
      'season.allSeen': 'Tout vu',
      'season.notOut': 'pas encore sortie',
      'season.confirmUnsee': (n) => `Remettre tous les épisodes de la saison ${n} sur « pas vu » ?`,

      'lib.empty': 'Votre liste est encore vide. Ouvrez un film ou une série dans Découvrir et touchez « Dans ma liste ».',
      'lib.series': 'Séries',
      'lib.toWatch': 'Films à voir',
      'lib.watched': 'Films vus',
      'lib.showWatched': (n) => `Afficher ${n} ${fr(n, 'film', 'films')}`,

      'shows.none': 'Vous ne suivez encore aucune série. Ouvrez une série dans Découvrir et touchez « Dans ma liste ».',
      'shows.loading': 'Chargement de vos séries…',
      'shows.failed': (n) => `${n} ${fr(n, 'série n’a pas pu être chargée', 'séries n’ont pas pu être chargées')}. Réessayez plus tard.`,

      'next.started': 'À reprendre',
      'next.fresh': 'Pas encore commencées',
      'next.upToDate': 'Vous êtes à jour.',
      'next.undo': 'Annuler',
      'next.left': (n) => `Encore ${n} épisodes déjà sortis`,
      'next.last': 'Le dernier que vous n’avez pas encore vu',
      'next.failed': 'L’épisode suivant n’a pas pu être chargé. Touchez Reprendre pour réessayer.',
      'next.done': (n) => `Vous êtes à jour pour ${n} ${fr(n, 'série', 'séries')}. Les nouveaux épisodes sont dans Nouveautés.`,
      'next.waiting': (n) => `${n} ${fr(n, 'série n’a', 'séries n’ont')} pas encore commencé.`,

      'new.recent': 'Vient de sortir',
      'new.upcoming': 'Bientôt',
      'new.outSince': (day) => `Sorti ${day}`,
      'new.appears': (day) => `Sort ${day}`,
      'new.nothing': 'Pas de nouvel épisode ces 14 derniers jours, et pas encore de date pour le prochain.',

      'pick.noServices': 'Vous n’avez encore coché aucun service. Faites votre choix via Mes services, en haut, ou répondez « Peu importe » à « Où regardez-vous ? ».',
      'pick.busy': 'Un instant…',
      'pick.restart': 'C’étaient tous les titres qui conviennent. L’app recommence au début.',
      'pick.nothing': 'Rien ne correspond à vos réponses. Essayez « Peu importe » à l’une des questions.',
      'pick.fromList': 'De votre liste',
      'pick.fresh': 'Nouveau pour vous, populaire sur TMDB',

      'backup.json': 'Ce fichier n’est pas une sauvegarde valide.',
      'backup.format': 'Ce fichier n’est pas une sauvegarde de cette app.',
      'backup.version': 'Cette sauvegarde vient d’une version plus récente de l’app. Rouvrez l’app et réessayez.',
      'backup.size': 'Cette sauvegarde est trop grande.',
      'backup.empty': 'Votre liste est vide ; il n’y a rien à sauvegarder.',
      'backup.file': (day) => `ou-regarder-${day}.json`,
      'backup.done': (n, name) => `Sauvegarde de ${n} ${fr(n, 'titre', 'titres')} : ${name}.`,
      'backup.shareFailed': 'Le partage n’a pas fonctionné. Réessayez.',
      'backup.tooBig': 'Ce fichier dépasse 1 Mo ; une sauvegarde n’est jamais aussi grande.',
      'backup.unreadable': 'Ce fichier n’a pas pu être lu.',
      'backup.restored': (added, updated, skipped) => `Restauration : ${added} ${fr(added, 'nouveau', 'nouveaux')}, ${updated} mis à jour` + (skipped ? `, ${skipped} ${fr(skipped, 'ignoré', 'ignorés')}` : '') + '. Rien n’a été effacé.',

      'country.noData': (country) => `TMDB n’a pas de données de streaming pour ce pays : ${country}. Choisissez-en un autre via le bouton du pays, en haut.`,
      'country.denied': 'Votre navigateur ne donne pas accès à votre position. Autorisez-la dans les réglages du navigateur, ou choisissez un pays ci-dessous.',
      'country.unavailable': 'Votre position n’a pas pu être déterminée. Réessayez ou choisissez un pays ci-dessous.',
      'country.nowhere': 'Il n’y a pas de pays à cet endroit. Choisissez un pays ci-dessous.',
      'country.failed': 'Le pays n’a pas pu être déterminé. Choisissez un pays ci-dessous.',
      'country.unsupported': 'Ce navigateur ne peut pas déterminer votre position. Choisissez un pays ci-dessous.',
      'country.locating': 'Recherche de votre position…',
      'country.here': (country) => `Pays trouvé : ${country}.`,
      'country.viaGps': (country) => `Déterminé via votre position : ${country}.`,
      'country.manual': (country) => `Pays choisi : ${country}. Touchez « Utiliser ma position » pour revenir au mode automatique.`,

      'subs.loading': 'Chargement des services…',
      'subs.local': (country) => `Services locaux (${country})`,
      'subs.other': 'Autres',
      'subs.extra': 'Sans données chez TMDB',
      'subs.extraHint': 'TMDB ne sait pas ce que ces services proposent. Pour chaque titre, vous recevez un lien pour y chercher vous-même. Le filtre « Dans mes services » ne les prend pas en compte.',

      'token.missing': 'Collez d’abord votre clé dans le champ.',
      'token.invalid': 'Cette clé contient des caractères inattendus. Copiez-la à nouveau depuis themoviedb.org.',
      'token.checking': 'Vérification de la clé…',
      'token.set': 'Configurée. La clé reste uniquement dans ce navigateur.',
    },
  };

  const PAGE = {
    fr: {
      'app.name': 'Où regarder ?',
      'app.short': 'Où regarder',
      'app.credit': 'Disponibilité : JustWatch, via TMDB. Cette app utilise l’API de TMDB mais n’est ni approuvée ni certifiée par TMDB.',

      'top.services': 'Mes services',
      'top.search': 'Cherchez un film ou une série',
      'top.kind': 'Type',
      'top.all': 'Tout',
      'top.movies': 'Films',
      'top.series': 'Séries',
      'top.avail': 'Disponibilité',
      'top.here': 'À voir ici',
      'top.mine': 'Dans mes services',

      'setup.title': 'À configurer une seule fois',
      'setup.intro': 'Les données viennent de TMDB, une base de données ouverte sur le cinéma qui transmet les données de streaming de JustWatch. Il vous faut pour cela une clé personnelle gratuite.',
      'setup.1': 'Créez un compte gratuit sur',
      'setup.2a': 'Ouvrez',
      'setup.2link': 'Paramètres › API',
      'setup.2b': 'et demandez une clé pour un usage personnel.',
      'setup.3a': 'Copiez le jeton',
      'setup.3b': '(la longue clé) et collez-le ci-dessous.',
      'setup.save': 'Enregistrer',
      'setup.privacy': 'La clé reste dans ce navigateur et n’est envoyée qu’à api.themoviedb.org. Elle ne donne qu’un accès en lecture.',
      'setup.manager': 'Gardez la clé dans votre gestionnaire de mots de passe, comme 1Password, avec l’adresse de ce site. Vous la remplirez alors d’un seul geste sur chaque appareil.',
      'token.title': 'Clé TMDB',
      'token.clear': 'Effacer la clé',

      'find.popular': 'Populaire cette semaine',
      'find.legend': 'Légende',
      'find.more': 'Charger plus',
      'lane.sub': 'Abonnement',
      'lane.free': 'Gratuit',
      'lane.rent': 'Location',
      'lane.buy': 'Achat',

      'lib.title': 'Ma liste',
      'lib.homeTip': 'Astuce : ajoutez cette app à votre écran d’accueil, via Partager puis « Sur l’écran d’accueil ». Safari efface les données d’un site que vous n’ouvrez pas pendant 7 jours, mais pas celles d’une app sur l’écran d’accueil. L’app sur l’écran d’accueil commence toutefois avec une liste vide : transférez la vôtre avec une sauvegarde.',
      'backup.title': 'Sauvegarde',
      'backup.intro': 'Votre liste se trouve uniquement sur cet appareil, pas sur un serveur. Une sauvegarde la met en sécurité ou la transfère vers un autre appareil. Restaurer fusionne les listes : rien n’est perdu.',
      'backup.make': 'Créer une sauvegarde',
      'backup.restore': 'Restaurer une sauvegarde',

      'next.title': 'Reprendre',
      'next.intro': 'Pour chaque série de votre liste, le premier épisode que vous n’avez pas encore vu. Touchez Vu pour passer au suivant.',
      'new.title': 'Nouveaux épisodes',
      'new.intro': 'Des séries de votre liste. La date est celle de la première diffusion, le plus souvent à l’étranger. Sur un service de votre pays, un épisode peut arriver plus tard.',

      'pick.title': 'Que regarder ?',
      'pick.intro': 'Vous n’arrivez pas à choisir ? Répondez à quatre questions et l’app choisit dans votre liste. Si rien ne convient, elle propose quelque chose de nouveau. Pour une série, vous recevez le premier épisode que vous n’avez pas encore vu.',
      'pick.any': 'Peu importe',
      'pick.who': 'Pour qui ?',
      'pick.adult': 'Adultes',
      'pick.kids': 'Avec des enfants',
      'pick.whoHint': '« Adultes » ignore les titres pour enfants et pour toute la famille, même ceux de votre liste.',
      'pick.mood': 'De quoi avez-vous envie ?',
      'pick.laugh': 'Rire',
      'pick.thrill': 'Du suspense',
      'pick.drama': 'Une histoire prenante',
      'pick.type': 'Film ou série ?',
      'pick.movie': 'Film',
      'pick.tv': 'Série',
      'pick.where': 'Où regardez-vous ?',
      'pick.mine': 'Dans mes services',
      'pick.free': 'Mes services ou gratuit',
      'pick.whereHint': '« Peu importe » inclut la location et l’achat. Play, Streamz et Arte ne comptent pas : TMDB ne sait pas ce qu’ils proposent.',
      'pick.go': 'Choisissez pour moi',
      'pick.again': 'Autre chose',

      'tabs.label': 'Affichage',
      'tabs.find': 'Découvrir',
      'tabs.lib': 'Ma liste',
      'tabs.next': 'Reprendre',
      'tabs.new': 'Nouveautés',
      'tabs.pick': 'Idées',

      'dlg.done': 'Terminé',
      'country.title': 'Pays et langue',
      'country.intro': 'Les services de streaming montrent l’offre du pays où vous êtes. Votre position est convertie en pays sur cet appareil ; vos coordonnées ne sont ni conservées ni envoyées.',
      'country.locate': 'Utiliser ma position',
      'country.choose': 'Ou choisissez un pays',
      'lang.label': 'Langue',

      'subs.intro': 'Cochez vos abonnements. Les titres qui en font partie reçoivent une marque verte. Offre affichée :',
      'subs.search': 'Cherchez un service',
    },
  };

  // In het Frans staat voor : ; ? ! en binnen « » een spatie waar de regel niet mag afbreken.
  const NBSP = String.fromCharCode(160);
  const french = (s) => s.replace(/ ([:;?!»])/g, NBSP + '$1').replace(/« /g, '«' + NBSP);
  const finish = (lang, s) => (lang === 'fr' ? french(s) : s);

  // Je eigen keuze, anders de eerste taal van het toestel die de app kent, anders Nederlands.
  function choose(saved, languages) {
    if (LANGS.includes(saved)) return saved;
    for (const tag of languages || []) {
      const code = String(tag || '').slice(0, 2).toLowerCase();
      if (LANGS.includes(code)) return code;
    }
    return 'nl';
  }

  function translator(lang) {
    const texts = TEXT[lang];
    return (key, ...args) => {
      const v = texts[key];
      if (v == null) throw new Error('Tekst ontbreekt: ' + key);
      return finish(lang, typeof v === 'function' ? v(...args) : v);
    };
  }

  // Een vaste tekst van index.html, of null als de pagina al in deze taal staat.
  const pageText = (lang, key) => (PAGE[lang]?.[key] == null ? null : finish(lang, PAGE[lang][key]));

  return { LANGS, LOCALES, TEXT, PAGE, choose, translator, pageText, lang: 'nl' };
})();

if (typeof module !== 'undefined') module.exports = I18N;

// In de browser: de taal staat vast voor de pagina getekend wordt. app.css verbergt een Franse pagina
// tot app.js ze vertaald heeft, zodat je geen Nederlands ziet flitsen.
if (typeof document !== 'undefined') {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('wkih.lang')); } catch { /* opslag geblokkeerd of onleesbaar */ }
  I18N.lang = I18N.choose(saved, navigator.languages || [navigator.language]);
  document.documentElement.lang = I18N.lang;
}

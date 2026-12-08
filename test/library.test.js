'use strict';

// Draaien: node --test test/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../library.js');

const NOW = Date.UTC(2026, 10, 15, 12);
const backup = (items, extra = {}) => JSON.stringify({ app: 'waar-kijk-ik-het', v: 1, items, ...extra });
const movie = { t: 'movie', id: 603, title: 'The Matrix', poster: '/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg', year: '1999' };
const series = { t: 'tv', id: 1396, title: 'Breaking Bad', poster: '/ztkUQFLlC19CCMYHW9o1zWhJRNq.jpg', year: '2008' };

// Een serie met drie seizoenen van 10, 8 en 6 afleveringen; seizoen 3 is tot aflevering 2 uit.
const show = {
  seasons: [
    { season_number: 0, episode_count: 4, air_date: '2019-12-01' },
    { season_number: 1, episode_count: 10, air_date: '2020-01-01' },
    { season_number: 2, episode_count: 8, air_date: '2021-01-01' },
    { season_number: 3, episode_count: 6, air_date: '2026-11-01' },
  ],
  last_episode_to_air: { season_number: 3, episode_number: 2, air_date: '2026-11-08', name: 'Twee' },
  next_episode_to_air: { season_number: 3, episode_number: 3, air_date: '2026-11-22', name: 'Drie' },
};

test('import: geen JSON, verkeerde app of versie, te groot', () => {
  assert.throws(() => L.parse('{nee'), { kind: 'json' });
  assert.throws(() => L.parse('[]'), { kind: 'format' });
  assert.throws(() => L.parse(JSON.stringify({ app: 'iets-anders', v: 1, items: [] })), { kind: 'format' });
  assert.throws(() => L.parse(backup([], { v: 2 })), { kind: 'version' });
  assert.throws(() => L.parse(backup([]).padEnd(L.MAX_BYTES + 1, ' ')), { kind: 'size' });
  assert.throws(() => L.parse(backup(Array(L.MAX_ITEMS + 1).fill(movie))), { kind: 'size' });
  assert.throws(() => L.parse(42), { kind: 'format' });
});

test('import: alleen bekende velden en geldige waarden', () => {
  const { lib, skipped } = L.parse(backup([
    { ...movie, evil: '<img src=x onerror=alert(1)>', watched: NOW, added: NOW },
    { ...movie, id: '604' },
    { ...movie, id: -1 },
    { ...movie, id: 1.5 },
    { ...movie, t: 'person' },
    null,
    'tekst',
    { ...series, id: 2, poster: 'https://evil.example/x.jpg', title: 'A\u0000B' + String.fromCharCode(0x2028) + 'C'.padEnd(400, 'x'), year: 'twee' },
    { ...series, id: 3, poster: '/../../etc/passwd.jpg', added: -5, touched: 1e20, eps: { 1: [1, 2, 2, 'drie', -1, 3.5, 1e9], abc: [1], 1000: [1], 2: 'x' } },
  ]));
  assert.equal(skipped, 6);
  assert.equal(lib.items.size, 3);
  const m = L.get(lib, 'movie', 603);
  assert.deepEqual(Object.keys(m).sort(), ['added', 'id', 'poster', 't', 'title', 'touched', 'watched', 'year']);
  const two = L.get(lib, 'tv', 2);
  assert.equal(two.poster, null);
  assert.equal(two.year, '');
  assert.equal(two.title.length, 300);
  assert.ok(two.title.startsWith('A B C'));
  const three = L.get(lib, 'tv', 3);
  assert.equal(three.poster, null);
  assert.equal(three.added, 0);
  assert.equal(three.touched, 0);
  assert.deepEqual(three.eps, { 1: [1, 2] });
});

test('import: __proto__ en constructor vervuilen niets', () => {
  const raw = '{"app":"waar-kijk-ik-het","v":1,"items":[{"t":"tv","id":5,"__proto__":{"polluted":1},"eps":{"__proto__":[1],"constructor":[2],"1":[1]}}]}';
  const { lib } = L.parse(raw);
  assert.equal({}.polluted, undefined);
  assert.equal(Object.prototype.polluted, undefined);
  assert.deepEqual(L.get(lib, 'tv', 5).eps, { 1: [1] });
});

test('import: dubbele titels worden samengevoegd', () => {
  const { lib } = L.parse(backup([
    { ...series, added: 200, touched: 300, eps: { 1: [1, 2] } },
    { ...series, added: 100, touched: 250, eps: { 1: [3], 2: [1] } },
  ]));
  const item = L.get(lib, 'tv', 1396);
  assert.equal(item.added, 100);
  assert.equal(item.touched, 300);
  assert.deepEqual(item.eps, { 1: [1, 2, 3], 2: [1] });
});

test('back-up heen en terug geeft hetzelfde', () => {
  const lib = L.empty();
  L.setWatched(lib, movie, true, NOW);
  L.setEpisodes(lib, series, 1, [1, 2, 3], true, NOW);
  const json = JSON.stringify(L.toJSON(lib, NOW));
  const back = L.parse(json).lib;
  assert.deepEqual([...back.items.entries()], [...lib.items.entries()]);
});

test('samenvoegen wist niets en telt wat nieuw of bijgewerkt is', () => {
  const lib = L.empty();
  L.add(lib, movie, 100);
  L.setEpisodes(lib, series, 1, [1, 2], true, 100);
  const other = L.empty();
  L.setWatched(other, movie, true, 500);
  L.setEpisodes(other, series, 1, [2, 3], true, 50);
  L.add(other, { t: 'movie', id: 27205, title: 'Inception' }, 50);
  const r = L.merge(lib, other);
  assert.deepEqual(r, { added: 1, updated: 2, skipped: 0 });
  assert.equal(L.get(lib, 'movie', 603).watched, 500);
  assert.equal(L.get(lib, 'movie', 603).added, 100);
  assert.deepEqual(L.get(lib, 'tv', 1396).eps, { 1: [1, 2, 3] });
  assert.deepEqual(L.merge(lib, other), { added: 0, updated: 0, skipped: 0 });
});

test('zoekresultaat van TMDB naar een titel op de lijst', () => {
  assert.deepEqual(L.fromTmdb({ media_type: 'tv', id: 7, name: 'Serie', first_air_date: '2011-04-17', poster_path: '/a.jpg', overview: 'weg' }),
    { t: 'tv', id: 7, title: 'Serie', poster: '/a.jpg', year: '2011', added: 0, touched: 0, eps: {} });
  assert.equal(L.fromTmdb({ media_type: 'person', id: 7 }), null);
  assert.equal(L.fromTmdb({ media_type: 'movie', id: 7, release_date: 2011 }).year, '');
});

test('film: gezien aanvinken zet hem op de lijst, afvinken houdt hem erop', () => {
  const lib = L.empty();
  L.setWatched(lib, movie, true, NOW);
  assert.equal(L.get(lib, 'movie', 603).watched, NOW);
  L.setWatched(lib, movie, false, NOW + 1);
  assert.equal(L.get(lib, 'movie', 603).watched, undefined);
  assert.ok(L.remove(lib, 'movie', 603));
  assert.equal(L.get(lib, 'movie', 603), null);
});

test('serie: afleveringen aan- en afvinken', () => {
  const lib = L.empty();
  L.setEpisodes(lib, series, 1, [3, 1, 2, 2], true, NOW);
  const item = L.get(lib, 'tv', 1396);
  assert.deepEqual(item.eps, { 1: [1, 2, 3] });
  assert.ok(L.isSeen(item, 1, 2));
  assert.equal(L.seenCount(item), 3);
  L.setEpisodes(lib, series, 1, [1, 2, 3], false, NOW);
  assert.deepEqual(item.eps, {});
  assert.equal(L.setEpisodes(lib, { ...series, id: 99 }, 1, [1], false, NOW), null);
  assert.equal(L.get(lib, 'tv', 99), null);
  L.setEpisodes(lib, series, 0, [1], true, NOW);
  assert.equal(L.seenCount(item), 0);
  assert.equal(L.seenCount(item, 0), 1);
});

test('volle lijst', () => {
  const lib = L.empty();
  for (let i = 1; i <= L.MAX_ITEMS; i++) L.add(lib, { t: 'movie', id: i }, NOW);
  assert.throws(() => L.add(lib, { t: 'movie', id: L.MAX_ITEMS + 1 }, NOW), { kind: 'full' });
});

test('uitgezonden afleveringen per seizoen', () => {
  const day = '2026-11-15';
  assert.equal(L.airedCount(show, 1, day), 10);
  assert.equal(L.airedCount(show, 3, day), 2);
  assert.equal(L.airedCount(show, 4, day), 0);
  assert.equal(L.airedTotal(show, day), 20);
  // Zonder last_episode_to_air: seizoenen met een datum in het verleden tellen helemaal.
  const old = { seasons: show.seasons };
  assert.equal(L.airedCount(old, 2, day), 8);
  assert.equal(L.airedCount(old, 3, '2026-10-01'), 0);
  assert.equal(L.airedTotal({}, day), 0);
});

test('volgende aflevering: de eerste die je nog niet zag', () => {
  const day = '2026-11-15';
  const lib = L.empty();
  const next = (l) => L.nextEpisode(L.get(l, 'tv', 1396), show, day);
  // Niet op de lijst, of niets gezien: seizoen 1, aflevering 1. Specials tellen niet.
  assert.deepEqual(L.nextEpisode(null, show, day), { season: 1, episode: 1, left: 20, started: false });
  L.setEpisodes(lib, series, 0, [1], true, NOW);
  assert.deepEqual(next(lib), { season: 1, episode: 1, left: 20, started: false });
  // Een overgeslagen aflevering komt eerst, ook al zag je er verder.
  L.setEpisodes(lib, series, 1, [1, 2, 3, 5], true, NOW);
  assert.deepEqual(next(lib), { season: 1, episode: 4, left: 16, started: true });
  // Die ook gezien: de volgende na afl. 5.
  L.setEpisodes(lib, series, 1, [4], true, NOW);
  assert.deepEqual(next(lib), { season: 1, episode: 6, left: 15, started: true });
  // Seizoen 1 helemaal gezien: naar seizoen 2.
  L.setEpisodes(lib, series, 1, [6, 7, 8, 9, 10], true, NOW);
  assert.deepEqual(next(lib), { season: 2, episode: 1, left: 10, started: true });
  // Pas in seizoen 3 ingestapt: toch seizoen 1, aflevering 1.
  const late = L.empty();
  L.setEpisodes(late, series, 3, [1, 2], true, NOW);
  assert.deepEqual(next(late), { season: 1, episode: 1, left: 18, started: true });
  // Alles wat uit is, gezien. Seizoen 3 loopt nog.
  L.setEpisodes(lib, series, 2, [1, 2, 3, 4, 5, 6, 7, 8], true, NOW);
  L.setEpisodes(lib, series, 3, [1, 2], true, NOW);
  assert.equal(next(lib), null);
  // Nog niets uitgezonden.
  assert.equal(L.nextEpisode(null, { seasons: [{ season_number: 1, episode_count: 8, air_date: '2027-01-01' }] }, day), null);
});

test('volgende aflevering: nummers die doortellen over de seizoenen', () => {
  const day = '2026-11-15';
  // Zoals One Piece: seizoen 2 begint bij aflevering 62.
  const long = {
    seasons: [{ season_number: 1, episode_count: 61, air_date: '1999-10-20' }, { season_number: 2, episode_count: 16, air_date: '2001-03-21' }, { season_number: 3, episode_count: 14, air_date: '2001-08-19' }],
    last_episode_to_air: { season_number: 3, episode_number: 91, air_date: '2001-12-09' },
  };
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  assert.equal(L.airedCount(long, 3, day), 14);
  const lib = L.empty();
  L.setEpisodes(lib, series, 1, range(1, 61), true, NOW);
  L.setEpisodes(lib, series, 2, [62, 63], true, NOW);
  const item = L.get(lib, 'tv', 1396);
  // Met de echte nummers van seizoen 2: aflevering 64, niet 1.
  assert.deepEqual(L.nextEpisode(item, long, day, new Map([[2, range(62, 77)]])), { season: 2, episode: 64, left: 28, started: true });
  // Seizoen 2 helemaal gezien: verder in seizoen 3.
  L.setEpisodes(lib, series, 2, range(62, 77), true, NOW);
  const known = new Map([[2, range(62, 77)], [3, range(78, 91)]]);
  assert.deepEqual(L.nextEpisode(item, long, day, known), { season: 3, episode: 78, left: 14, started: true });
  L.setEpisodes(lib, series, 3, range(78, 91), true, NOW);
  assert.equal(L.nextEpisode(item, long, day, known), null);
  // Eén gemist in seizoen 1: de andere seizoenen zijn niet geladen, maar tellen niet mee als "nog te zien".
  L.setEpisodes(lib, series, 1, [5], false, NOW);
  assert.deepEqual(L.nextEpisode(item, long, day, new Map([[1, range(1, 61)]])), { season: 1, episode: 5, left: 1, started: true });
});

test('volgende aflevering: aantal bij TMDB loopt achter op de laatste aflevering', () => {
  const late = { seasons: [{ season_number: 1, episode_count: 8, air_date: '2026-01-01' }], last_episode_to_air: { season_number: 1, episode_number: 9, air_date: '2026-03-01' } };
  const lib = L.empty();
  L.setEpisodes(lib, series, 1, [1, 2, 3, 4, 5, 6, 7, 8], true, NOW);
  assert.equal(L.nextEpisode(L.get(lib, 'tv', 1396), late, '2026-11-15').episode, 9);
});

test('is een aflevering al uit', () => {
  const day = '2026-11-15';
  const ep = (season, episode, date = '') => ({ season, episode, date });
  assert.ok(L.isOut(ep(3, 2, '2026-11-08'), show, day));
  assert.ok(!L.isOut(ep(3, 3, '2026-11-22'), show, day));
  assert.ok(L.isOut(ep(1, 4), show, day));
  assert.ok(L.isOut(ep(3, 1), show, day));
  assert.ok(!L.isOut(ep(3, 4), show, day));
  assert.ok(!L.isOut(ep(1, 1), {}, day));
});

test('nieuwe afleveringen: de laatste 14 dagen en binnenkort', () => {
  assert.deepEqual(L.newEpisodes(show, '2026-11-15'), {
    recent: { season: 3, episode: 2, name: 'Twee', overview: '', runtime: 0, date: '2026-11-08' },
    upcoming: { season: 3, episode: 3, name: 'Drie', overview: '', runtime: 0, date: '2026-11-22' },
  });
  assert.equal(L.newEpisodes(show, '2026-11-22').recent.date, '2026-11-08');
  assert.equal(L.newEpisodes(show, '2026-11-23').recent, null);
  assert.equal(L.newEpisodes(show, '2026-11-23').upcoming, null);
  assert.deepEqual(L.newEpisodes({}, '2026-11-15'), { recent: null, upcoming: null });
  assert.equal(L.newEpisodes({ last_episode_to_air: { season_number: 1, episode_number: 1, air_date: 'gisteren' } }, '2026-11-15').recent, null);
});

test('datums', () => {
  assert.equal(L.addDays('2026-01-05', -14), '2025-12-22');
  assert.equal(L.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(L.today(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('aflevering: inhoud en duur, gecontroleerd', () => {
  const ep = L.episodeRef({ season_number: 1, episode_number: 2, name: 'Pilot', overview: 'Regel een.\nRegel twee.'.padEnd(3000, 'x'), runtime: 45, air_date: '2020-01-01', still_path: '/x.jpg' });
  assert.equal(ep.overview.length, 2000);
  assert.ok(ep.overview.startsWith('Regel een. Regel twee.'));
  assert.equal(ep.runtime, 45);
  assert.equal(ep.still_path, undefined);
  assert.equal(L.episodeRef({ season_number: 1, episode_number: 2, runtime: -3 }).runtime, 0);
  assert.equal(L.episodeRef({ season_number: 1, episode_number: 2, runtime: '45' }).runtime, 0);
});

test('aflevering: Engelse naam en inhoud als de Nederlandse ontbreken', () => {
  const ref = (episode, name, overview) => L.episodeRef({ season_number: 1, episode_number: episode, name, overview });
  const nl = [ref(1, 'Aflevering 1', ''), ref(2, 'De val', ''), ref(3, 'Het eind', 'Alles komt samen.'), ref(4, '', '')];
  const en = [ref(1, 'Pilot', 'It begins.'), ref(2, 'The Fall', 'He falls.'), ref(3, 'The End', 'All ends.'), ref(4, 'Episode 4', '')];
  assert.ok(L.lacksText(nl));
  assert.ok(!L.lacksText([nl[2]]));
  assert.ok(!L.hasName(nl[0]));
  assert.ok(!L.hasName(L.episodeRef({ season_number: 1, episode_number: 9, name: 'episode 9' })));
  const out = L.fillText(nl, en, 'en');
  assert.deepEqual(out.map((e) => [e.name, e.nameLang, e.overview, e.overviewLang]), [
    ['Pilot', 'en', 'It begins.', 'en'],
    ['De val', undefined, 'He falls.', 'en'],
    ['Het eind', undefined, 'Alles komt samen.', undefined],
    ['', undefined, '', undefined],
  ]);
  assert.equal(nl[0].name, 'Aflevering 1');
});

test('taal van titels', () => {
  const lib = L.empty();
  // Zonder taal: Nederlands. Onbekende talen vallen weg.
  assert.equal(L.langOf(L.add(lib, movie, NOW)), 'nl');
  assert.ok(!('lang' in L.fromTmdb({ media_type: 'tv', id: 5, name: 'X' }, 'nl')));
  assert.ok(!('lang' in L.parse(backup([{ ...movie, lang: 'xx' }])).lib.items.get('movie:603')));
  const item = L.setEpisodes(lib, series, 1, [1, 2], true, NOW);
  // Naar het Frans: titel en affiche mee, voortgang blijft.
  assert.ok(L.retitle(item, { id: 1396, name: 'Titre', poster_path: '/fr.jpg', first_air_date: '2008-01-20' }, 'fr'));
  assert.deepEqual({ ...item }, { ...item, title: 'Titre', poster: '/fr.jpg', lang: 'fr', eps: { 1: [1, 2] }, added: NOW });
  // Al in die taal, of geen titel gekregen: niets doen.
  assert.ok(!L.retitle(item, { name: 'Autre' }, 'fr'));
  assert.ok(!L.retitle(item, {}, 'nl'));
  assert.ok(!L.retitle(null, { name: 'X' }, 'nl'));
  assert.equal(item.title, 'Titre');
  // Bewaren en terugzetten houdt de taal bij de titel; samenvoegen ook.
  const saved = JSON.stringify(L.toJSON(lib));
  assert.equal(L.get(L.parse(saved).lib, 'tv', 1396).lang, 'fr');
  L.merge(lib, L.parse(backup([{ ...series, eps: { 2: [1] } }])).lib);
  const merged = L.get(lib, 'tv', 1396);
  assert.equal(merged.title, 'Breaking Bad');
  assert.equal(L.langOf(merged), 'nl');
  assert.deepEqual(merged.eps, { 1: [1, 2], 2: [1] });
  // En weer terug naar het Nederlands.
  L.retitle(merged, { name: 'Titre' }, 'fr');
  assert.ok(L.retitle(merged, { name: 'Titel' }, 'nl'));
  assert.ok(!('lang' in merged));
  assert.ok(!L.hasName(L.episodeRef({ season_number: 1, episode_number: 3, name: 'Épisode 3' })));
});

test('kies voor mij: voor wie', () => {
  const tv = (rating) => ({ content_ratings: { results: [{ iso_3166_1: 'DE', rating: '16' }, { iso_3166_1: 'US', rating }] } });
  const film = (...certs) => ({ release_dates: { results: [{ iso_3166_1: 'BE', release_dates: [{ certification: '12' }] }, { iso_3166_1: 'US', release_dates: certs.map((certification) => ({ certification })) }] } });
  // Genres en leeftijden zoals op de pagina's van TMDB.
  assert.ok(L.isForKids('tv', [16, 10759, 10765], tv('TV-Y7')), 'Pokémon: geen kindergenre, wel TV-Y7');
  assert.ok(L.isForKids('tv', [16, 35, 10765, 10762], { content_ratings: { results: [{ iso_3166_1: 'CA', rating: 'C' }] } }), 'My Little Pony: kindergenre, geen Amerikaanse leeftijd');
  assert.ok(!L.isForKids('tv', [16, 35], tv('TV-14')), 'The Simpsons');
  assert.ok(!L.isForKids('tv', [16, 10765, 10759], tv('TV-MA')), 'Attack on Titan');
  assert.ok(L.isForKids('movie', [10751, 35, 16, 12], film('', 'G')), 'Toy Story');
  // Een hoge leeftijd wint van het genre. G zonder animatie is geen kinderfilm (2001: A Space Odyssey).
  assert.ok(!L.isForKids('movie', [10751, 28], film('PG-13')));
  assert.ok(!L.isForKids('movie', [878, 9648, 12], film('G')));
  assert.ok(L.isForKids('movie', [16, 12], film('G')));
  // Niets bekend: geen kindertitel. Rommel mag niet breken.
  assert.ok(!L.isForKids('tv', undefined, {}));
  assert.ok(!L.isForKids('movie', [18], { release_dates: { results: [null, { iso_3166_1: 'US', release_dates: 'x' }] } }));
  assert.ok(L.whoMatches('tv', [18], {}, 'adult'));
  assert.ok(!L.whoMatches('tv', [18], {}, 'kids'));
  assert.ok(!L.whoMatches('tv', [10762], {}, 'adult'));
  assert.ok(L.whoMatches('tv', [10762], {}, 'any'));
});

test('kies voor mij: zin als genres', () => {
  assert.equal(L.moodGenres('movie', 'any'), null);
  assert.ok(L.moodMatches('movie', [99], 'any'));
  assert.ok(L.moodMatches('movie', [12, 35], 'lachen'));
  assert.ok(!L.moodMatches('movie', [18], 'lachen'));
  assert.ok(L.moodMatches('movie', [53], 'spanning'));
  assert.ok(!L.moodMatches('tv', [53], 'spanning'));
  assert.ok(L.moodMatches('tv', [10759], 'spanning'));
  assert.ok(L.moodMatches('tv', [18], 'meeslepend'));
  assert.ok(!L.moodMatches('tv', undefined, 'meeslepend'));
  // Onbekende zin telt als "maakt niet uit", zonder via het prototype te gaan.
  assert.equal(L.moodGenres('movie', 'toString'), null);
  assert.equal(L.moodGenres('movie', '__proto__'), null);
});

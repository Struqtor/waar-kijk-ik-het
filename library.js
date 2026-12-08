'use strict';

// Mijn lijst: kijklijst en voortgang. Zonder DOM, zodat `node --test` het kan testen.
// Hetzelfde formaat staat in localStorage (wkih.library) en in een back-up.
// Alles wat binnenkomt, uit de opslag of uit een bestand, gaat door cleanItem:
// onbekende velden vallen weg, id's moeten gehele getallen zijn, teksten worden ingekort.
const Library = (() => {
  const APP = 'waar-kijk-ik-het';
  const FORMAT = 1;
  const MAX_BYTES = 1024 * 1024;
  const MAX_ITEMS = 5000;
  const MAX_SEASONS = 100;
  const MAX_EPISODES = 2000;
  const MAX_TIME = Date.UTC(2100, 0, 1);
  const POSTER = /^\/[A-Za-z0-9_-]{1,100}\.(?:jpg|jpeg|png)$/;
  const YEAR = /^\d{4}$/;
  const OTHER_LANGS = ['fr'];
  const DATE = /^\d{4}-\d{2}-\d{2}$/;

  class LibraryError extends Error {
    constructor(kind) {
      super(kind);
      this.kind = kind;
    }
  }

  const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
  const isNum = (v, max) => Number.isSafeInteger(v) && v >= 0 && v <= max;
  const isId = (v) => Number.isSafeInteger(v) && v > 0 && v < 1e10;
  const time = (v) => (isNum(v, MAX_TIME) ? v : 0);
  const date = (v) => (typeof v === 'string' && DATE.test(v) ? v : '');
  const key = (t, id) => t + ':' + id;
  const byNumber = (a, b) => a - b;

  function text(v, max) {
    if (typeof v !== 'string') return '';
    return v.replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').trim().slice(0, max);
  }

  function cleanEps(raw) {
    const eps = {};
    if (!isObj(raw)) return eps;
    let seasons = 0;
    for (const [k, list] of Object.entries(raw)) {
      if (!/^\d{1,3}$/.test(k) || !Array.isArray(list)) continue;
      const nums = [...new Set(list.filter((e) => isNum(e, 9999)))].sort(byNumber).slice(0, MAX_EPISODES);
      if (!nums.length) continue;
      eps[Number(k)] = nums;
      if (++seasons >= MAX_SEASONS) break;
    }
    return eps;
  }

  function cleanItem(raw) {
    if (!isObj(raw)) return null;
    if (raw.t !== 'movie' && raw.t !== 'tv') return null;
    if (!isId(raw.id)) return null;
    const item = {
      t: raw.t,
      id: raw.id,
      title: text(raw.title, 300),
      poster: typeof raw.poster === 'string' && POSTER.test(raw.poster) ? raw.poster : null,
      year: typeof raw.year === 'string' && YEAR.test(raw.year) ? raw.year : '',
      added: time(raw.added),
      touched: time(raw.touched),
    };
    // De taal van titel en affiche. Zonder veld: Nederlands, zoals alles van voor 1.5.0.
    if (OTHER_LANGS.includes(raw.lang)) item.lang = raw.lang;
    if (raw.t === 'movie') {
      const watched = time(raw.watched);
      if (watched) item.watched = watched;
    } else {
      item.eps = cleanEps(raw.eps);
    }
    return item;
  }

  const empty = () => ({ items: new Map() });

  // Samenvoegen verliest nooit iets: afleveringen worden opgeteld, "gezien" blijft gezien.
  function mergeItem(a, b) {
    const out = { ...a };
    if (b.title) {
      out.title = b.title;
      if (b.lang) out.lang = b.lang;
      else delete out.lang;
    }
    if (b.poster) out.poster = b.poster;
    if (b.year) out.year = b.year;
    const added = [a.added, b.added].filter(Boolean);
    out.added = added.length ? Math.min(...added) : 0;
    out.touched = Math.max(a.touched, b.touched);
    if (a.t === 'movie') {
      const watched = Math.max(a.watched || 0, b.watched || 0);
      if (watched) out.watched = watched;
    } else {
      const eps = { ...a.eps };
      for (const [s, list] of Object.entries(b.eps)) eps[s] = [...(eps[s] || []), ...list];
      out.eps = cleanEps(eps);
    }
    return out;
  }

  function fromJSON(data) {
    if (!isObj(data) || data.app !== APP || !Array.isArray(data.items)) throw new LibraryError('format');
    if (data.v !== FORMAT) throw new LibraryError('version');
    if (data.items.length > MAX_ITEMS) throw new LibraryError('size');
    const lib = empty();
    let skipped = 0;
    for (const raw of data.items) {
      const item = cleanItem(raw);
      if (!item) {
        skipped++;
        continue;
      }
      const k = key(item.t, item.id);
      const old = lib.items.get(k);
      lib.items.set(k, old ? mergeItem(old, item) : item);
    }
    return { lib, skipped };
  }

  function parse(raw, maxBytes = MAX_BYTES) {
    if (typeof raw !== 'string') throw new LibraryError('format');
    if (raw.length > maxBytes) throw new LibraryError('size');
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new LibraryError('json');
    }
    return fromJSON(data);
  }

  function toJSON(lib, now) {
    const out = { app: APP, v: FORMAT };
    if (now) out.exported = new Date(now).toISOString();
    out.items = [...lib.items.values()].sort((a, b) => a.added - b.added);
    return out;
  }

  // Een back-up terugzetten: voegt toe en vult aan, wist niets.
  function merge(into, from) {
    let added = 0;
    let updated = 0;
    let skipped = 0;
    for (const [k, item] of from.items) {
      const old = into.items.get(k);
      if (!old) {
        if (into.items.size >= MAX_ITEMS) {
          skipped++;
          continue;
        }
        into.items.set(k, item);
        added++;
        continue;
      }
      const next = mergeItem(old, item);
      if (JSON.stringify(next) !== JSON.stringify(old)) {
        into.items.set(k, next);
        updated++;
      }
    }
    return { added, updated, skipped };
  }

  // De velden die de lijst bewaart, uit een zoekresultaat van TMDB in taal `lang`.
  function fromTmdb(r, lang) {
    if (!isObj(r)) return null;
    const day = r.release_date || r.first_air_date;
    return cleanItem({
      t: r.media_type,
      id: r.id,
      title: r.title || r.name || '',
      poster: r.poster_path,
      year: typeof day === 'string' ? day.slice(0, 4) : '',
      lang,
    });
  }

  const langOf = (item) => item.lang || 'nl';

  // Titel en affiche overnemen uit de gegevens van TMDB (/movie/{id} of /tv/{id}) in taal `lang`.
  // Je voortgang blijft zoals ze is. Geeft terug of er iets veranderde.
  function retitle(item, details, lang) {
    if (!item || langOf(item) === lang) return false;
    const now = fromTmdb({ ...details, media_type: item.t, id: item.id }, lang);
    if (!now?.title) return false;
    item.title = now.title;
    if (now.poster) item.poster = now.poster;
    if (now.lang) item.lang = now.lang;
    else delete item.lang;
    return true;
  }

  const get = (lib, t, id) => lib.items.get(key(t, id)) || null;

  function add(lib, meta, now) {
    const k = key(meta.t, meta.id);
    let item = lib.items.get(k);
    if (!item) {
      if (lib.items.size >= MAX_ITEMS) throw new LibraryError('full');
      item = cleanItem({ t: meta.t, id: meta.id, title: meta.title, poster: meta.poster, year: meta.year, lang: meta.lang, added: now, touched: now });
      if (!item) return null;
      lib.items.set(k, item);
    }
    return item;
  }

  const remove = (lib, t, id) => lib.items.delete(key(t, id));

  // Een film aan- of afvinken. Aanvinken zet hem ook op de lijst.
  function setWatched(lib, meta, on, now) {
    const item = on ? add(lib, meta, now) : get(lib, meta.t, meta.id);
    if (!item || item.t !== 'movie') return item;
    if (on) item.watched = now;
    else delete item.watched;
    item.touched = now;
    return item;
  }

  // Afleveringen van één seizoen aan- of afvinken. Aanvinken zet de serie ook op de lijst.
  function setEpisodes(lib, meta, season, episodes, on, now) {
    if (!isNum(season, 999)) return null;
    const item = on ? add(lib, meta, now) : get(lib, meta.t, meta.id);
    if (!item || item.t !== 'tv') return item;
    if (on && !item.eps[season] && Object.keys(item.eps).length >= MAX_SEASONS) return item;
    const set = new Set(item.eps[season] || []);
    for (const e of episodes) {
      if (!isNum(e, 9999)) continue;
      if (on) set.add(e);
      else set.delete(e);
    }
    const list = [...set].sort(byNumber).slice(0, MAX_EPISODES);
    if (list.length) item.eps[season] = list;
    else delete item.eps[season];
    if (on) item.touched = now;
    return item;
  }

  const isSeen = (item, season, episode) => Boolean(item?.eps?.[season]?.includes(episode));

  // Geziene afleveringen, zonder specials (seizoen 0).
  function seenCount(item, season) {
    if (!item?.eps) return 0;
    if (season != null) return item.eps[season]?.length || 0;
    return Object.entries(item.eps).reduce((n, [s, list]) => n + (s === '0' ? 0 : list.length), 0);
  }

  /* ---------- Berekeningen op de seriegegevens van TMDB (/tv/{id}) ---------- */

  function regularSeasons(show) {
    return (Array.isArray(show?.seasons) ? show.seasons : [])
      .filter((s) => isObj(s) && isNum(s.season_number, 999) && s.season_number >= 1)
      .map((s) => ({
        season: s.season_number,
        count: isNum(s.episode_count, 1e6) ? Math.min(s.episode_count, MAX_EPISODES) : 0,
        date: date(s.air_date),
      }))
      .sort((a, b) => a.season - b.season);
  }

  function episodeRef(e) {
    if (!isObj(e) || !isNum(e.season_number, 999) || !isNum(e.episode_number, 9999)) return null;
    return {
      season: e.season_number,
      episode: e.episode_number,
      name: text(e.name, 200),
      overview: text(e.overview, 2000),
      runtime: isNum(e.runtime, 1000) ? e.runtime : 0,
      date: date(e.air_date),
    };
  }

  // Zonder vertaling geeft TMDB "Aflevering 3", "Épisode 3" of "Episode 3" als naam en geen inhoud.
  const GENERIC_NAME = /^(?:aflevering|[eé]pisode)\s*\d+$/i;
  const hasName = (ep) => Boolean(ep?.name) && !GENERIC_NAME.test(ep.name);
  const lacksText = (eps) => eps.some((ep) => !hasName(ep) || !ep.overview);

  // Vul ontbrekende namen en inhoud aan uit dezelfde afleveringen in een andere taal.
  // `nameLang` en `overviewLang` zeggen welke tekst uit die andere taal komt.
  function fillText(eps, other, lang) {
    const byNumber = new Map(other.map((ep) => [ep.episode, ep]));
    return eps.map((ep) => {
      const alt = byNumber.get(ep.episode);
      if (!alt) return ep;
      const out = { ...ep };
      if (!hasName(ep) && hasName(alt)) {
        out.name = alt.name;
        out.nameLang = lang;
      }
      if (!ep.overview && alt.overview) {
        out.overview = alt.overview;
        out.overviewLang = lang;
      }
      return out;
    });
  }

  // Hoeveel afleveringen van een seizoen al uitgezonden zijn, volgens last_episode_to_air.
  // Een aantal, geen nummers: bij sommige series telt TMDB door over de seizoenen heen
  // (One Piece, seizoen 2, begint bij aflevering 62).
  function airedCount(show, season, today) {
    const s = regularSeasons(show).find((x) => x.season === season);
    if (!s) return 0;
    const last = episodeRef(show.last_episode_to_air);
    if (last && last.season >= 1) {
      if (season < last.season) return s.count;
      if (season === last.season) return Math.min(last.episode, s.count || MAX_EPISODES);
      return 0;
    }
    return s.date && s.date <= today ? s.count : 0;
  }

  function airedTotal(show, today) {
    return regularSeasons(show).reduce((n, s) => n + airedCount(show, s.season, today), 0);
  }

  // Is deze aflevering (uit /tv/{id}/season/{n}) al uit?
  function isOut(ep, show, today) {
    if (ep.date && ep.date <= today) return true;
    const last = episodeRef(show?.last_episode_to_air);
    if (!last || last.season < 1) return false;
    return ep.season < last.season || (ep.season === last.season && ep.episode <= last.episode);
  }

  // Zolang een seizoen niet geladen is, kennen we de echte nummers niet: neem 1, 2, 3… aan,
  // met als laatste de aflevering waarvan TMDB zegt dat ze het laatst uitkwam.
  function guessNumbers(show, season, today) {
    const n = airedCount(show, season, today);
    const list = Array.from({ length: n }, (_, i) => i + 1);
    const last = episodeRef(show?.last_episode_to_air);
    if (n && last?.season === season && last.episode > n) list[n - 1] = last.episode;
    return list;
  }

  // De volgende aflevering: de eerste die al uit is en die je nog niet zag, ook als je er een oversloeg.
  // Voor Verder en voor Kies voor mij. `known` geeft per geladen seizoen de echte nummers die al uit zijn;
  // staat het gevonden seizoen daar niet in, dan is het antwoord een gok en moet dat seizoen eerst geladen worden.
  // `left` telt alle niet-geziene afleveringen die al uit zijn; `started` zegt of je al iets zag.
  function nextEpisode(item, show, today, known = new Map()) {
    let next = null;
    let left = 0;
    for (const { season } of regularSeasons(show)) {
      const seen = new Set(item?.eps?.[season] || []);
      const out = known.get(season) || guessNumbers(show, season, today);
      const open = out.filter((episode) => !seen.has(episode));
      if (open.length) next ||= { season, episode: open[0] };
      // Niet geladen: de nummers zijn een gok, maar de aantallen kloppen wel.
      left += known.has(season) ? open.length : Math.max(0, out.length - seen.size);
    }
    return next ? { ...next, left, started: seenCount(item) > 0 } : null;
  }

  /* ---------- Kies voor mij: "Waar heb je zin in?" als genres van TMDB ---------- */

  // Films en series hebben bij TMDB deels andere genres (series: geen thriller, wel "Action & Adventure").
  const MOODS = {
    lachen: { movie: [35], tv: [35] },
    spanning: { movie: [28, 53, 80, 9648, 27], tv: [80, 9648, 10759] },
    meeslepend: { movie: [18, 10749, 36, 10752], tv: [18] },
  };
  const moodGenres = (t, mood) => (Object.hasOwn(MOODS, mood) && MOODS[mood][t]) || null;
  function moodMatches(t, genreIds, mood) {
    const wanted = moodGenres(t, mood);
    return !wanted || (Array.isArray(genreIds) && genreIds.some((id) => wanted.includes(id)));
  }

  /* ---------- Kies voor mij: "Voor wie?" ---------- */

  // Genre alleen volstaat niet: Pokémon staat bij TMDB als animatie en actie, niet als Kids. Daarom ook de
  // Amerikaanse leeftijd, want die is bij TMDB het vaakst ingevuld. Een hoge leeftijd wint van het genre.
  const KIDS_GENRES = { movie: [10751], tv: [10762, 10751] };
  const ANIMATION = 16;
  const RATED_KIDS = ['TV-Y', 'TV-Y7', 'TV-Y7-FV'];
  const RATED_ALL = ['G', 'TV-G'];
  const RATED_GROWN = ['PG-13', 'R', 'NC-17', 'TV-14', 'TV-MA'];

  // De Amerikaanse leeftijden uit content_ratings (serie) of release_dates (film).
  function usRatings(t, details) {
    const list = (t === 'tv' ? details?.content_ratings : details?.release_dates)?.results;
    const us = (Array.isArray(list) ? list : []).filter((r) => r?.iso_3166_1 === 'US');
    if (t === 'tv') return us.map((r) => r.rating);
    return us.flatMap((r) => (Array.isArray(r.release_dates) ? r.release_dates : [])).map((d) => d?.certification);
  }

  function isForKids(t, genreIds, details) {
    const ratings = usRatings(t, details);
    const rated = (group) => ratings.some((r) => group.includes(r));
    const genre = (ids) => Array.isArray(genreIds) && genreIds.some((id) => ids.includes(id));
    if (rated(RATED_GROWN)) return false;
    return rated(RATED_KIDS) || genre(KIDS_GENRES[t]) || (genre([ANIMATION]) && rated(RATED_ALL));
  }

  function whoMatches(t, genreIds, details, who) {
    if (who === 'adult') return !isForKids(t, genreIds, details);
    if (who === 'kids') return isForKids(t, genreIds, details);
    return true;
  }

  function addDays(ymd, n) {
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
  }

  // De datum van vandaag op dit toestel, als JJJJ-MM-DD (zoals TMDB).
  function today(now = new Date()) {
    const p = (n) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
  }

  // "Net verschenen": de laatste aflevering, als ze de afgelopen `days` dagen uitkwam.
  // "Binnenkort": de volgende aflevering met een datum.
  function newEpisodes(show, day, days = 14) {
    const last = episodeRef(show?.last_episode_to_air);
    const next = episodeRef(show?.next_episode_to_air);
    const since = addDays(day, -days);
    return {
      recent: last && last.date && last.date >= since && last.date <= day ? last : null,
      upcoming: next && next.date && next.date >= day ? next : null,
    };
  }

  return {
    APP, MAX_BYTES, MAX_ITEMS, LibraryError,
    empty, parse, fromJSON, toJSON, merge, fromTmdb, langOf, retitle,
    get, add, remove, setWatched, setEpisodes, isSeen, seenCount,
    regularSeasons, episodeRef, hasName, lacksText, fillText, airedCount, airedTotal, isOut, nextEpisode, newEpisodes, addDays, today,
    moodGenres, moodMatches, KIDS_GENRES, isForKids, whoMatches,
  };
})();

if (typeof module === 'object' && module.exports) module.exports = Library;

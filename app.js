'use strict';

// Ook in index.html (?v= achter app.css, library.js en app.js) en in CHANGELOG.md.
const VERSION = '1.4.0';
const API = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p/';
const LANG = 'nl-NL';
// Offline land-uit-coördinaten (grenzen zitten in het bestand zelf), vastgepind met SRI-hash.
const CC_SRC = 'https://cdn.jsdelivr.net/npm/@rapideditor/country-coder@5.6.1/dist/country-coder.iife.js';
const CC_SRI = 'sha384-AEg1TWvjy0rd0sWIw3abe1ndRzAsJzTXrhG5cZjhp+drsxB3BWTPtgNrwlWi+EVo';

const LANES = [
  { key: 'sub', label: 'Abonnement', names: true, max: 6 },
  { key: 'free', label: 'Gratis', names: true, max: 4 },
  { key: 'rent', label: 'Huren', names: false, max: 6 },
  { key: 'buy', label: 'Kopen', names: false, max: 6 },
];
// Per land: diensten van eigen bodem eerst in "Mijn diensten" (herkend op naam, enkel voor de volgorde),
// en diensten die TMDB niet kent. Van die laatste is het aanbod onbekend: de app geeft alleen een zoeklink.
const LOCAL = {
  BE: {
    local: ['VRT MAX', 'VTM GO', 'RTL Play', 'RTBF Auvio', 'Telenet', 'Be TV Go'],
    extra: [
      // Play (ex-GoPlay) neemt geen zoekterm uit de link over.
      { id: 'x-play', name: 'Play', url: 'https://www.play.tv/zoeken' },
      { id: 'x-streamz', name: 'Streamz', url: 'https://www.streamz.be/streamz/zoeken', param: 'query' },
      // Arte heeft geen Nederlandstalige site.
      { id: 'x-arte', name: 'Arte', url: 'https://www.arte.tv/fr/search/', param: 'q' },
    ],
  },
};
const EXTRA_HOSTS = new Set(['www.play.tv', 'www.streamz.be', 'www.arte.tv']);
const SOURCE_LABEL = { gps: 'GPS', manual: 'Gekozen', taal: 'Geschat' };
const MESSAGES = {
  auth: 'TMDB herkent je sleutel niet. Kopieer het API Read Access Token opnieuw en plak het hieronder.',
  rate: 'TMDB krijgt even te veel verzoeken. Probeer het over een paar seconden opnieuw.',
  offline: 'Geen verbinding met TMDB. Controleer je internetverbinding.',
  http: 'TMDB gaf een fout terug. Probeer het later opnieuw.',
};

const $ = (sel) => document.querySelector(sel);

const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem('wkih.' + key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try { localStorage.setItem('wkih.' + key, JSON.stringify(value)); } catch { /* opslag geblokkeerd */ }
  },
  del(key) {
    try { localStorage.removeItem('wkih.' + key); } catch { /* opslag geblokkeerd */ }
  },
};

const regionNames = (() => {
  try { return new Intl.DisplayNames(['nl'], { type: 'region' }); } catch { return null; }
})();
function countryName(code) {
  try { return regionNames?.of(code) || code; } catch { return code; }
}
function languageCountry() {
  for (const tag of navigator.languages || [navigator.language]) {
    const m = /-([a-z]{2})\b/i.exec(tag || '');
    if (m) return m[1].toUpperCase();
  }
  return 'BE';
}

const AVAIL = ['all', 'here', 'mine'];
const TABS = { ontdek: '#list', lijst: '#lib', verder: '#next', nieuw: '#new', kies: '#pick' };
// Kies voor mij: de drie vragen en hun antwoorden. De eerste is telkens "maakt niet uit".
const PICK = {
  who: ['adult', 'kids', 'any'],
  mood: ['any', 'lachen', 'spanning', 'meeslepend'],
  type: ['any', 'movie', 'tv'],
  where: ['any', 'mine', 'free'],
};
function loadPickAnswers() {
  const saved = store.get('pick', null);
  const out = {};
  for (const [q, options] of Object.entries(PICK)) out[q] = options.includes(saved?.[q]) ? saved[q] : options[0];
  return out;
}

const state = {
  token: store.get('token', ''),
  country: store.get('country', null) || { code: languageCountry(), source: 'taal' },
  subs: new Set(store.get('subs', [])),
  avail: AVAIL.includes(store.get('avail')) ? store.get('avail') : 'all',
  tab: Object.hasOwn(TABS, store.get('tab')) ? store.get('tab') : 'ontdek',
  pick: loadPickAnswers(),
  type: 'all',
  query: '',
  regions: null,
  subsList: null,
  located: false,
};
// Kaarten in Ontdek, in Mijn lijst, en de rijen van Verder en Nieuw. Allemaal met een fill()
// die het aanbod opnieuw tekent als het land of je diensten veranderen.
let cards = [];
let libCards = [];
let rows = [];

/* ---------- Mijn lijst: opslag ---------- */

const LIB_KEY = 'wkih.library';
let lib = loadLibrary();
let persistAsked = false;

function loadLibrary() {
  let raw = null;
  try { raw = localStorage.getItem(LIB_KEY); } catch { return Library.empty(); }
  if (!raw) return Library.empty();
  try {
    return Library.parse(raw, 8 * Library.MAX_BYTES).lib;
  } catch {
    // Onleesbaar: bewaar een kopie, zodat de volgende keer opslaan niets definitief wist.
    try { localStorage.setItem(LIB_KEY + '.kapot', raw); } catch { /* opslag vol */ }
    return Library.empty();
  }
}

function saveLibrary() {
  try {
    localStorage.setItem(LIB_KEY, JSON.stringify(Library.toJSON(lib)));
  } catch {
    showNotice('Je lijst kon niet bewaard worden op dit toestel. Maak een back-up via Mijn lijst.');
    return false;
  }
  // Vraag de browser de gegevens niet zomaar op te ruimen. Safari beslist dat zelf.
  if (lib.items.size && !persistAsked) {
    persistAsked = true;
    try { navigator.storage?.persist?.().catch(() => {}); } catch { /* niet ondersteund */ }
  }
  return true;
}

// Eén wijziging aan de lijst: uitvoeren, bewaren, en elke kaart op het scherm bijwerken.
function libEdit(fn) {
  try {
    fn();
  } catch (e) {
    if (e?.kind === 'full') {
      showNotice(`Je lijst is vol: er passen ${Library.MAX_ITEMS} titels op.`);
      return false;
    }
    throw e;
  }
  saveLibrary();
  libChanged();
  return true;
}

function libChanged() {
  for (const card of cards) card.syncLib();
  for (const card of libCards) card.syncLib();
}

const metaOf = (it) => ({ t: it.t, id: it.id, title: it.title, poster: it.poster, year: it.year });
const asTmdb = (it) => ({ media_type: it.t, id: it.id, title: it.title, poster_path: it.poster, release_date: it.year });

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : String(kid));
  }
  return el;
}

/* ---------- TMDB ---------- */

class ApiError extends Error {
  constructor(kind, status) {
    super(kind);
    this.kind = kind;
    this.status = status;
  }
}

async function api(path, params = {}, signal) {
  const url = new URL(API + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const headers = { accept: 'application/json' };
  // v3-sleutel (32 hex) gaat als parameter, het Read Access Token als Bearer.
  if (/^[a-f0-9]{32}$/i.test(state.token)) url.searchParams.set('api_key', state.token);
  else headers.authorization = 'Bearer ' + state.token;
  let res;
  try {
    res = await fetch(url, { headers, signal, referrerPolicy: 'no-referrer', credentials: 'omit' });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError('offline');
  }
  if (res.status === 401) throw new ApiError('auth', 401);
  if (res.status === 429) throw new ApiError('rate', 429);
  if (!res.ok) throw new ApiError('http', res.status);
  return res.json();
}

function limiter(max) {
  let active = 0;
  const queue = [];
  const next = () => {
    if (active >= max || !queue.length) return;
    active++;
    const { fn, resolve, reject } = queue.shift();
    Promise.resolve().then(fn).then(resolve, reject).finally(() => {
      active--;
      next();
    });
  };
  return (fn) => new Promise((resolve, reject) => {
    queue.push({ fn, resolve, reject });
    next();
  });
}
const enqueue = limiter(6);

const providerCache = new Map();
function getProviders(item) {
  const key = item.media_type + ':' + item.id;
  let p = providerCache.get(key);
  if (!p) {
    p = api(`/${item.media_type}/${item.id}/watch/providers`).then((r) => r.results || {});
    p.catch(() => providerCache.delete(key));
    providerCache.set(key, p);
  }
  return p;
}

// Seriegegevens (seizoenen, laatste en volgende aflevering) met het aanbod erbij, in één verzoek.
// Verder en Nieuw hangen ervan af, dus na 6 uur halen we ze opnieuw op.
const SHOW_TTL = 6 * 60 * 60 * 1000;
const showCache = new Map();
function getShow(id) {
  const hit = showCache.get(id);
  if (hit && Date.now() - hit.at < SHOW_TTL) return hit.p;
  const p = api(`/tv/${id}`, { language: LANG, append_to_response: 'watch/providers,content_ratings' }).then((show) => {
    const prov = show['watch/providers']?.results;
    if (prov) providerCache.set('tv:' + id, Promise.resolve(prov));
    return show;
  });
  p.catch(() => showCache.delete(id));
  showCache.set(id, { at: Date.now(), p });
  return p;
}

// De afleveringen van een seizoen. Ontbreken Nederlandse namen of inhoud (bij veel series),
// dan vult een tweede verzoek ze aan in het Engels.
const FALLBACK_LANG = 'en-US';
// Filmgegevens (genres, leeftijd, korte inhoud) met het aanbod erbij, voor Kies voor mij.
const movieCache = new Map();
function getMovie(id) {
  const hit = movieCache.get(id);
  if (hit && Date.now() - hit.at < SHOW_TTL) return hit.p;
  const p = api(`/movie/${id}`, { language: LANG, append_to_response: 'watch/providers,release_dates' }).then((movie) => {
    const prov = movie['watch/providers']?.results;
    if (prov) providerCache.set('movie:' + id, Promise.resolve(prov));
    return movie;
  });
  p.catch(() => movieCache.delete(id));
  movieCache.set(id, { at: Date.now(), p });
  return p;
}

const seasonCache = new Map();
function getSeason(id, season) {
  const key = id + ':' + season;
  const hit = seasonCache.get(key);
  if (hit && Date.now() - hit.at < SHOW_TTL) return hit.p;
  const episodes = (data) => (data.episodes || []).map(Library.episodeRef).filter((e) => e && e.season === season);
  const p = api(`/tv/${id}/season/${season}`, { language: LANG })
    .then(async (data) => {
      const eps = episodes(data);
      if (!Library.lacksText(eps)) return eps;
      try {
        const en = await api(`/tv/${id}/season/${season}`, { language: FALLBACK_LANG });
        return Library.fillText(eps, episodes(en), 'en');
      } catch {
        return eps;
      }
    });
  p.catch(() => seasonCache.delete(key));
  seasonCache.set(key, { at: Date.now(), p });
  return p;
}

// De volgende aflevering van een serie op je lijst, met de echte afleveringsnummers van TMDB.
// Laadt een seizoen pas als daar volgens het aantal nog iets te zien is.
async function findNext(it, show, today) {
  const known = new Map();
  for (;;) {
    const next = Library.nextEpisode(Library.get(lib, 'tv', it.id) || it, show, today, known);
    if (!next || known.has(next.season)) return next;
    const eps = await enqueue(() => getSeason(it.id, next.season));
    known.set(next.season, eps.filter((ep) => Library.isOut(ep, show, today)).map((ep) => ep.episode));
  }
}

// Aanbod laden voor een kaart of rij. `lazy`: pas als ze bijna in beeld komt (Mijn lijst kan lang zijn).
const lazyJobs = new WeakMap();
const lazyObserver = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      lazyObserver.unobserve(entry.target);
      lazyJobs.get(entry.target)?.();
      lazyJobs.delete(entry.target);
    }
  }, { rootMargin: '600px 0px' })
  : null;

function loadCard(card, item, lazy) {
  const run = () => enqueue(() => (card.el.isConnected ? getProviders(item) : null))
    .then((res) => {
      if (!res) return;
      card.results = res;
      card.fill();
    })
    .catch((e) => card.fail(e));
  if (lazy && lazyObserver) {
    lazyJobs.set(card.el, run);
    lazyObserver.observe(card.el);
  } else {
    run();
  }
}

/* ---------- Lijst ---------- */

// TMDB geeft hoogstens 500 pagina's terug.
const MAX_PAGE = 500;
const paging = { page: 0, total: 0, seen: new Set() };

let listCtl;
async function loadList(more = false) {
  if (!state.token) return;
  listCtl?.abort();
  listCtl = new AbortController();
  const { signal } = listCtl;
  const q = state.query.trim();
  const t = state.type;
  const page = more ? paging.page + 1 : 1;
  const results = $('#results');
  const moreBtn = $('#more-btn');
  $('#list-title').textContent = q ? `Resultaten voor “${q}”` : 'Populair deze week';
  if (more) {
    moreBtn.disabled = true;
    moreBtn.textContent = 'Laden…';
  } else {
    results.setAttribute('aria-busy', 'true');
    moreBtn.hidden = true;
  }
  try {
    const data = q
      ? await api(t === 'all' ? '/search/multi' : `/search/${t}`, { query: q, language: LANG, include_adult: 'false', page }, signal)
      : await api(`/trending/${t}/week`, { language: LANG, page }, signal);
    const items = (data.results || [])
      .map((r) => ({ ...r, media_type: r.media_type || t }))
      .filter((r) => r.media_type === 'movie' || r.media_type === 'tv');
    paging.page = page;
    paging.total = Math.min(data.total_pages || 1, MAX_PAGE);
    hideNotice();
    if (more) appendItems(items);
    else renderList(items, q);
  } catch (e) {
    if (e.name !== 'AbortError') handleError(e);
  } finally {
    if (!signal.aborted) {
      results.removeAttribute('aria-busy');
      moreBtn.disabled = false;
      moreBtn.textContent = 'Meer laden';
      moreBtn.hidden = !cards.length || paging.page >= paging.total;
      updateFilterNote();
    }
  }
}

function renderList(items, q) {
  const ol = $('#results');
  cards = [];
  paging.seen.clear();
  ol.replaceChildren();
  if (!items.length) {
    ol.append(h('li', { class: 'empty' }, q
      ? `Niets gevonden voor “${q}”. Probeer een andere spelling of de originele titel.`
      : 'Geen titels gevonden.'));
    return;
  }
  appendItems(items);
}

function appendItems(items) {
  const ol = $('#results');
  for (const item of items) {
    // Een volgende pagina kan titels herhalen als de lijst intussen verschoof.
    const key = item.media_type + ':' + item.id;
    if (paging.seen.has(key)) continue;
    paging.seen.add(key);
    const card = buildCard(item);
    cards.push(card);
    card.li = h('li', null, card.el);
    applyFilter(card);
    ol.append(card.li);
    loadCard(card, item, false);
  }
}

function refillAll() {
  for (const card of [...cards, ...libCards, ...rows]) if (card.results) card.fill();
  updateFilterNote();
}

/* ---------- Filter ---------- */

function matches(v) {
  if (state.avail === 'here') return v.any;
  if (state.avail === 'mine') return v.mine.length > 0;
  return true;
}

// Een kaart die nog laadt, blijft verborgen zolang de filter aanstaat: zo verspringt er niets.
// Een kaart waarvan het aanbod niet laadde, blijft zichtbaar, met de foutmelding.
function applyFilter(card) {
  if (!card.li) return;
  card.li.hidden = card.v ? !matches(card.v) : !card.failed && state.avail !== 'all';
}

function updateFilterNote() {
  const note = $('#filter-note');
  let text = '';
  if (state.avail !== 'all' && cards.length) {
    const hidden = cards.filter((c) => c.v && !matches(c.v)).length;
    const pending = cards.filter((c) => !c.v && !c.failed).length;
    const visible = cards.length - hidden - pending;
    const more = paging.page < paging.total;
    if (state.avail === 'mine' && ![...state.subs].some((id) => typeof id === 'number')) {
      text = 'Je hebt nog geen diensten aangevinkt. Kies ze via Mijn diensten bovenaan.';
    } else if (hidden) {
      const why = state.avail === 'here' ? `niet te zien in ${countryName(state.country.code)}` : 'niet in jouw diensten';
      text = `${hidden} van ${cards.length} titels verborgen: ${why}.`;
      if (!visible && !pending) text += more ? ' Tik op “Meer laden” voor meer titels.' : '';
    } else if (pending) {
      text = 'Beschikbaarheid laden…';
    }
  }
  if (note.textContent !== text) note.textContent = text;
  note.hidden = !text;
}

function setAvail(value) {
  state.avail = value;
  store.set('avail', value);
  document.querySelectorAll('[data-avail]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.avail === value)));
  cards.forEach(applyFilter);
  updateFilterNote();
}

function poster(item, title) {
  const placeholder = () => h('span', { class: 'poster poster-none', 'aria-hidden': 'true' }, title.slice(0, 1));
  if (!item.poster_path) return placeholder();
  const img = h('img', {
    class: 'poster', src: IMG + 'w154' + item.poster_path, alt: '',
    loading: 'lazy', decoding: 'async', width: '64', height: '96',
  });
  img.addEventListener('error', () => img.replaceWith(placeholder()), { once: true });
  return img;
}

function buildCard(item) {
  const title = item.title || item.name || 'Zonder titel';
  const year = (item.release_date || item.first_air_date || '').slice(0, 4);
  const kind = item.media_type === 'tv' ? 'Serie' : 'Film';
  const meta = Library.fromTmdb(item);
  const status = h('span', { class: 'status' });
  const avail = h('span', { class: 'avail' }, h('span', { class: 'loading' }, 'Beschikbaarheid laden…'));
  const info = h('div', { class: 'detail-info' }, h('p', { class: 'hint' }, 'Beschikbaarheid laden…'));
  const actions = meta ? libActions(meta) : null;
  const seasons = meta?.t === 'tv' ? seasonsBlock(meta) : null;
  const el = h('details', { class: 'card' },
    h('summary', null,
      poster(item, title),
      h('span', { class: 'info' },
        h('h3', { class: 'title' }, title),
        h('span', { class: 'meta' }, [kind, year].filter(Boolean).join(' · '), status),
        avail),
      h('span', { class: 'chev', 'aria-hidden': 'true' })),
    h('div', { class: 'detail' }, actions?.el, info, seasons?.el));
  if (seasons) el.addEventListener('toggle', () => { if (el.open) seasons.load(); });
  const card = {
    el,
    li: null,
    results: null,
    v: null,
    failed: false,
    fill() {
      card.v = view(card.results);
      avail.replaceChildren(...summary(card.v));
      info.replaceChildren(...details(item, card.v));
      applyFilter(card);
      updateFilterNote();
    },
    fail(e) {
      card.failed = true;
      avail.replaceChildren(h('span', { class: 'none' }, 'Beschikbaarheid kon niet geladen worden.'));
      applyFilter(card);
      updateFilterNote();
      if (e?.kind === 'auth' || e?.kind === 'offline') handleError(e);
    },
    // Na een wijziging aan de lijst: label, knoppen en vinkjes bijwerken, zonder de kaart te sluiten.
    syncLib() {
      const it = meta && Library.get(lib, meta.t, meta.id);
      status.textContent = it ? statusText(it) : '';
      status.hidden = !it;
      actions?.sync();
      seasons?.sync();
    },
  };
  card.syncLib();
  return card;
}

function statusText(it) {
  if (it.t === 'movie') return it.watched ? 'Gezien' : 'Op je lijst';
  const n = Library.seenCount(it);
  return n ? `Op je lijst · ${n} afl. gezien` : 'Op je lijst';
}

/* ---------- Mijn lijst: knoppen op een kaart ---------- */

function libActions(meta) {
  const listBtn = h('button', { class: 'tog tog-add', type: 'button', 'aria-pressed': 'false' }, 'Op mijn lijst');
  const seenBtn = meta.t === 'movie' ? h('button', { class: 'tog', type: 'button', 'aria-pressed': 'false' }, 'Gezien') : null;
  listBtn.addEventListener('click', () => {
    const it = Library.get(lib, meta.t, meta.id);
    if (!it) {
      libEdit(() => Library.add(lib, meta, Date.now()));
      return;
    }
    const n = Library.seenCount(it);
    if (n && !confirm(`${meta.title || 'Deze serie'} van je lijst halen? Je ${n} geziene ${n === 1 ? 'aflevering wordt' : 'afleveringen worden'} ook gewist.`)) return;
    libEdit(() => Library.remove(lib, meta.t, meta.id));
  });
  seenBtn?.addEventListener('click', () => {
    const on = seenBtn.getAttribute('aria-pressed') !== 'true';
    libEdit(() => Library.setWatched(lib, meta, on, Date.now()));
  });
  return {
    el: h('div', { class: 'actions' }, listBtn, seenBtn),
    sync() {
      const it = Library.get(lib, meta.t, meta.id);
      listBtn.setAttribute('aria-pressed', String(Boolean(it)));
      seenBtn?.setAttribute('aria-pressed', String(Boolean(it?.watched)));
    },
  };
}

/* ---------- Mijn lijst: seizoenen en afleveringen ---------- */

const dateFmt = new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'short', year: 'numeric' });
const dayFmt = new Intl.DateTimeFormat('nl-BE', { weekday: 'short', day: 'numeric', month: 'short' });
function toDate(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function fmtDate(ymd) {
  return ymd ? dateFmt.format(toDate(ymd)) : '';
}
// "vandaag", "morgen", "gisteren", anders "di 18 nov.".
function fmtDay(ymd, today) {
  if (!ymd) return '';
  if (ymd === today) return 'vandaag';
  if (ymd === Library.addDays(today, 1)) return 'morgen';
  if (ymd === Library.addDays(today, -1)) return 'gisteren';
  return dayFmt.format(toDate(ymd)) + (ymd.slice(0, 4) === today.slice(0, 4) ? '' : ' ' + ymd.slice(0, 4));
}

// "Afl. 3: De val", of met seizoen "S2 · afl. 3: De val". Zonder echte naam: "Aflevering 3".
function epTitle(ep, withSeason) {
  const name = Library.hasName(ep) ? ep.name : '';
  if (withSeason) return `S${ep.season} · afl. ${ep.episode}` + (name ? ': ' + name : '');
  return name ? `Afl. ${ep.episode}: ${name}` : `Aflevering ${ep.episode}`;
}

// Korte inhoud en duur. Tekst in het Engels krijgt lang="en" en een vermelding.
function epDetails(ep) {
  const facts = [];
  if (ep.runtime) facts.push(`${ep.runtime} min`);
  if (ep.overviewLang === 'en' || ep.nameLang === 'en') facts.push('in het Engels: TMDB heeft geen Nederlandse tekst');
  return [
    ep.overview
      ? h('p', { class: 'ep-overview', lang: ep.overviewLang || null }, ep.overview)
      : h('p', { class: 'hint' }, 'TMDB heeft nog geen korte inhoud van deze aflevering.'),
    facts.length ? h('p', { class: 'hint' }, facts.join(' · ')) : null,
  ].filter(Boolean);
}

function toggleOpen(btn, body) {
  const open = btn.getAttribute('aria-expanded') !== 'true';
  btn.setAttribute('aria-expanded', String(open));
  body.hidden = !open;
}

// Een aflevering in Verder of Nieuw: een knop met de naam, die de korte inhoud openklapt.
// Naam en inhoud komen uit het seizoen (met de Engelse aanvulling), zodra dat geladen is.
function episodeLine(id) {
  const title = h('span', { class: 'ep-title' });
  const btn = h('button', { class: 'ep-toggle', type: 'button', 'aria-expanded': 'false' }, title);
  const body = h('div', { class: 'ep-body' });
  body.hidden = true;
  btn.addEventListener('click', () => toggleOpen(btn, body));
  let run = 0;
  const show = (ep) => {
    title.textContent = epTitle(ep, true);
    if (ep.nameLang) title.setAttribute('lang', ep.nameLang);
    else title.removeAttribute('lang');
    body.replaceChildren(...epDetails(ep));
  };
  return {
    btn,
    body,
    set(ep) {
      const mine = ++run;
      btn.hidden = !ep;
      btn.setAttribute('aria-expanded', 'false');
      body.hidden = true;
      if (!ep) return;
      show(ep);
      enqueue(() => getSeason(id, ep.season))
        .then((eps) => {
          const full = eps.find((e) => e.episode === ep.episode);
          if (mine === run && full) show({ ...ep, ...full, date: full.date || ep.date });
        })
        .catch(() => { /* naam en inhoud zijn een extraatje */ });
    },
  };
}

function seasonsBlock(meta) {
  const body = h('div', null, h('p', { class: 'hint' }, 'Seizoenen laden…'));
  const el = h('div', { class: 'block seasons' }, h('h4', null, 'Afleveringen'), body);
  let loading = null;
  let seasonRows = [];
  function load() {
    loading ||= getShow(meta.id)
      .then((show) => {
        const today = Library.today();
        const seasons = Library.regularSeasons(show);
        if (!seasons.length) {
          body.replaceChildren(h('p', { class: 'hint' }, 'TMDB kent nog geen afleveringen van deze serie.'));
          return;
        }
        seasonRows = seasons.map((s) => seasonRow(meta, show, s, today));
        body.replaceChildren(h('ul', { class: 'season-list' }, seasonRows.map((r) => r.el)));
      })
      .catch((e) => {
        loading = null;
        body.replaceChildren(h('p', { class: 'hint' }, MESSAGES[e.kind] || MESSAGES.http));
      });
    return loading;
  }
  return { el, load, sync() { seasonRows.forEach((r) => r.sync()); } };
}

function seasonRow(meta, show, s, today) {
  const aired = Library.airedCount(show, s.season, today);
  const count = h('span', { class: 'season-count' });
  const toggle = h('button', { class: 'season-toggle', type: 'button', 'aria-expanded': 'false' },
    h('span', null, `Seizoen ${s.season}`), count);
  const allBtn = h('button', { class: 'tog tog-sm', type: 'button', 'aria-pressed': 'false' }, 'Alles gezien');
  const list = h('ul', { class: 'eps' });
  list.hidden = true;
  const el = h('li', { class: 'season' }, h('div', { class: 'season-head' }, toggle, allBtn), list);
  const boxes = new Map();
  let episodes = null;
  let loading = null;

  const isOut = (ep) => Library.isOut(ep, show, today);
  const airedList = () => episodes.filter(isOut).map((ep) => ep.episode);

  function sync() {
    const it = Library.get(lib, 'tv', meta.id);
    // Zolang het seizoen niet geladen is, kennen we alleen het aantal, niet de nummers.
    const nums = episodes && airedList();
    const total = nums ? nums.length : aired;
    const seen = nums
      ? nums.filter((e) => Library.isSeen(it, s.season, e)).length
      : Math.min(Library.seenCount(it, s.season), total);
    count.textContent = total ? `${seen}/${total}` : 'nog niet uit';
    allBtn.disabled = !total;
    allBtn.setAttribute('aria-pressed', String(total > 0 && seen === total));
    for (const [e, box] of boxes) box.checked = Library.isSeen(it, s.season, e);
  }

  function load() {
    loading ||= getSeason(meta.id, s.season)
      .then((eps) => {
        episodes = eps;
        list.replaceChildren(...(eps.length
          ? eps.map(epRow)
          : [h('li', { class: 'hint' }, 'TMDB kent nog geen afleveringen van dit seizoen.')]));
        sync();
      })
      .catch((e) => {
        loading = null;
        throw e;
      });
    return loading;
  }

  // Vinkje links om af te vinken; tik op de naam voor de korte inhoud.
  function epRow(ep) {
    const out = isOut(ep);
    const box = h('input', { type: 'checkbox', disabled: !out, 'aria-label': 'Gezien: ' + epTitle(ep) });
    box.addEventListener('change', () => {
      libEdit(() => Library.setEpisodes(lib, meta, s.season, [ep.episode], box.checked, Date.now()));
    });
    boxes.set(ep.episode, box);
    let when = fmtDate(ep.date);
    if (!out) when = ep.date ? 'vanaf ' + when : 'datum onbekend';
    const body = h('div', { class: 'ep-body' }, epDetails(ep));
    body.hidden = true;
    const more = h('button', { class: 'ep-toggle', type: 'button', 'aria-expanded': 'false' },
      h('span', { class: 'ep-title', lang: ep.nameLang || null }, epTitle(ep)),
      h('span', { class: 'ep-date' }, when));
    more.addEventListener('click', () => toggleOpen(more, body));
    return h('li', { class: 'ep' + (out ? '' : ' is-future') },
      h('div', { class: 'ep-row' }, h('label', { class: 'ep-check' }, box), more),
      body);
  }

  toggle.addEventListener('click', async () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(open));
    list.hidden = !open;
    if (!open || episodes) return;
    list.replaceChildren(h('li', { class: 'hint' }, 'Afleveringen laden…'));
    try {
      await load();
    } catch (e) {
      list.replaceChildren(h('li', { class: 'hint' }, MESSAGES[e.kind] || MESSAGES.http));
    }
  });

  // Vinkt de echte afleveringsnummers aan, dus het seizoen moet eerst geladen zijn.
  allBtn.addEventListener('click', async () => {
    const on = allBtn.getAttribute('aria-pressed') !== 'true';
    if (!on) {
      const marked = Library.get(lib, 'tv', meta.id)?.eps[s.season] || [];
      if (marked.length > 1 && !confirm(`Alle afleveringen van seizoen ${s.season} weer op “niet gezien” zetten?`)) return;
      libEdit(() => Library.setEpisodes(lib, meta, s.season, marked, false, Date.now()));
      return;
    }
    allBtn.disabled = true;
    try {
      await load();
      const nums = airedList();
      if (nums.length) libEdit(() => Library.setEpisodes(lib, meta, s.season, nums, true, Date.now()));
    } catch (e) {
      handleError(e);
    } finally {
      sync();
    }
  });

  sync();
  return { el, sync };
}

const byPriority = (a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999);
function uniq(list) {
  const seen = new Set();
  return list.filter((p) => !seen.has(p.provider_id) && seen.add(p.provider_id));
}

function view(results) {
  const code = state.country.code;
  const r = results[code] || {};
  const lanes = {
    sub: uniq(r.flatrate || []).sort(byPriority),
    free: uniq([...(r.free || []), ...(r.ads || [])]).sort(byPriority),
    rent: uniq(r.rent || []).sort(byPriority),
    buy: uniq(r.buy || []).sort(byPriority),
  };
  const elsewhere = Object.entries(results)
    .filter(([c, v]) => c !== code && v.flatrate?.length)
    .map(([c, v]) => ({
      name: countryName(c),
      providers: uniq(v.flatrate).sort(byPriority),
      mine: v.flatrate.some((p) => state.subs.has(p.provider_id)),
    }))
    .sort((a, b) => (b.mine - a.mine) || a.name.localeCompare(b.name, 'nl'));
  return {
    code,
    link: /^https:\/\/www\.themoviedb\.org\//.test(r.link || '') ? r.link : null,
    lanes,
    // Ook de gratis baan: VRT MAX en VTM GO staan bij TMDB vaak als gratis of met reclame.
    mine: uniq([...lanes.sub, ...lanes.free]).filter((p) => state.subs.has(p.provider_id)),
    elsewhere,
    any: Object.values(lanes).some((l) => l.length),
  };
}

function chip(p, withName) {
  const mine = state.subs.has(p.provider_id);
  const el = h('span', {
    class: 'chip' + (withName ? '' : ' logo-only') + (mine ? ' is-mine' : ''),
    title: p.provider_name,
  });
  const name = () => h('span', null, p.provider_name);
  if (p.logo_path) {
    const img = h('img', {
      src: IMG + 'w92' + p.logo_path, alt: withName ? '' : p.provider_name,
      width: '20', height: '20', loading: 'lazy', decoding: 'async',
    });
    img.addEventListener('error', () => {
      img.remove();
      if (!withName) el.append(name());
    }, { once: true });
    el.append(img);
  }
  if (withName || !p.logo_path) el.append(name());
  return el;
}

function summary(v) {
  const out = [];
  if (v.mine.length) {
    out.push(h('span', { class: 'mine' }, 'In jouw abonnement: ' + v.mine.map((p) => p.provider_name).join(', ')));
  }
  if (!v.any) {
    const n = v.elsewhere.length;
    out.push(h('span', { class: 'none' }, `Niet te zien in ${countryName(v.code)}.`
      + (n ? ` Wel inbegrepen in ${n} ${n === 1 ? 'ander land' : 'andere landen'}.` : '')));
    return out;
  }
  const lanes = h('span', { class: 'lanes' });
  for (const lane of LANES) {
    const list = v.lanes[lane.key];
    if (!list.length) continue;
    const chips = h('span', { class: 'chips' }, list.slice(0, lane.max).map((p) => chip(p, lane.names)));
    if (list.length > lane.max) chips.append(h('span', { class: 'more' }, `+${list.length - lane.max}`));
    lanes.append(h('span', { class: 'lane' },
      h('span', { class: 'lane-label' }, h('span', { class: `key key-${lane.key}` }), lane.label),
      chips));
  }
  out.push(lanes);
  return out;
}

// De aangevinkte diensten zonder TMDB-gegevens, of alle als er geen aangevinkt is.
function extraServices() {
  const extra = LOCAL[state.country.code]?.extra || [];
  const mine = extra.filter((s) => state.subs.has(s.id));
  return mine.length ? mine : extra;
}

function searchLink(service, title) {
  let url;
  try { url = new URL(service.url); } catch { return null; }
  if (url.protocol !== 'https:' || !EXTRA_HOSTS.has(url.hostname)) return null;
  if (service.param) url.searchParams.set(service.param, title);
  return url.href;
}

function searchBlock(item) {
  const title = item.title || item.name || '';
  const links = extraServices()
    .map((s) => ({ s, href: searchLink(s, title) }))
    .filter((l) => l.href);
  if (!links.length) return null;
  const typed = links.filter((l) => !l.s.param).map((l) => l.s.name);
  return h('div', { class: 'block' },
    h('h4', null, 'Zelf zoeken bij'),
    h('p', { class: 'search-links' }, links.map(({ s, href }) =>
      h('a', { class: 'ext', href, target: '_blank', rel: 'noopener noreferrer' }, s.name))),
    h('p', { class: 'hint' }, 'TMDB weet niet of de titel hier staat.'
      + (typed.length ? ` Bij ${typed.join(' en ')} typ je de titel zelf in.` : '')));
}

function details(item, v) {
  const out = [];
  if (item.overview) out.push(h('p', { class: 'overview' }, item.overview));
  for (const [key, label] of [['sub', 'Inbegrepen bij'], ['free', 'Gratis bij'], ['rent', 'Huren bij'], ['buy', 'Kopen bij']]) {
    const list = v.lanes[key];
    if (list.length) {
      out.push(h('div', { class: 'block' },
        h('h4', null, label),
        h('p', { class: 'names' }, list.map((p) => p.provider_name).join(', '))));
    }
  }
  if (v.link) {
    out.push(h('a', { class: 'ext', href: v.link, target: '_blank', rel: 'noopener noreferrer' },
      `Aanbieders en links in ${countryName(v.code)}`));
  }
  const search = searchBlock(item);
  if (search) out.push(search);
  if (v.elsewhere.length) {
    const max = 8;
    const ul = h('ul', { class: 'elsewhere' });
    v.elsewhere.forEach((c, i) => {
      const li = h('li', { class: c.mine ? 'is-mine' : null },
        h('span', { class: 'cn' }, c.name),
        h('span', null, c.providers.map((p) => p.provider_name).join(', ')));
      li.hidden = i >= max;
      ul.append(li);
    });
    const block = h('div', { class: 'block' }, h('h4', null, 'In een abonnement in andere landen'), ul);
    if (v.elsewhere.length > max) {
      const btn = h('button', { class: 'link-btn', type: 'button' }, `Toon alle ${v.elsewhere.length} landen`);
      btn.addEventListener('click', () => {
        ul.querySelectorAll('li[hidden]').forEach((li) => { li.hidden = false; });
        btn.remove();
      });
      block.append(btn);
    }
    out.push(block);
  }
  if (!out.length) out.push(h('p', { class: 'hint' }, 'Geen extra informatie.'));
  return out;
}

/* ---------- Tabbladen: Mijn lijst, Verder, Nieuw ---------- */

// Elke weergave tekent zich opnieuw als je ze opent; een oudere, tragere ronde mag dan niets meer tekenen.
let viewRun = 0;

const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

function group(title, els) {
  return h('section', { class: 'lib-group' },
    h('h3', null, title, ' ', h('span', { class: 'count' }, String(els.length))),
    h('ul', { class: 'results' }, els.map((el) => h('li', null, el))));
}

function libCard(it) {
  const item = asTmdb(it);
  const card = buildCard(item);
  libCards.push(card);
  loadCard(card, item, true);
  return card.el;
}

function renderLib() {
  viewRun++;
  libCards.forEach((c) => lazyObserver?.unobserve(c.el));
  libCards = [];
  const items = [...lib.items.values()];
  const box = $('#lib-items');
  $('#home-tip').hidden = !items.length || standalone();
  if (!items.length) {
    box.replaceChildren(h('p', { class: 'empty' }, 'Je lijst is nog leeg. Open een film of serie in Ontdek en tik op “Op mijn lijst”.'));
    return;
  }
  const recent = (a, b) => (b.touched || b.added) - (a.touched || a.added);
  const series = items.filter((i) => i.t === 'tv').sort(recent);
  const movies = items.filter((i) => i.t === 'movie' && !i.watched).sort((a, b) => b.added - a.added);
  const seen = items.filter((i) => i.t === 'movie' && i.watched).sort((a, b) => b.watched - a.watched);
  const parts = [];
  if (series.length) parts.push(group('Series', series.map(libCard)));
  if (movies.length) parts.push(group('Films die je wilt zien', movies.map(libCard)));
  if (seen.length) {
    // Geziene films dicht, en hun aanbod pas laden als je ze opent.
    const g = group('Films die je zag', seen.map(libCard));
    const ul = g.querySelector('ul');
    ul.hidden = true;
    const btn = h('button', { class: 'link-btn', type: 'button' }, `Toon ${seen.length} ${seen.length === 1 ? 'film' : 'films'}`);
    btn.addEventListener('click', () => {
      ul.hidden = false;
      btn.remove();
    });
    ul.before(btn);
    parts.push(g);
  }
  box.replaceChildren(...parts);
}

// Een rij voor Verder en Nieuw: affiche, titel, regels over de aflevering, aanbod, en rechts knoppen.
function buildRow(it) {
  const item = asTmdb(it);
  const title = it.title || 'Zonder titel';
  const avail = h('span', { class: 'avail' }, h('span', { class: 'loading' }, 'Beschikbaarheid laden…'));
  const lines = h('span', { class: 'row-lines' });
  const side = h('div', { class: 'row-side' });
  const el = h('article', { class: 'card row-card' },
    poster(item, title),
    h('div', { class: 'info' }, h('h3', { class: 'title' }, title), lines, avail),
    side);
  const row = {
    el,
    lines,
    side,
    results: null,
    v: null,
    failed: false,
    fill() {
      row.v = view(row.results);
      avail.replaceChildren(...summary(row.v));
    },
    fail() {
      row.failed = true;
      avail.replaceChildren(h('span', { class: 'none' }, 'Beschikbaarheid kon niet geladen worden.'));
    },
  };
  rows.push(row);
  loadCard(row, item, false);
  return row;
}

// Verder kijken: de volgende aflevering, met "Gezien" om door te schuiven en één stap terug.
function progressRow(it, show, today, first) {
  const row = buildRow(it);
  const line = episodeLine(it.id);
  const done = h('span', { class: 'ep-line', hidden: true }, 'Je bent helemaal bij.');
  const left = h('span', { class: 'hint' });
  const seenBtn = h('button', { class: 'btn btn-sm', type: 'button' }, 'Gezien');
  const undoBtn = h('button', { class: 'link-btn', type: 'button', hidden: true }, 'Ongedaan maken');
  row.lines.append(line.btn, done, left, line.body);
  row.side.append(seenBtn, undoBtn);
  let cur = null;
  let last = null;

  function render(next) {
    cur = next;
    seenBtn.hidden = !cur;
    done.hidden = Boolean(cur);
    line.set(cur && { season: cur.season, episode: cur.episode });
    if (!cur) {
      left.textContent = '';
      return;
    }
    left.textContent = cur.left > 1 ? `Nog ${cur.left} afleveringen die al uit zijn` : 'De laatste die je nog niet zag';
  }

  // Na een wijziging de volgende zoeken. Dat kan een nieuw seizoen laden; intussen kun je niet dubbel tikken.
  async function update() {
    seenBtn.disabled = true;
    undoBtn.disabled = true;
    try {
      render(await findNext(it, show, today));
    } catch (e) {
      // Het volgende seizoen laadde niet. De wijziging zelf is bewaard.
      render(null);
      done.hidden = true;
      left.textContent = 'De volgende aflevering kon niet geladen worden. Tik op Verder om opnieuw te proberen.';
      if (e?.kind === 'auth') handleError(e);
    } finally {
      seenBtn.disabled = false;
      undoBtn.disabled = false;
    }
  }

  seenBtn.addEventListener('click', () => {
    if (!cur) return;
    const seen = cur;
    if (!libEdit(() => Library.setEpisodes(lib, metaOf(it), seen.season, [seen.episode], true, Date.now()))) return;
    last = seen;
    undoBtn.hidden = false;
    update();
  });
  undoBtn.addEventListener('click', () => {
    if (!last) return;
    const { season, episode } = last;
    last = null;
    undoBtn.hidden = true;
    libEdit(() => Library.setEpisodes(lib, metaOf(it), season, [episode], false, Date.now()));
    update();
  });
  render(first);
  return row.el;
}

// Nieuw: een aflevering die net uit is (met "Gezien") of binnenkort komt.
function episodeRow(it, ep, today, recent) {
  const row = buildRow(it);
  const line = episodeLine(it.id);
  row.lines.append(line.btn,
    h('span', { class: 'hint' }, (recent ? 'Uit sinds ' : 'Verschijnt ') + fmtDay(ep.date, today)),
    line.body);
  line.set(ep);
  if (recent) {
    const btn = h('button', { class: 'tog tog-sm', type: 'button', 'aria-pressed': 'false' }, 'Gezien');
    const sync = () => btn.setAttribute('aria-pressed', String(Library.isSeen(Library.get(lib, 'tv', it.id), ep.season, ep.episode)));
    btn.addEventListener('click', () => {
      const on = btn.getAttribute('aria-pressed') !== 'true';
      libEdit(() => Library.setEpisodes(lib, metaOf(it), ep.season, [ep.episode], on, Date.now()));
      sync();
    });
    sync();
    row.side.append(btn);
  }
  return row.el;
}

// De seriegegevens van alles wat je volgt. Mislukte series worden geteld, niet verborgen.
async function loadShows() {
  const series = [...lib.items.values()].filter((i) => i.t === 'tv');
  const out = await Promise.all(series.map((it) => enqueue(() => getShow(it.id))
    .then((show) => ({ it, show }), (err) => ({ it, err }))));
  const err = out.find((o) => o.err)?.err;
  if (err?.kind === 'auth') handleError(err);
  return out;
}

const plural = (n, one, more) => `${n} ${n === 1 ? one : more}`;

// `prepare` laadt eerst wat er nog nodig is. `build` is bewust niet async: een rij haalt haar aanbod
// alleen op als ze op de pagina staat, dus opbouwen en plaatsen moeten in één keer gebeuren.
async function renderShows(box, build, prepare) {
  const run = ++viewRun;
  rows = [];
  if (![...lib.items.values()].some((i) => i.t === 'tv')) {
    box.replaceChildren(h('p', { class: 'empty' }, 'Je volgt nog geen series. Open een serie in Ontdek en tik op “Op mijn lijst”.'));
    return;
  }
  box.replaceChildren(h('p', { class: 'hint' }, 'Je series laden…'));
  const shows = await loadShows();
  if (run !== viewRun) return;
  const today = Library.today();
  if (prepare) {
    await prepare(shows, today);
    if (run !== viewRun) return;
  }
  const failed = shows.filter((s) => s.err).length;
  const parts = build(shows.filter((s) => !s.err), today);
  if (failed) parts.push(h('p', { class: 'hint' }, `${plural(failed, 'serie kon', 'series konden')} niet geladen worden. Probeer het later opnieuw.`));
  box.replaceChildren(...parts);
}

function renderNext() {
  return renderShows($('#next-items'), (shows, today) => {
    const started = [];
    const fresh = [];
    let done = 0;
    let waiting = 0;
    for (const { it, show, next } of shows) {
      if (next) (next.started ? started : fresh).push({ it, show, next });
      else if (Library.airedTotal(show, today)) done++;
      else waiting++;
    }
    started.sort((a, b) => b.it.touched - a.it.touched);
    fresh.sort((a, b) => b.it.added - a.it.added);
    const parts = [];
    if (started.length) parts.push(group('Verder kijken', started.map(({ it, show, next }) => progressRow(it, show, today, next))));
    if (fresh.length) parts.push(group('Nog niet begonnen', fresh.map(({ it, show, next }) => progressRow(it, show, today, next))));
    if (done) parts.push(h('p', { class: 'hint' }, `Bij ${plural(done, 'serie', 'series')} ben je helemaal bij. Nieuwe afleveringen zie je bij Nieuw.`));
    if (waiting) parts.push(h('p', { class: 'hint' }, `${plural(waiting, 'serie is', 'series zijn')} nog niet begonnen met uitzenden.`));
    return parts;
  }, async (shows, today) => {
    const loaded = shows.filter((s) => s.show);
    await Promise.all(loaded.map(async (s) => {
      try { s.next = await findNext(s.it, s.show, today); } catch (e) { s.err = e; }
    }));
    const auth = loaded.find((s) => s.err?.kind === 'auth');
    if (auth) handleError(auth.err);
  });
}

function renderNew() {
  return renderShows($('#new-items'), (shows, today) => {
    const recent = [];
    const upcoming = [];
    for (const { it, show } of shows) {
      const n = Library.newEpisodes(show, today, 14);
      if (n.recent) recent.push({ it, ep: n.recent });
      if (n.upcoming) upcoming.push({ it, ep: n.upcoming });
    }
    recent.sort((a, b) => b.ep.date.localeCompare(a.ep.date));
    upcoming.sort((a, b) => a.ep.date.localeCompare(b.ep.date));
    const parts = [];
    if (recent.length) parts.push(group('Net verschenen', recent.map(({ it, ep }) => episodeRow(it, ep, today, true))));
    if (upcoming.length) parts.push(group('Binnenkort', upcoming.map(({ it, ep }) => episodeRow(it, ep, today, false))));
    if (!parts.length) parts.push(h('p', { class: 'empty' }, 'Geen nieuwe afleveringen in de afgelopen 14 dagen, en nog geen datum voor de volgende.'));
    return parts;
  });
}

const scrollPos = {};
function setTab(tab) {
  const same = tab === state.tab && document.body.dataset.view === tab;
  if (!same) scrollPos[state.tab] = window.scrollY;
  state.tab = tab;
  store.set('tab', tab);
  document.body.dataset.view = tab;
  document.querySelectorAll('.tabbar [data-tab]').forEach((b) => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  for (const [t, sel] of Object.entries(TABS)) $(sel).hidden = t !== tab;
  hideNotice();
  if (tab === 'ontdek') {
    if (!paging.page) loadList();
    // Ontdek wordt niet opnieuw getekend: terug naar waar je was, of naar boven bij een tweede tik.
    window.scrollTo(0, same ? 0 : scrollPos.ontdek || 0);
    return;
  }
  window.scrollTo(0, 0);
  if (tab === 'lijst') renderLib();
  else if (tab === 'verder') renderNext();
  else if (tab === 'nieuw') renderNew();
  else syncPickAnswers();
}

/* ---------- Kies voor mij ---------- */

// Eerst uit Mijn lijst, in willekeurige volgorde. Past daar niets meer, dan iets nieuws:
// populaire titels bij TMDB die in je land te zien zijn. Welke diensten je hebt, gaat niet naar TMDB:
// dat controleert de app zelf, per titel.
const pick = { key: '', stage: 'list', list: null, fresh: null, shown: 0, run: 0 };

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const genreIds = (d) => (Array.isArray(d?.genres) ? d.genres.map((g) => g?.id) : d?.genre_ids || []);
const getDetails = (it) => (it.t === 'tv' ? getShow(it.id) : getMovie(it.id));
const numericSubs = () => [...state.subs].filter((id) => typeof id === 'number');

function whereMatches(v, where) {
  if (where === 'mine') return v.mine.length > 0;
  if (where === 'free') return v.mine.length > 0 || v.lanes.free.length > 0;
  return v.any;
}

function syncPickAnswers() {
  document.querySelectorAll('[data-pick]').forEach((b) => {
    const [q, value] = b.dataset.pick.split(':');
    b.setAttribute('aria-pressed', String(state.pick[q] === value));
  });
}

function setPickAnswer(q, value) {
  if (!PICK[q]?.includes(value)) return;
  state.pick[q] = value;
  store.set('pick', state.pick);
  syncPickAnswers();
}

async function listCandidates(ans) {
  const today = Library.today();
  const items = [...lib.items.values()].filter((it) => (ans.type === 'any' || it.t === ans.type) && !(it.t === 'movie' && it.watched));
  const found = await Promise.all(items.map(async (it) => {
    let d;
    try {
      d = await enqueue(() => getDetails(it));
    } catch (e) {
      if (e?.kind === 'auth') throw e;
      return null;
    }
    if (!Library.moodMatches(it.t, genreIds(d), ans.mood) || !Library.whoMatches(it.t, genreIds(d), d, ans.who)) return null;
    if (it.t === 'tv' && !Library.nextEpisode(it, d, today)) return null;
    // De aflevering zelf zoekt takeMatching, pas als deze serie aan de beurt is.
    return { it, ep: null, show: it.t === 'tv' ? d : null, fromList: true, overview: typeof d.overview === 'string' ? d.overview : '' };
  }));
  return shuffle(found.filter(Boolean));
}

async function freshCandidates(ans) {
  const types = ans.type === 'any' ? ['movie', 'tv'] : [ans.type];
  const requests = [];
  for (const t of types) {
    const params = {
      language: LANG,
      watch_region: state.country.code,
      with_watch_monetization_types: ans.where === 'any' ? 'flatrate|free|ads|rent|buy' : 'flatrate|free|ads',
      sort_by: 'popularity.desc',
      'vote_count.gte': '50',
      include_adult: 'false',
    };
    // TMDB kan niet "kindergenre én een van deze genres" zoeken. Met kinderen vragen we dus de kindergenres,
    // en filtert de app zelf op waar je zin in hebt. Daarvoor zijn meer pagina's nodig.
    const mood = Library.moodGenres(t, ans.mood);
    const genres = ans.who === 'kids' ? Library.KIDS_GENRES[t] : mood;
    if (genres) params.with_genres = genres.join('|');
    for (const page of ans.who === 'kids' && mood ? [1, 2, 3, 4] : [1, 2]) {
      requests.push(api(`/discover/${t}`, { ...params, page }).then((r) => (r.results || []).map((x) => ({ ...x, media_type: t }))));
    }
  }
  const seen = new Set();
  const out = [];
  for (const r of (await Promise.all(requests)).flat()) {
    const it = Library.fromTmdb(r);
    if (!it) continue;
    const k = it.t + ':' + it.id;
    if (seen.has(k) || lib.items.has(k) || !Library.moodMatches(it.t, genreIds(r), ans.mood)) continue;
    seen.add(k);
    out.push({ it, ep: it.t === 'tv' ? { season: 1, episode: 1 } : null, fromList: false, overview: typeof r.overview === 'string' ? r.overview : '' });
  }
  return shuffle(out);
}

// De eerste uit de rij die je kunt kijken zoals je antwoordde. De rest blijft in de rij.
// Bij iets nieuws kent de app de leeftijd nog niet. Die komt mee met de gegevens van de titel, in één verzoek
// met het aanbod.
async function takeMatching(queue, { where, who }) {
  while (queue.length) {
    const c = queue.shift();
    try {
      if (!c.fromList && who !== 'any') {
        const d = await enqueue(() => getDetails(c.it));
        if (!Library.whoMatches(c.it.t, genreIds(d), d, who)) continue;
      }
      const v = view(await enqueue(() => getProviders(asTmdb(c.it))));
      if (!whereMatches(v, where)) continue;
      if (!c.show) return c;
      c.ep = await findNext(c.it, c.show, Library.today());
      if (c.ep) return c;
    } catch (e) {
      if (e?.kind === 'auth') throw e;
    }
  }
  return null;
}

async function nextPick(restart) {
  const run = ++pick.run;
  const ans = { ...state.pick };
  const key = JSON.stringify(ans);
  const msg = $('#pick-msg');
  const box = $('#pick-result');
  if (restart || key !== pick.key) Object.assign(pick, { key, stage: 'list', list: null, fresh: null, shown: 0 });
  if (ans.where !== 'any' && !numericSubs().length) {
    box.replaceChildren();
    msg.textContent = 'Je hebt nog geen diensten aangevinkt. Kies ze via Mijn diensten bovenaan, of antwoord “Maakt niet uit” bij “Waar kijk je?”.';
    return;
  }
  $('#pick-btn').disabled = true;
  $('#pick-again').disabled = true;
  msg.textContent = 'Even kiezen…';
  let note = '';
  try {
    let found = null;
    for (let round = 0; !found && round < 2; round++) {
      if (pick.stage === 'list') {
        pick.list ??= await listCandidates(ans);
        if (run !== pick.run) return;
        found = await takeMatching(pick.list, ans);
        if (!found) pick.stage = 'fresh';
      }
      if (!found && pick.stage === 'fresh') {
        pick.fresh ??= await freshCandidates(ans);
        if (run !== pick.run) return;
        found = await takeMatching(pick.fresh, ans);
        if (!found) pick.stage = 'done';
      }
      // Alles getoond: opnieuw van voren af aan, met dezelfde antwoorden.
      if (!found && pick.shown) {
        Object.assign(pick, { stage: 'list', list: null, fresh: null, shown: 0 });
        note = 'Dat waren alle titels die passen. De app begint opnieuw.';
      } else if (!found) {
        break;
      }
    }
    if (run !== pick.run) return;
    if (!found) {
      box.replaceChildren();
      msg.textContent = 'Niets gevonden dat bij je antwoorden past. Probeer “Maakt niet uit” bij een van de vragen.';
      return;
    }
    pick.shown++;
    showPick(found);
    msg.textContent = note;
  } catch (e) {
    if (run !== pick.run) return;
    msg.textContent = MESSAGES[e?.kind] || MESSAGES.http;
    if (e?.kind === 'auth') handleError(e);
  } finally {
    if (run === pick.run) {
      $('#pick-btn').disabled = false;
      $('#pick-again').disabled = false;
    }
  }
}

function showPick(c) {
  const row = buildRow(c.it);
  const kind = c.it.t === 'tv' ? 'Serie' : 'Film';
  row.lines.append(
    h('span', { class: 'meta' }, [kind, c.it.year].filter(Boolean).join(' · ')),
    h('span', { class: 'pick-why' }, c.fromList ? 'Uit je lijst' : 'Nieuw voor jou, populair bij TMDB'));
  if (c.ep) {
    const line = episodeLine(c.it.id);
    row.lines.append(line.btn, line.body);
    line.set(c.ep);
  } else if (c.overview) {
    row.lines.append(h('p', { class: 'overview pick-overview' }, c.overview));
  }
  const actions = libActions(metaOf(c.it));
  actions.el.addEventListener('click', () => actions.sync());
  actions.sync();
  row.el.append(h('div', { class: 'pick-actions' }, actions.el));
  $('#pick-result').replaceChildren(row.el);
  $('#pick-again').hidden = false;
}

/* ---------- Back-up ---------- */

const IMPORT_ERRORS = {
  json: 'Dit is geen geldig back-upbestand.',
  format: 'Dit is geen back-up van Waar kijk ik het?.',
  version: 'Deze back-up komt van een nieuwere versie van de app. Open de app opnieuw en probeer nog eens.',
  size: 'Deze back-up is te groot.',
};

async function exportLib() {
  const msg = $('#backup-msg');
  if (!lib.items.size) {
    msg.textContent = 'Je lijst is leeg; er is niets om te bewaren.';
    return;
  }
  const name = `waar-kijk-ik-het-${Library.today()}.json`;
  const file = new File([JSON.stringify(Library.toJSON(lib, Date.now()))], name, { type: 'application/json' });
  const done = `Back-up van ${plural(lib.items.size, 'titel', 'titels')}: ${name}.`;
  // Op een telefoon via Delen (bijvoorbeeld "Bewaar in Bestanden"), anders als download.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      msg.textContent = done;
    } catch (e) {
      if (e.name !== 'AbortError') msg.textContent = 'Delen lukte niet. Probeer het opnieuw.';
    }
    return;
  }
  const url = URL.createObjectURL(file);
  const a = h('a', { href: url, download: name, hidden: true });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  msg.textContent = done;
}

async function importLib(file) {
  const msg = $('#backup-msg');
  if (file.size > Library.MAX_BYTES) {
    msg.textContent = 'Dit bestand is groter dan 1 MB; zo groot is een back-up niet.';
    return;
  }
  let incoming;
  let skipped;
  try {
    ({ lib: incoming, skipped } = Library.parse(await file.text()));
  } catch (e) {
    msg.textContent = IMPORT_ERRORS[e.kind] || 'Dit bestand kon niet gelezen worden.';
    return;
  }
  const r = Library.merge(lib, incoming);
  saveLibrary();
  libChanged();
  renderLib();
  skipped += r.skipped;
  msg.textContent = `Teruggezet: ${r.added} nieuw, ${r.updated} bijgewerkt`
    + (skipped ? `, ${skipped} overgeslagen` : '') + '. Er is niets gewist.';
}

/* ---------- Meldingen ---------- */

function showNotice(text) {
  const el = $('#notice');
  el.textContent = text;
  el.hidden = false;
}
function hideNotice() {
  $('#notice').hidden = true;
}
function handleError(e) {
  if (e?.kind === 'auth') {
    store.del('token');
    state.token = '';
    start();
    $('#token-msg').textContent = MESSAGES.auth;
    return;
  }
  showNotice(MESSAGES[e?.kind] || MESSAGES.http);
}

/* ---------- Land ---------- */

function renderCountry(status) {
  $('#country-name').textContent = countryName(state.country.code);
  $('#country-src').textContent = status || SOURCE_LABEL[state.country.source] || '';
}

function checkRegion() {
  const note = $('#region-note');
  const code = state.country.code;
  if (state.regions && !state.regions.has(code)) {
    note.textContent = `TMDB heeft geen streaminggegevens voor ${countryName(code)}. Kies een ander land via de landknop bovenaan.`;
    note.hidden = false;
  } else {
    note.hidden = true;
  }
}

function fillCountrySelect() {
  const codes = new Set(state.regions || []);
  codes.add(state.country.code);
  const options = [...codes]
    .map((c) => ({ c, n: countryName(c) }))
    .sort((a, b) => a.n.localeCompare(b.n, 'nl'))
    .map(({ c, n }) => h('option', { value: c }, n));
  const sel = $('#country-select');
  sel.replaceChildren(...options);
  sel.value = state.country.code;
}

function setCountry(code, source) {
  const changed = code !== state.country.code;
  state.country = { code, source };
  store.set('country', state.country);
  renderCountry();
  fillCountrySelect();
  checkRegion();
  if (changed) {
    refillAll();
    state.subsList = null;
    if ($('#settings-dlg').open) loadSubs();
  }
}

let ccPromise;
function loadCountryCoder() {
  if (window.countryCoder) return Promise.resolve(window.countryCoder);
  ccPromise ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = CC_SRC;
    s.integrity = CC_SRI;
    s.crossOrigin = 'anonymous';
    s.referrerPolicy = 'no-referrer';
    s.addEventListener('load', () => (window.countryCoder ? resolve(window.countryCoder) : reject(new Error('cc'))));
    s.addEventListener('error', () => {
      ccPromise = null;
      s.remove();
      reject(new Error('cc'));
    });
    document.head.append(s);
  });
  return ccPromise;
}

function locateError(e) {
  if (e?.code === 1) return 'Je browser geeft geen toegang tot je locatie. Sta locatie toe in de instellingen van je browser, of kies hieronder een land.';
  if (e?.code === 2 || e?.code === 3) return 'Je locatie kon niet bepaald worden. Probeer het opnieuw of kies hieronder een land.';
  if (e?.code === 'nocountry') return 'Op deze plek ligt geen land. Kies hieronder een land.';
  return 'Het land kon niet bepaald worden. Kies hieronder een land.';
}

let locating = null;
function locate(fromUser) {
  const msg = $('#locate-msg');
  if (!('geolocation' in navigator)) {
    if (fromUser) msg.textContent = 'Deze browser kan je locatie niet bepalen. Kies hieronder een land.';
    return Promise.resolve();
  }
  if (fromUser) msg.textContent = 'Locatie bepalen…';
  if (locating) return locating;
  renderCountry('…');
  locating = new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false, timeout: 15000, maximumAge: 30 * 60 * 1000,
    });
  })
    .then(async (pos) => {
      const cc = await loadCountryCoder();
      const code = cc.iso1A2Code([pos.coords.longitude, pos.coords.latitude]);
      if (!code) throw Object.assign(new Error('nocountry'), { code: 'nocountry' });
      setCountry(code, 'gps');
      msg.textContent = `Je bent in ${countryName(code)}.`;
    })
    .catch((e) => {
      renderCountry();
      if (fromUser) msg.textContent = locateError(e);
    })
    .finally(() => { locating = null; });
  return locating;
}

async function loadRegions() {
  try {
    const data = await api('/watch/providers/regions', { language: LANG });
    state.regions = new Set((data.results || []).map((r) => r.iso_3166_1));
    fillCountrySelect();
    checkRegion();
  } catch (e) {
    handleError(e);
  }
}

/* ---------- Mijn diensten ---------- */

function subItem(id, name, logo) {
  const input = h('input', { type: 'checkbox', id: 'sub-' + id });
  input.checked = state.subs.has(id);
  input.addEventListener('change', () => {
    if (input.checked) state.subs.add(id);
    else state.subs.delete(id);
    store.set('subs', [...state.subs]);
    refillAll();
  });
  const img = logo ? h('img', { src: IMG + 'w92' + logo, alt: '', width: '24', height: '24', loading: 'lazy' }) : null;
  img?.addEventListener('error', () => img.remove(), { once: true });
  return h('li', { 'data-name': name.toLowerCase() },
    h('label', { for: input.id }, input, img, h('span', null, name)));
}

function subsGroup(title, items, hint) {
  return h('section', { class: 'subs-group' },
    title && h('h3', null, title),
    hint && h('p', { class: 'hint' }, hint),
    h('ul', { class: 'subs' }, items));
}

async function loadSubs() {
  const code = state.country.code;
  const box = $('#subs');
  $('#subs-country').textContent = countryName(code);
  $('#subs-filter').value = '';
  if (state.subsList?.code !== code) {
    box.replaceChildren(h('p', { class: 'hint' }, 'Diensten laden…'));
    try {
      const [movie, tv] = await Promise.all(['movie', 'tv'].map((k) => api(`/watch/providers/${k}`, { watch_region: code, language: LANG })));
      const prio = (p) => p.display_priorities?.[code] ?? p.display_priority ?? 999;
      const providers = uniq([...(movie.results || []), ...(tv.results || [])]).sort((a, b) => prio(a) - prio(b));
      state.subsList = { code, providers };
    } catch (e) {
      box.replaceChildren(h('p', { class: 'hint' }, MESSAGES[e.kind] || MESSAGES.http));
      return;
    }
  }
  const { providers } = state.subsList;
  const local = LOCAL[code];
  const names = (local?.local || []).map((n) => n.toLowerCase());
  const rank = (p) => names.indexOf(p.provider_name.toLowerCase());
  const own = providers.filter((p) => rank(p) >= 0).sort((a, b) => rank(a) - rank(b));
  const rest = providers.filter((p) => rank(p) < 0);
  // Aangevinkte diensten bovenaan, maar alleen bij openen: niets verspringt onder je vinger.
  const ordered = [
    ...rest.filter((p) => state.subs.has(p.provider_id)),
    ...rest.filter((p) => !state.subs.has(p.provider_id)),
  ];
  const item = (p) => subItem(p.provider_id, p.provider_name, p.logo_path);
  const groups = [];
  if (own.length) groups.push(subsGroup(`Diensten in ${countryName(code)}`, own.map(item)));
  groups.push(subsGroup(own.length ? 'Overige' : null, ordered.map(item)));
  if (local?.extra?.length) {
    groups.push(subsGroup('Zonder gegevens bij TMDB', local.extra.map((s) => subItem(s.id, s.name, null)),
      'TMDB weet niet wat er bij deze diensten te zien is. Bij elke titel krijg je een link om er zelf te zoeken. De filter “In mijn diensten” telt ze niet mee.'));
  }
  box.replaceChildren(...groups);
}

/* ---------- Start ---------- */

function start() {
  const ready = Boolean(state.token);
  $('#setup').hidden = ready;
  $('#tabbar').hidden = !ready;
  $('#q').disabled = !ready;
  $('#settings-btn').disabled = !ready;
  document.querySelectorAll('.seg button').forEach((b) => { b.disabled = !ready; });
  if (!ready) {
    for (const sel of Object.values(TABS)) $(sel).hidden = true;
    document.body.dataset.view = 'ontdek';
    paging.page = 0;
    hideNotice();
    return;
  }
  if (!state.regions) loadRegions();
  if (!state.located && state.country.source !== 'manual') {
    state.located = true;
    locate(false);
  }
  setTab(state.tab);
}

// Elk open venster krijgt een stap in de geschiedenis, zodat de terugknop of -veeg het sluit.
function openDialog(dlg) {
  if (typeof dlg.showModal === 'function') dlg.showModal();
  else dlg.setAttribute('open', '');
  try { history.pushState({ dialog: dlg.id }, ''); } catch { /* geschiedenis niet beschikbaar */ }
}
window.addEventListener('popstate', () => {
  document.querySelectorAll('dialog[open]').forEach((dlg) => dlg.close());
});

let savingToken = false;
$('#token-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (savingToken) return;
  const input = $('#token-input');
  const msg = $('#token-msg');
  const token = input.value.trim().replace(/^Bearer\s+/i, '');
  if (!token) {
    msg.textContent = 'Plak eerst je sleutel in het veld.';
    return;
  }
  if (!/^[\w.-]+$/.test(token)) {
    msg.textContent = 'Deze sleutel bevat tekens die er niet in horen. Kopieer hem opnieuw vanaf themoviedb.org.';
    return;
  }
  msg.textContent = 'Sleutel controleren…';
  savingToken = true;
  state.token = token;
  try {
    await api('/authentication');
    store.set('token', token);
    input.value = '';
    msg.textContent = '';
    start();
  } catch (err) {
    state.token = '';
    msg.textContent = MESSAGES[err.kind] || MESSAGES.http;
  } finally {
    savingToken = false;
  }
});

// Een volledige sleutel plakken of laten invullen door 1Password slaat hem meteen op.
let autoSave;
const autoSaveToken = () => {
  clearTimeout(autoSave);
  const v = $('#token-input').value.trim();
  if (/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(v) || /^[a-f0-9]{32}$/i.test(v)) {
    autoSave = setTimeout(() => $('#token-form').requestSubmit(), 300);
  }
};
$('#token-input').addEventListener('input', autoSaveToken);
$('#token-input').addEventListener('change', autoSaveToken);

let debounce;
$('#q').addEventListener('input', () => {
  clearTimeout(debounce);
  debounce = setTimeout(() => {
    if ($('#q').value.trim() === state.query.trim()) return;
    state.query = $('#q').value;
    loadList();
  }, 350);
});
$('#search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  clearTimeout(debounce);
  state.query = $('#q').value;
  loadList();
  $('#q').blur();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || state.tab !== 'ontdek') return;
  if (e.target.closest('input, select, textarea, dialog')) return;
  e.preventDefault();
  $('#q').focus();
});

document.querySelectorAll('[data-type]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (state.type === btn.dataset.type) return;
    state.type = btn.dataset.type;
    document.querySelectorAll('[data-type]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    loadList();
  });
});
document.querySelectorAll('[data-avail]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (state.avail !== btn.dataset.avail) setAvail(btn.dataset.avail);
  });
});
$('#more-btn').addEventListener('click', () => loadList(true));

document.querySelectorAll('.tabbar [data-tab]').forEach((btn) => {
  btn.addEventListener('click', () => setTab(btn.dataset.tab));
});
$('#export-btn').addEventListener('click', exportLib);
document.querySelectorAll('[data-pick]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const [q, value] = btn.dataset.pick.split(':');
    setPickAnswer(q, value);
  });
});
$('#pick-btn').addEventListener('click', () => nextPick(true));
$('#pick-again').addEventListener('click', () => nextPick(false));
$('#import-btn').addEventListener('click', () => $('#import-file').click());
$('#import-file').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (file) importLib(file);
});
// Dezelfde app in een ander tabblad wijzigde de lijst.
window.addEventListener('storage', (e) => {
  if (e.key !== LIB_KEY) return;
  lib = loadLibrary();
  libChanged();
});

$('#country-btn').addEventListener('click', () => {
  fillCountrySelect();
  $('#locate-msg').textContent = state.country.source === 'gps'
    ? `Bepaald via je locatie: ${countryName(state.country.code)}.`
    : '';
  openDialog($('#country-dlg'));
});
$('#locate-btn').addEventListener('click', () => locate(true));
$('#country-select').addEventListener('change', (e) => {
  setCountry(e.target.value, 'manual');
  $('#locate-msg').textContent = `Ingesteld op ${countryName(e.target.value)}. Tik op “Gebruik mijn locatie” om weer automatisch te werken.`;
});

$('#settings-btn').addEventListener('click', () => {
  $('#token-state').textContent = 'Ingesteld. De sleutel staat alleen in deze browser.';
  loadSubs();
  openDialog($('#settings-dlg'));
});
$('#subs-filter').addEventListener('input', (e) => {
  const q = e.target.value.trim().toLowerCase();
  $('#subs').querySelectorAll('li[data-name]').forEach((li) => { li.hidden = q && !li.dataset.name.includes(q); });
  $('#subs').querySelectorAll('.subs-group').forEach((g) => { g.hidden = !g.querySelector('li[data-name]:not([hidden])'); });
});
// Je lijst blijft staan: die hoort bij dit toestel, niet bij de sleutel.
$('#token-clear').addEventListener('click', () => {
  store.del('token');
  state.token = '';
  $('#settings-dlg').close();
  $('#results').replaceChildren();
  cards = [];
  start();
});

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-close]');
  if (btn) btn.closest('dialog').close();
});
document.querySelectorAll('dialog').forEach((dlg) => {
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => {
    if (history.state?.dialog === dlg.id) history.back();
  });
});

document.querySelectorAll('[data-version]').forEach((el) => { el.textContent = 'Versie ' + VERSION; });
setAvail(state.avail);
renderCountry();
start();

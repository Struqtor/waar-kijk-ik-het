'use strict';

// Bewaakt dat geen enkele tekst in een taal ontbreekt, en dat elke tekst gebruikt wordt.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const I = require('../i18n.js');

const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const html = read('index.html');
const app = read('app.js');
const NBSP = String.fromCharCode(160);

test('taal kiezen: eigen keuze, dan het toestel, dan Nederlands', () => {
  assert.equal(I.choose('fr', ['nl-BE']), 'fr');
  assert.equal(I.choose('nl', ['fr-BE']), 'nl');
  assert.equal(I.choose(null, ['fr-BE', 'nl-BE']), 'fr');
  assert.equal(I.choose(null, ['en-US', 'fr-FR', 'nl']), 'fr');
  assert.equal(I.choose(null, ['en-US', 'de']), 'nl');
  assert.equal(I.choose('xx', [undefined, '']), 'nl');
  assert.equal(I.choose({ fr: 1 }, undefined), 'nl');
});

test('elke tekst bestaat in elke taal, met dezelfde vorm', () => {
  const keys = Object.keys(I.TEXT.nl).sort();
  for (const lang of I.LANGS) {
    assert.ok(I.LOCALES[lang]);
    assert.deepEqual(Object.keys(I.TEXT[lang]).sort(), keys, lang);
    for (const k of keys) {
      const v = I.TEXT[lang][k];
      assert.equal(typeof v, typeof I.TEXT.nl[k], `${lang} ${k}`);
      if (typeof v === 'function') assert.equal(v.length, I.TEXT.nl[k].length, `${lang} ${k}`);
      else assert.ok(v.trim(), `${lang} ${k}`);
    }
  }
});

test('app.js gebruikt alleen teksten die bestaan, en alle', () => {
  const used = new Set([...app.matchAll(/'((?:[a-z]+)\.[A-Za-z]+)'/g)].map((m) => m[1]).filter((k) => k in I.TEXT.nl));
  for (const m of app.matchAll(/\btr\('([a-z]+\.[A-Za-z]+)'/g)) assert.ok(m[1] in I.TEXT.nl, m[1]);
  // tr('lane.' + key) en tr('at.' + key)
  for (const m of app.matchAll(/\btr\('([a-z]+\.)' \+/g)) {
    for (const key of ['sub', 'free', 'rent', 'buy']) {
      assert.ok(m[1] + key in I.TEXT.nl, m[1] + key);
      used.add(m[1] + key);
    }
  }
  assert.deepEqual(Object.keys(I.TEXT.nl).filter((k) => !used.has(k)), []);
});

test('index.html: elke vaste tekst heeft een vertaling, en omgekeerd', () => {
  const used = new Set([
    ...[...html.matchAll(/data-t="([^"]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/data-t-attr="[a-z-]+:([^"]+)"/g)].map((m) => m[1]),
  ]);
  for (const lang of I.LANGS.filter((l) => l !== 'nl')) {
    assert.deepEqual(Object.keys(I.PAGE[lang]).sort(), [...used].sort(), lang);
  }
});

test('index.html: geen zichtbare tekst zonder data-t', () => {
  // Namen die in elke taal hetzelfde zijn, of die app.js invult.
  const same = new Set(['themoviedb.org', 'API Read Access Token', 'Nederlands', 'Français', '…', '.']);
  const body = html.slice(html.indexOf('<body')).replace(/<!--[\s\S]*?-->/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '');
  const loose = [...body.matchAll(/<([a-z0-9]+)([^>]*)>([^<]+)/g)]
    .filter(([, , attrs, text]) => text.trim() && !/data-t="/.test(attrs) && !same.has(text.trim()))
    .map(([, tag, , text]) => `${tag}: ${text.trim()}`);
  assert.deepEqual(loose, []);
});

test('Frans: harde spaties, enkelvoud bij 0 en 1', () => {
  const fr = I.translator('fr');
  assert.equal(fr('find.results', 'Dune'), `Résultats pour «${NBSP}Dune${NBSP}»`);
  assert.equal(fr('ep.named', 3, 'La chute'), `Ép. 3${NBSP}: La chute`);
  assert.equal(fr('card.onListSeen', 1), 'Dans votre liste · 1 ép. vu');
  assert.equal(fr('card.onListSeen', 2), 'Dans votre liste · 2 ép. vus');
  assert.equal(fr('backup.restored', 0, 1, 0), `Restauration${NBSP}: 0 nouveau, 1 mis à jour. Rien n’a été effacé.`);
  assert.equal(I.pageText('fr', 'pick.who'), `Pour qui${NBSP}?`);
  assert.equal(I.pageText('nl', 'pick.who'), null);
  // Geen recht aanhalingsteken als apostrof.
  for (const v of [...Object.values(I.TEXT.fr), ...Object.values(I.PAGE.fr)]) assert.ok(!/[a-z]'[a-zàâéèêh]/i.test(String(v).replace(/'[^']*'/g, '')), String(v));
});

test('Nederlands: meervoud', () => {
  const nl = I.translator('nl');
  assert.equal(nl('card.confirmRemove', 'Dark', 1), 'Dark van je lijst halen? Je 1 geziene aflevering wordt ook gewist.');
  assert.equal(nl('shows.failed', 2), '2 series konden niet geladen worden. Probeer het later opnieuw.');
  assert.throws(() => nl('bestaat.niet'));
});

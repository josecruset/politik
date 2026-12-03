import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { contextFor } from '../src/context.js';
import { HOME_ELECTION_SWITCH, renderHomeElection } from '../src/home-election.js';
import { localizeMarkup, localizePage } from '../src/site-language.js';

const page = file => readFile(new URL(`../public/${file}.html`, import.meta.url), 'utf8');

test('Spanish HTML links preserve the election view and expose the document language', async () => {
  const html = await page('index');
  const url = new URL('http://localhost/?country=es&region=congreso&months=3&lang=es');
  const banner = renderHomeElection(html, null, null, HOME_ELECTION_SWITCH - 1, 'es');
  const spanish = localizePage(banner, 'es', url);
  assert.match(spanish, /<html lang="es">/);
  assert.match(spanish, /href="\/wahlabend\?lang=es"/);
  assert.match(spanish, /hreflang="de">Deutsch<\/a>/);
  assert.match(spanish, /href="\/\?country=es&amp;region=congreso&amp;months=3" lang="de"/);
  assert.match(spanish, /<title>Encuestas de partidos y valoración del Gobierno<\/title>/);
  assert.match(spanish, /og:locale" content="es_ES"/);
  const german = localizePage(banner, 'de', new URL('http://localhost/?country=us'));
  assert.match(german, /<html lang="de">/);
  assert.match(german, /href="\/\?country=us&amp;lang=es" lang="es"/);
});

test('Spanish election embeds, result cards and their internal links use Spanish', async () => {
  const html = await page('wahlabend');
  assert.match(localizeMarkup(html, 'es'), /src="https:\/\/generales29n\.com\/embed\/v1\/espana\/\?lang=es"/);
  const feed = { status: 'provisional', time: '2026-11-30T06:48:00Z', counted: 99.2, leaders: [{ label: 'PP', seats: 152 }] };
  const rendered = renderHomeElection(await page('index'), feed, null, HOME_ELECTION_SWITCH, 'es');
  const spanish = localizeMarkup(rendered, 'es');
  assert.match(spanish, /Resultado oficial provisional/);
  assert.match(spanish, /99,2 % escrutado/);
  assert.match(spanish, /152 escaños/);
  assert.match(spanish, /<a class="home-election-cta" href="\/wahlabend\?lang=es#ergebnisse">/);
  assert.match(spanish, /29<span>N<\/span>/);
  assert.match(spanish, /Ver los resultados en detalle/);
  assert.match(spanish, /href="https:\/\/resultados\.29neleccionesgenerales\.[^"]+">Fuente oficial/);
});

test('Spanish political chronology covers all events while retaining source links and original quotes', () => {
  for (const [country, region] of [['de', 'bundestag'], ['es', 'congreso']]) {
    const original = contextFor(country, region).events;
    const spanish = contextFor(country, region, 'es').events;
    assert.equal(spanish.length, original.length);
    for (const [index, event] of original.entries()) {
      const translation = spanish[index];
      assert.equal(translation.id, event.id);
      assert.equal(translation.source.url, event.source.url);
      assert.equal(translation.quote, event.quote);
      assert.notEqual(translation.title, event.title);
      assert.notEqual(translation.description, event.description);
    }
  }
});

test('the homepage banner uses the flag, party logos and poll destination of its language', async () => {
  const template = await page('index');
  const variants = [
    { language: 'de', url: '/', title: 'Deutschland im Umfragevergleich', flag: 'flag-de.svg',
      logos: ['cdu', 'csu', 'afd', 'spd', 'gruene', 'linke', 'bsw', 'fdp'],
      destination: '/?country=de&amp;region=bundestag#umfragen' },
    { language: 'es', url: '/?lang=es', title: 'España en las encuestas', flag: 'flag-es.png',
      logos: ['pp', 'psoe', 'vox', 'sumar', 'podemos', 'erc', 'junts'],
      destination: '/?lang=es&amp;country=es&amp;region=congreso#umfragen' },
  ];
  for (const { language, url, title, flag, logos, destination } of variants) {
    const html = localizePage(template, language, new URL(url, 'http://localhost'));
    const banner = html.match(/<section class="polling-banner"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert.ok(banner);
    assert.ok(banner.includes(`id="polling-banner-title">${title}</h2>`));
    assert.ok(banner.includes(`href="${destination}"`));
    const images = [...banner.matchAll(/src="\/polling-banner\/([^"]+)"/g)].map(([, image]) => image);
    assert.deepEqual(images, [flag, ...logos.map(logo => `${logo}.svg`)]);
    for (const image of images) {
      const file = await readFile(new URL(`../public/polling-banner/${image}`, import.meta.url));
      assert.ok(file.length);
    }
    assert.ok(html.includes('id="home-election"'));
  }
  const election = localizePage(await page('wahlabend'), 'es', new URL('http://localhost/wahlabend?lang=es'));
  assert.doesNotMatch(election, /id="polling-banner-title"/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { renderPrograms } from '../src/programs.js';
import { programs } from '../src/content/programs.js';
import { topics } from '../src/context.js';
import { renderPollingBanner } from '../src/polling-banner.js';

const page = path => renderPrograms(new URL(path, 'https://politik.cruset.com'));
const issues = topics.series.find(s => s.id === 'fgw').topics;

test('all German banner logos open separate, sourced profiles', () => {
  const banner = renderPollingBanner('de', true);
  assert.equal(Object.keys(programs).length, 8);
  for (const [id, party] of Object.entries(programs)) {
    const path = '/parteiprogramme?partei=' + id;
    assert.ok(banner.includes(`href="${path}"`));
    const html = page(path);
    for (const value of [party.name, party.vision, party.values, party.priorities, party.finance, party.source]) {
      assert.ok(value && html.includes(value));
    }
    assert.deepEqual(Object.keys(party.positions).sort(), [...issues].sort());
  }
  assert.ok(page('/parteiprogramme?partei=csu').includes(programs.csu.extra));
  assert.doesNotMatch(renderPollingBanner('es', true), /parteiprogramme/);
});

test('each FGW topic shows the same proposals as the profiles and labels gaps', () => {
  for (const issue of issues) {
    const path = '/themenvergleich?thema=' + encodeURIComponent(issue);
    const html = page(path);
    assert.ok(html.includes(`<h2>${issue}</h2>`));
    assert.equal(html.match(/class="policy"/g).length, 7);
    for (const [id, party] of Object.entries(programs)) {
      const profile = page('/parteiprogramme?partei=' + id);
      assert.ok(profile.includes(path));
      assert.ok(html.includes(party.source));
      const text = party.positions[issue] ?? 'keine direkt vergleichbare Maßnahme';
      assert.ok(html.includes(text) && profile.includes(text));
    }
  }
  assert.doesNotMatch(page('/themenvergleich?thema=%3Cscript%3E'), /<script>/);
  assert.equal(page('/parteiprogramme?partei=constructor'), page('/parteiprogramme'));
});

import { spanishPrograms, spanishIssues, cisLinks } from '../src/content/programs-es.js';
import { contextFor } from '../src/context.js';

test('Spanish profiles link the seven banner parties to the 29N candidacies', () => {
  const banner = renderPollingBanner('es', true);
  assert.equal(Object.keys(spanishPrograms).length, 7);
  for (const [id, party] of Object.entries(spanishPrograms)) {
    const path = '/programas?partido=' + id;
    assert.ok(banner.includes(`href="${path}"`));
    const html = page(path);
    for (const text of [party.name, party.vision, party.finance, party.values, party.priorities]) assert.ok(html.includes(text));
    assert.deepEqual(Object.keys(party.positions), Object.keys(spanishIssues));
    assert.ok(html.includes('programa-29n-' + (id === 'sumar' ? 'frente-amplio' : id) + '.pdf'));
  }
  assert.equal(page('/programas?partido=constructor'), page('/programas'));
  assert.equal(page('/comparador?tema=__proto__'), page('/comparador'));
});

test('Spanish comparisons match national CIS labels and cite the same PDF pages as profiles', () => {
  const national = contextFor('es', 'congreso', 'es').topics;
  assert.deepEqual(national.comparisonLinks, cisLinks);
  assert.equal(contextFor('es', 'katalonien').topics.comparisonLinks, undefined);
  for (const label of Object.keys(cisLinks)) assert.ok(national.series[0].topics.includes(label), label);
  const ranking = Object.entries(national.series[0].observations.at(-1).values).sort((a,b) => b[1] - a[1]);
  for (const [label] of ranking.slice(0,15)) assert.ok(cisLinks[label], label);
  for (const [key, [title]] of Object.entries(spanishIssues)) {
    const path = '/comparador?tema=' + key;
    assert.ok(Object.values(cisLinks).includes(path));
    const html = page(path);
    assert.ok(html.includes(`<h2>${title}</h2>`));
    assert.equal(html.match(/class="policy"/g).length, 7);
    for (const [id, party] of Object.entries(spanishPrograms)) {
      const profile = page('/programas?partido=' + id);
      assert.ok(profile.includes(path));
      const entry = party.positions[key];
      for (const value of entry ? [entry[1], '.pdf#page=' + entry[0]] : ['No se ha identificado']) {
        assert.ok(html.includes(value) && profile.includes(value));
      }
    }
  }
});

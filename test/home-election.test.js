import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { renderHomeElection, HOME_ELECTION_SWITCH } from '../src/home-election.js';
import { parseProviderScope } from '../src/election-provider.js';

const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
const feed = {
  time: '2026-11-30T06:48:00Z', status: 'provisional', counted: 99.2,
  sourceUrl: 'https://resultados.29neleccionesgenerales.com/',
  leaders: [{ label: 'Liste <A>', pct: 40.5, seats: 152 }],
};

test('homepage switches at 08:00 Madrid time even when results are unavailable', () => {
  assert.equal(new Date(HOME_ELECTION_SWITCH).toISOString(), '2026-11-30T07:00:00.000Z');
  const before = renderHomeElection(html, null, null, HOME_ELECTION_SWITCH - 1);
  assert.match(before, /<a class="election-banner"/);
  assert.match(before, /property="og:image"/);
  assert.match(before, /data-switch-delay="1"/);
  const after = renderHomeElection(html, null, null, HOME_ELECTION_SWITCH);
  assert.doesNotMatch(after, /<a class="election-banner"|property="og:image"/);
  assert.match(after, /Ergebnis noch nicht verfügbar/);
  assert.match(after, /Amtliche Quelle/);
});

test('homepage shows vote shares, published seats and status without interpreting source labels as markup', () => {
  const after = renderHomeElection(html, feed, null, HOME_ELECTION_SWITCH);
  assert.match(after, /Vorläufiges amtliches Ergebnis/);
  assert.match(after, /07:48 Uhr \(Madrid\) · 99,2 % ausgezählt/);
  assert.match(after, /Liste &lt;A&gt;/);
  assert.match(after, /40,5 % · 152 Sitze/);

  const provider = { ...feed, time: '2026-11-30T06:58:00Z', status: 'final', leaders: [{ label: 'Liste B', pct: 42 }] };
  const final = renderHomeElection(html, feed, provider, HOME_ELECTION_SWITCH);
  assert.match(final, /Amtliches Endergebnis/);
  assert.match(final, /Liste B/);
  assert.doesNotMatch(final, /152 Sitze/);
});

test('national fallback accepts only official, published results for Spain', () => {
  const manifest = { phase: 'results', seq: 42, embargo: false };
  const data = {
    official: true, scope: { type: 'es', code: '00' }, seq: 42,
    updated_at: feed.time, counted: { pct: 99.2 },
    results: [{ acronym: 'Liste A', pct: 40.5, votes: 405 }],
  };
  assert.deepEqual(parseProviderScope(data, manifest, '', HOME_ELECTION_SWITCH).result.leaders, [
    { label: 'Liste A', pct: 40.5 },
  ]);
  assert.equal(parseProviderScope(data, { ...manifest, embargo: true }, '', HOME_ELECTION_SWITCH).result, null);
  assert.equal(parseProviderScope({ ...data, official: false }, manifest, '', HOME_ELECTION_SWITCH), null);
});

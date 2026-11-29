import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { closestSeat, createTurnoutUpdates, explainSeats, readPressTurnout } from '../src/election-extras.js';
import { createElectionProvider, parseProviderScope, validProviderPath } from '../src/election-provider.js';

const afterResults = Date.parse('2026-11-29T20:02:00Z');
const examplePress = '<meta property="article:modified_time" content="2026-11-29T18:39:00+01:00">' +
  '<p>La participación alcanza el <strong>45,75%</strong> del censo a las dos de la tarde, más que en 2023, cuando habían votado un 40,48%, según el Ministerio del Interior.</p>' +
  '<p>La participación alcanza el <strong>61,27%</strong> a las 18:00, por encima del registro de 2023, del 53,13%, según el Ministerio del Interior.</p>' +
  '<p>La participación fue del 94,12% a las 18:00 frente al 50% en 2023 en otro país.</p>';

test('turnout matches the same local time, preserves the 14:00 baseline and hides an unreleased second advance', async t => {
  const path = await mkdtemp(join(tmpdir(), 'politik-turnout-'));
  t.after(() => rm(path, { recursive: true, force: true }));
  let now = Date.parse('2026-11-29T14:10:00Z');
  const updates = await createTurnoutUpdates(path, async () => new Response(examplePress), () => now);
  const [first, second] = updates.read().rows;
  assert.deepEqual([first.current, first.previous, first.difference], [45.75, 40.48, 5.27]);
  assert.equal(second.current, null);
  assert.equal(updates.read('08056').rows[0].current, null);
  assert.equal(updates.read('08056').rows[0].previous, 37.72);
  assert.deepEqual(readPressTurnout(examplePress, now), []);
  now = Date.parse('2026-11-29T17:40:00Z');
  assert.equal(readPressTurnout(examplePress.replace(/Ministerio del Interior/g, 'partido'), now)[1], null);
  await updates.refresh();
  const refreshed = await createTurnoutUpdates(path, async () => { throw new Error('offline'); }, () => now);
  assert.equal(refreshed.read().rows[1].current, 61.27);
  assert.equal(refreshed.read().rows[1].difference, 8.14);
});

test('last seat compares the next quotient, enforces the valid-vote threshold and excludes incomplete districts', () => {
  const district = { nombre: 'Distrito', escanos: 2, blancos: 50, escrutado: 80, candidaturas: [
    { siglas: 'A', votos: 1000, escanos: 2 }, { siglas: 'B', votos: 490, escanos: 0 }, { siglas: 'C', votos: 40, escanos: 0 },
  ] };
  assert.deepEqual(closestSeat(district), { district: 'Distrito', winner: 'A', runnerUp: 'B', extraVotes: 11, counted: 80 });
  assert.equal(closestSeat({ ...district, escanos: 3 }), null);
  assert.equal(closestSeat({ ...district, candidaturas: [{ siglas: 'A', votos: 1000, escanos: 2 }, { siglas: 'C', votos: 30, escanos: 0 }] }), null);
  assert.equal(closestSeat({ ...district, candidaturas: [{ siglas: 'A', votos: 1000, escanos: 2 }, { siglas: 'B', votos: 520, escanos: 0 }] }), null);
});

test('seat analysis waits for all 350, compares the BOE election baseline and labels mathematical minimum majorities', () => {
  const seats = [
    { id: 'p', label: 'PP', seats: 146 }, { id: 'psc', label: 'PSC-PSOE', seats: 20 },
    { id: 's', label: 'PSOE', seats: 98 }, { id: 'v', label: 'Vox', seats: 39 },
    { id: 'f', label: 'Frente Amplio', seats: 31 }, { id: 'a', label: 'Otros', seats: 16 },
  ];
  assert.equal(explainSeats({ seats: seats.slice(0, -1) }), null);
  const summary = explainSeats({ seats, unseated: [{ id: 'upn', label: 'UPN' }] });
  assert.equal(summary.threshold, 176);
  assert.deepEqual(summary.gains[0], { party: 'PP', before: 137, after: 146, difference: 9 });
  assert.deepEqual(summary.losses, [{ party: 'PSOE', before: 121, after: 118, difference: -3 }, { party: 'UPN', before: 1, after: 0, difference: -1 }]);
  assert.ok(summary.majorities.some(row => row.parties.join(' + ') === 'PP + Vox' && row.seats === 185));
  assert.ok(summary.majorities.every(row => row.parties.length <= 3 && row.seats >= 176));
});

const host = 'https://api.generales29n.com';
const root = host + '/v1/congreso-2026-11/';
const manifest = { version: 1, official: true, election: 'congreso-2026-11', seq: 42, phase: 'results', embargo: false, base: root + '42/', root, mun_index: '_idx/mun/{prov}.json' };
const municipal = {
  official: true, seq: 41, updated_at: '2026-11-29T20:01:00Z', scope: { type: 'mun', code: '08056' },
  counted: { pct: 42 }, turnout: { advance_1_pct: 42, ref: { election: 'congreso-2023-07', advance_1_pct: 37.72 } },
  results: [{ acronym: 'Candidatura A', votes: 500, pct: 36 }],
};

test('licensed municipality adapter respects the published index, host boundary, and embargo', async () => {
  const requests = [];
  const files = new Map([[root + 'manifest.json', manifest], [root + '42/_idx/mun/08.json', { '08056': '41/mun/08056.json' }], [root + '41/mun/08056.json', municipal]]);
  const provider = createElectionProvider('separate-test-key', async (url, options) => {
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers['X-Api-Key'], 'separate-test-key');
    assert.ok(files.has(url));
    requests.push(url);
    return Response.json(files.get(url));
  }, () => afterResults);
  const result = await provider.municipality('08056');
  assert.equal(result.result.counted, 42);
  assert.equal(result.result.leaders[0].pct, 36);
  assert.equal(result.turnout[0].previous, 37.72);
  assert.equal((await provider.municipality('08056')).result.counted, 42);
  assert.equal(requests.length, 3);
  assert.equal(parseProviderScope(municipal, { ...manifest, embargo: true }, '08056', afterResults).result, null);
  assert.equal(parseProviderScope({ ...municipal, official: false }, manifest, '08056', afterResults), null);
  assert.equal(validProviderPath('https://example.org/v1/congreso-2026-11/41/mun/08056.json', /^41\/mun\/08056\.json$/, root), null);
  assert.equal(await createElectionProvider('', () => { throw new Error('A key is required'); }).municipality('08056'), null);
});

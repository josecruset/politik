import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createElectionResults, electionPollComparison, parseNationalResults, recordElectionResult } from '../src/election-results.js';
import { congresoVoteBreakdown, sharesWithNonVoters } from '../public/election-shares.js';

const time = '2026-11-29T20:01:00.000Z';
const officialUrl = 'https://resultados.29neleccionesgenerales.es/';
const feed = {
  disponible: true, tipo: 'provisional', actualizado: time, escrutado: 10,
  fuente: { url: officialUrl },
  circunscripciones: [
    { nombre: 'Barcelona', escanos: 32, blancos: 50, candidaturas: [
      { id: 'pp', siglas: 'PP', votos: 400, escanos: 7 },
      { id: 'psoe', siglas: 'PSC-PSOE', votos: 1000, escanos: 25 },
    ] },
    { nombre: 'Madrid', escanos: 37, blancos: 50, candidaturas: [
      { id: 'pp', siglas: 'PP', votos: 600, escanos: 24 },
      { id: 'psoe', siglas: 'PSOE', votos: 400, escanos: 13 },
    ] },
  ],
};

test('electorate shares separate invalid ballots from non-voters and use counted districts', () => {
  const national = {
    ...feed,
    circunscripciones: Array.from({ length: 52 }, (_, i) => ({
      nombre: String(i), censo: 200, censoEscrutado: 100, votantes: 80, nulos: 5, blancos: 5,
      candidaturas: [{ id: 'pp', siglas: 'PP', votos: 70 }],
    })),
  };
  const result = parseNationalResults(national, Date.parse(time));
  assert.deepEqual(result.electorate, { validShare: .75, nonVoterShare: .2, partial: true });
  assert.equal(result.leaders[0].pct, 93.33);
  assert.deepEqual(sharesWithNonVoters(result.partyResults, result.electorate), [
    { label: 'PP', pct: 70, seats: null }, { label: 'Nichtwähler', pct: 20 },
  ]);
  national.circunscripciones[0].votantes += 1;
  assert.equal(parseNationalResults(national, Date.parse(time)).electorate, undefined);
});

test('national results add matching provincial rows and use valid votes including blanks', () => {
  const result = parseNationalResults(feed, Date.parse(time));
  assert.equal(result.status, 'provisional');
  assert.equal(result.time, time);
  assert.equal(result.counted, 10);
  assert.equal(result.sourceUrl, officialUrl);
  assert.deepEqual(result.voteShares, { 'es-pp': 40, 'es-psoe': 56 });
  assert.deepEqual(result.seats.map(party => [party.id, party.seats]), [['psoe', 38], ['pp', 31]]);
});

test('Congreso chart shares account for the full selected denominator and retain each candidature', () => {
  const parties = [
    { label: 'PP', pct: 60, seats: 10 },
    { label: 'PSOE', pct: 34.996, seats: 5 },
    { label: 'Minor list', pct: 0.004, seats: 0 },
  ];
  const valid = congresoVoteBreakdown(parties);
  assert.deepEqual(valid.map(row => row.label), ['PP', 'PSOE', 'Leere Stimmzettel', 'Minor list']);
  const electorate = congresoVoteBreakdown(parties, { validShare: .75, nonVoterShare: .2 });
  assert.deepEqual(electorate.map(row => row.label), ['PP', 'PSOE', 'Nichtwähler', 'Ungültige Stimmen', 'Leere Stimmzettel', 'Minor list']);
  assert.equal(electorate[0].pct, 45);
  assert.equal(electorate[0].seats, 10);
  assert.equal(electorate.at(-1).pct, 0.003);
  for (const rows of [valid, electorate]) {
    assert.ok(Math.abs(rows.reduce((total, row) => total + row.pct, 0) - 100) < 1e-8);
  }
});

test('the live feed excludes embargoed, simulated, future and unattributed results', () => {
  const now = Date.parse(time);
  assert.equal(parseNationalResults(feed, Date.parse('2026-11-29T19:59:59Z')), null);
  assert.equal(parseNationalResults({ ...feed, embargo: true }, now), null);
  assert.equal(parseNationalResults({ ...feed, simulacro: true }, now), null);
  assert.equal(parseNationalResults({ ...feed, tipo: 'ensayo' }, now), null);
  assert.equal(parseNationalResults({ ...feed, fuente: { url: 'https://example.org/' } }, now), null);
  assert.equal(parseNationalResults({ ...feed, actualizado: '2026-11-29T20:02:00Z' }, now), null);
  assert.equal(parseNationalResults({ ...feed, tipo: 'oficial' }, now).status, 'final');
});

test('unconfirmed seats do not enter history and a corrected result replaces the same timestamp', () => {
  const now = Date.parse(time);
  const result = parseNationalResults(feed, now);
  const state = recordElectionResult(null, result);
  assert.equal(recordElectionResult(state, { ...result }).history.length, 1);
  assert.equal(recordElectionResult(state, { ...result, counted: 20 }).history[0].counted, 20);

  const incomplete = structuredClone(feed);
  delete incomplete.circunscripciones[0].candidaturas[0].escanos;
  const candidate = parseNationalResults(incomplete, now);
  assert.deepEqual(candidate.voteShares, result.voteShares);
  assert.deepEqual(candidate.seats, []);
  assert.deepEqual(recordElectionResult(state, { ...candidate, time: '2026-11-29T20:02:00.000Z' }).history, state.history);
});

test('comparison uses the last pre-election values, preserves missing shares and computes percentage points', () => {
  const data = {
    latestPoll: { date: '2026-11-23', pollster: 'Testinstitut', values: { 'es-pp': 35, 'es-psoe': 30 } },
    parties: [{ id: 'es-pp', label: 'PP' }, { id: 'es-psoe', label: 'PSOE' }],
    points: [
      { date: '2026-11-23', values: { 'es-pp': { value: 34 }, 'es-psoe': { value: 29 } } },
      { date: '2026-11-30', values: { 'es-pp': { value: 50 } } },
    ],
  };
  const compare = electionPollComparison(data, { 'es-pp': 40 });
  assert.equal(compare.date, '2026-11-23');
  assert.equal(compare.averageDate, '2026-11-23');
  assert.deepEqual(compare.rows.find(row => row.party === 'PP'), { party: 'PP', poll: 35, average: 34, result: 40, difference: 6 });
  assert.equal(compare.rows.find(row => row.party === 'PSOE').difference, null);
  assert.ok(electionPollComparison(null).rows.some(row => row.party === 'PP' && row.poll !== null));
});

test('a single scheduled upstream read is shared and saved seats survive a restart', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'politik-wahlabend-'));
  let now = Date.parse('2026-11-29T19:59:59.000Z'), requests = 0;
  const fetchFixture = async () => {
    requests++;
    return Response.json(feed);
  };
  try {
    const cache = await createElectionResults(dir, fetchFixture, () => now);
    await cache.refresh();
    assert.equal(requests, 0);
    now = Date.parse(time);
    await Promise.all([cache.refresh(), cache.refresh()]);
    assert.equal(requests, 1);
    const restarted = await createElectionResults(dir, fetchFixture, () => now);
    assert.deepEqual(restarted.read(), cache.read());
    assert.equal(restarted.read().history.length, 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

// Regression for the production feed's provenance and regional ballot names.
test('provider source stays provisional and candidacy aliases do not use editorial family IDs', () => {
  const data = structuredClone(feed);
  data.fuente.url = 'https://generales29n.com/';
  data.tipo = 'oficial';
  data.circunscripciones = [{ nombre: 'Test', blancos: 10, candidaturas: [
    { siglas: 'PSC', votos: 100, id: 'psoe' },
    { siglas: 'PSdeG-PSOE', votos: 100, id: 'psdeg' },
    { siglas: 'UPN-PP', votos: 100, id: 'upn' },
    { siglas: 'COMUNS-FRONT AMPLI', votos: 100, id: 'sumar' },
    { siglas: 'COMPROMIS-EUPV-PODEM-ERPV', votos: 100, id: 'podemos' },
    { siglas: 'JxCat', votos: 100, id: 'junts' },
    { siglas: 'PODEMOS', votos: 100, id: 'podemos-only' },
    { siglas: 'NC-BC, PODEMOS, IU, SUMAR', votos: 100, id: 'canary' },
    { siglas: 'Unknown', votos: 190, id: 'pp' },
  ] }];
  const result = parseNationalResults(data, Date.parse(time));
  assert.equal(result.status, 'provisional');
  assert.equal(result.sourceKind, 'intermediary');
  assert.match(result.sourceNote, /HTTP 403/);
  assert.deepEqual(result.voteShares, { 'es-psoe': 20, 'es-fa': 10, 'es-fv': 10, 'es-junts': 10, 'es-podemos': 10 });
  assert.ok(electionPollComparison(null, result.voteShares).rows.some(row => row.party === 'Junts' && row.result === 10));
});

test('percentage point difference agrees with the displayed rounded average', () => {
  const compare = electionPollComparison({ points: [{ date: '2026-11-23', values: { 'es-pp': { value: 31.0333 } } }] }, { 'es-pp': 32.95 });
  const row = compare.rows.find(row => row.party === 'PP');
  assert.equal(row.average, 31.03);
  assert.equal(row.difference, 1.92);
});

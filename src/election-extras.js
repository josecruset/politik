import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { SPAIN_2026_RESULTS_START, SPAIN_2026_RESULTS_URL } from './spain.js';

const historical = JSON.parse(await readFile(new URL('./content/turnout-2023-07.json', import.meta.url), 'utf8'));
export const historicalSeatsUrl = 'https://www.boe.es/diario_boe/txt.php?id=BOE-A-2023-18907';
export const municipalityCodes = Object.freeze(Object.keys(historical.municipalities));
const press = 'https://www.rtve.es/noticias/20261129/elecciones-2026-datos-participacion/17321123.shtml';
const releases = ['14:30', '18:30'].map(time => Date.parse('2026-11-29T' + time + ':00+01:00'));
const firstSnapshot = { current: 45.75, previous: 40.48, time: '2026-11-29T14:05:00.000Z', sourceUrl: press };
const archiveTime = Date.parse(firstSnapshot.time);
const percent = value => Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
const unsigned = value => Number.isSafeInteger(value) && value >= 0;
const round = value => Math.round(value * 100) / 100;
const seatBaseline = [
  ['pp', 'PP', 137], ['psoe', 'PSOE', 121], ['vox', 'Vox', 33], ['sumar', 'Sumar', 31],
  ['erc', 'ERC', 7], ['junts', 'Junts', 7], ['bildu', 'EH Bildu', 6], ['pnv', 'EAJ-PNV', 5],
  ['bng', 'BNG', 1], ['cca', 'CCa', 1], ['upn', 'UPN', 1],
];
const key = name => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const families = new Map(seatBaseline.map(([id]) => [id, id]));
for (const [alias, id] of Object.entries({
  psc: 'psoe', pscpsoe: 'psoe', psoepsc: 'psoe', partidoPopular: 'pp', ehbildu: 'bildu', eajpnv: 'pnv',
  juntspercatalunya: 'junts', juntspuntcat: 'junts', esquerrarepublicana: 'erc', coalicioncanaria: 'cca',
})) families.set(key(alias), id);
const familyOf = party => families.get(key(party.label)) ?? families.get(key(party.id.replace(/^es-/, '')));

export function explainSeats(result) {
  const seats = result?.seats ?? [];
  if (seats.reduce((sum, party) => sum + party.seats, 0) !== 350) return null;
  const grouped = new Map(), current = new Map();
  for (const party of seats) {
    const family = familyOf(party);
    const id = family ?? party.id;
    const existing = current.get(id);
    current.set(id, { label: seatBaseline.find(row => row[0] === family)?.[1] ?? party.label, seats: (existing?.seats ?? 0) + party.seats });
    if (family) grouped.set(family, (grouped.get(family) ?? 0) + party.seats);
  }
  for (const party of result.unseated ?? []) {
    const family = familyOf(party);
    if (family && !grouped.has(family)) grouped.set(family, 0);
  }
  const changes = seatBaseline.flatMap(([id, party, before]) => {
    if (!grouped.has(id)) return [];
    const after = grouped.get(id);
    return before === after ? [] : [{ party, before, after, difference: after - before }];
  }).sort((a, b) => b.difference - a.difference);
  const parties = [...current.values()].sort((a, b) => b.seats - a.seats);
  const threshold = 176;
  const combinations = [];
  function add(from, selected, total) {
    if (total >= threshold) {
      if (selected.every(party => total - party.seats < threshold)) combinations.push({ parties: selected.map(p => p.label), seats: total });
      return;
    }
    if (selected.length === 3) return;
    for (let i = from; i < parties.length; i++) add(i + 1, [...selected, parties[i]], total + parties[i].seats);
  }
  add(0, [], 0);
  combinations.sort((a, b) => a.parties.length - b.parties.length || b.seats - a.seats);
  return { threshold, gains: changes.filter(p => p.difference > 0).slice(0, 3), losses: changes.filter(p => p.difference < 0).slice(-3).reverse(),
    majorityCount: combinations.length, majorities: combinations.slice(0, 6), sourceUrl: historicalSeatsUrl };
}

export function closestSeat(district) {
  if (!unsigned(district.escanos) || district.escanos < 1 || district.escanos > 52 || !unsigned(district.blancos)) return null;
  const votes = district.candidaturas;
  if (!votes.length || votes.some(row => !unsigned(row.votos) || !unsigned(row.escanos))) return null;
  const valid = votes.reduce((sum, row) => sum + row.votos, district.blancos);
  if (!valid || !unsigned(valid) || votes.reduce((sum, row) => sum + row.escanos, 0) !== district.escanos) return null;
  const oneSeat = district.escanos === 1 && /^(ceuta|melilla)$/i.test(district.nombre.trim());
  const eligible = votes.filter(row => row.votos > 0 && (oneSeat || BigInt(row.votos) * 100n >= BigInt(valid) * 3n));
  if (eligible.length < 2 || eligible.reduce((sum, row) => sum + row.escanos, 0) !== district.escanos) return null;
  // Compare the last winning quotient with the next quotient of each other
  // eligible list. An integer vote past equality guarantees a larger quotient.
  const winners = eligible.filter(row => row.escanos > 0).sort((a, b) => {
    const difference = BigInt(a.votos) * BigInt(b.escanos) - BigInt(b.votos) * BigInt(a.escanos);
    return difference < 0n ? -1 : difference > 0n ? 1 : a.votos - b.votos;
  });
  const winner = winners[0];
  const challengers = [];
  for (const candidate of eligible) {
    if (candidate === winner) continue;
    const other = BigInt(candidate.votos) * BigInt(winner.escanos);
    const boundary = BigInt(winner.votos) * BigInt(candidate.escanos + 1);
    if (other > boundary || other === boundary && candidate.votos > winner.votos) return null;
    const extra = Number(boundary / BigInt(winner.escanos) + 1n - BigInt(candidate.votos));
    if (unsigned(extra)) challengers.push({ label: candidate.siglas, extra });
  }
  const next = challengers.sort((a, b) => a.extra - b.extra)[0];
  return next ? { district: district.nombre.trim(), winner: winner.siglas, runnerUp: next.label, extraVotes: next.extra, counted: percent(district.escrutado) } : null;
}

function textOf(html) {
  return html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ').replace(/&(?:oacute|iacute);/gi, c => /^&o/i.test(c) ? 'ó' : 'í').replace(/\s+/g, ' ').trim();
}

export function readPressTurnout(html, now = Date.now()) {
  const articleTime = Date.parse(html.match(/<meta\b[^>]*property="article:modified_time"[^>]*content="([^"]+)"/i)?.[1] ?? '');
  if (!Number.isFinite(articleTime) || articleTime < releases[0] || articleTime > now) return [];
  const paragraphs = [...html.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)].map(match => textOf(match[1]));
  const clocks = [/(?:14[.:]00|dos de la tarde)/, /(?:18[.:]00|seis de la tarde)/];
  return clocks.map((clock, index) => {
    if (articleTime < releases[index]) return null;
    for (const paragraph of paragraphs) {
      if (!/ministerio del interior/i.test(paragraph) || !/\b2023\b/.test(paragraph)) continue;
      const beforeClock = /\bparticipación\b[^.!?]{0,160}?(?<current>\d{1,3}(?:[,.]\d{1,2})?)\s*%[^.!?]{0,65}?\b/;
      const afterClock = /\b[^.!?]{0,150}?\b2023\b[^.!?]{0,95}?(?<previous>\d{1,3}(?:[,.]\d{1,2})?)\s*%/;
      const match = new RegExp(beforeClock.source + clock.source + afterClock.source, 'i').exec(paragraph);
      if (!match) continue;
      const current = percent(Number(match.groups.current.replace(',', '.')));
      const previous = percent(Number(match.groups.previous.replace(',', '.')));
      if (current !== null && previous !== null) return { current, previous, time: new Date(articleTime).toISOString(), sourceUrl: press };
    }
    return null;
  });
}

function turnoutRows(baseline, rows, now) {
  return ['14:00', '18:00'].map((label, index) => {
    const row = now >= releases[index] && Date.parse(rows[index]?.time) <= now ? rows[index] : null;
    const previous = row?.previous ?? baseline[index] ?? null;
    const current = row?.current ?? null;
    return { label, previous, current, difference: previous !== null && current !== null ? round(current - previous) : null,
      time: row?.time ?? null, sourceUrl: row?.sourceUrl ?? null };
  });
}

export async function createTurnoutUpdates(cacheDir, fetchSource = fetch, now = Date.now) {
  const path = cacheDir + '/wahlabend-turnout-2026.json';
  let records = [firstSnapshot], lastAttempt = 0, pending;
  function updatedRecords(next) {
    const result = [...records];
    for (let i = 0; i < releases.length; i++) {
      const record = next?.[i], time = Date.parse(record?.time);
      if (record?.sourceUrl === press && percent(record.current) !== null && percent(record.previous) !== null
          && time >= Math.max(releases[i], archiveTime, Date.parse(records[i]?.time) || 0) && time <= now()) result[i] = record;
    }
    return result;
  }
  try { records = updatedRecords(JSON.parse(await readFile(path, 'utf8'))); }
  catch { /* Published first advance remains available without a cache. */ }
  return {
    refresh() {
      const time = now();
      if (pending || time < releases[0] || time > SPAIN_2026_RESULTS_START + 86400000 || time - lastAttempt < 120_000) return pending;
      lastAttempt = time;
      pending = (async () => {
        const response = await fetchSource(press, { signal: AbortSignal.timeout(7000), redirect: 'error' });
        if (!response.ok || !response.body || Number(response.headers.get('content-length')) > 2_000_000) return;
        let size = 0;
        const chunks = [];
        for await (const chunk of response.body) {
          size += chunk.length;
          if (size > 2_000_000) return;
          chunks.push(chunk);
        }
        const updated = updatedRecords(readPressTurnout(Buffer.concat(chunks).toString('utf8'), now()));
        if (JSON.stringify(updated) === JSON.stringify(records)) return;
        await mkdir(cacheDir, { recursive: true });
        await writeFile(path + '.tmp', JSON.stringify(updated));
        await rename(path + '.tmp', path);
        records = updated;
      })().catch(() => {}).finally(() => { pending = undefined; });
      return pending;
    },
    read(code = '', provider = []) {
      const baseline = code ? historical.municipalities[code] : historical.national;
      const national = code ? [] : records;
      return { rows: turnoutRows(baseline, [provider[0] ?? national[0], provider[1] ?? national[1]], now()),
        historicalUrl: code ? municipalityReference(code) : historical.sourceUrl, officialUrl: SPAIN_2026_RESULTS_URL };
    },
  };
}

function municipalityReference(code) {
  return 'https://datos.generales29n.com/v1/hist/congreso-2023-07/mun/' + code + '.json';
}

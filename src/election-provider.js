import { readFile } from 'node:fs/promises';
import { SPAIN_2026_RESULTS_START, SPAIN_2026_RESULTS_URL } from './spain.js';
import { congresoElectorate } from './election-electorate.js';

const origin = 'https://api.generales29n.com';
const root = '/v1/congreso-2026-11/';
const start = Date.parse('2026-11-29T09:00:00+01:00');
const maxBytes = 2_000_000;
const allowedSourceHosts = new Set(['resultados.29neleccionesgenerales.com', 'resultados.29neleccionesgenerales.es', 'www.interior.gob.es', 'infoelectoral.interior.gob.es', 'www.boe.es']);
const verifiedPercent = value => Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;

export function validProviderPath(value, pattern, base = origin) {
  const url = typeof value === 'string' ? URL.parse(value, base) : null;
  return url?.origin === origin && !url.username && !url.password && !url.search && !url.hash && url.pathname.startsWith(root) && pattern.test(url.pathname.slice(root.length)) ? url.href : null;
}

function sourceFor(value) {
  const url = typeof value === 'string' ? URL.parse(value) : null;
  return url?.protocol === 'https:' && allowedSourceHosts.has(url.hostname) && !url.username && !url.password && !url.port ? url.href : SPAIN_2026_RESULTS_URL;
}

export function parseProviderScope(data, manifest, code, now = Date.now()) {
  const scope = data?.scope;
  if (data?.official !== true || scope?.type !== (code ? 'mun' : 'es') || scope.code !== (code || '00')) return null;
  const stamp = Date.parse(data.updated_at);
  if (!(start <= stamp && stamp <= now) || !Number.isSafeInteger(data.seq) || data.seq <= 0 || data.seq > manifest.seq) return null;
  const time = new Date(stamp).toISOString(), sourceUrl = sourceFor(data.source_url ?? manifest.source_url);
  const turnout = [1, 2].map(n => {
    const current = verifiedPercent(data.turnout?.['advance_' + n + '_pct']);
    const previous = data.turnout?.ref?.election === 'congreso-2023-07'
      ? verifiedPercent(data.turnout.ref['advance_' + n + '_pct']) : null;
    return current > 0 ? { current, previous: previous > 0 ? previous : null, time, sourceUrl } : null;
  });
  const counted = verifiedPercent(data.counted?.pct);
  const mayShowVotes = manifest.embargo === false && ['results', 'provisional_final', 'final'].includes(manifest.phase) && stamp >= SPAIN_2026_RESULTS_START && counted !== null && counted > 0;
  const leaders = mayShowVotes && Array.isArray(data.results) ? data.results.flatMap(row => {
    const pct = verifiedPercent(row?.pct), label = typeof row?.acronym === 'string' ? row.acronym.trim() : '';
    return label && label.length <= 120 && pct > 0 && Number.isSafeInteger(row.votes) && row.votes > 0 ? [{ label, pct }] : [];
  }).sort((a, b) => b.pct - a.pct).slice(0, code ? 3 : 5) : [];
  const electorate = leaders.length ? congresoElectorate(data) : null;
  const result = leaders.length ? { time, sourceUrl, counted, leaders, status: manifest.phase === 'final' && data.seats_provisional === false ? 'final' : 'provisional',
    ...(electorate ? { electorate } : {}) } : null;
  return { turnout, result };
}

export async function electionProviderKey(cacheDir) {
  if (process.env.GENERALES29N_API_KEY) return process.env.GENERALES29N_API_KEY.trim();
  try { return (await readFile(cacheDir + '/generales29n-api.key', 'utf8')).trim(); }
  catch { return ''; }
}

export function createElectionProvider(apiKey, fetchSource = fetch, now = Date.now) {
  if (!apiKey) return { async national() { return null; }, async municipality() { return null; } };
  let nextManifest = 0, manifest, inflight, throttleUntil = 0;
  const scopes = new Map(), dataFiles = new Map();
  async function fetchJson(url) {
    if (now() < throttleUntil) throw new Error('Datenabruf wartet');
    if (URL.parse(url)?.origin !== origin) throw new Error('Unzulässige Datenquelle');
    const response = await fetchSource(url, { signal: AbortSignal.timeout(5000), redirect: 'error', headers: { Accept: 'application/json', 'X-Api-Key': apiKey } });
    if (response.status === 429) {
      const retry = Number(response.headers.get('retry-after')) || 60;
      throttleUntil = now() + Math.max(30, retry) * 1000;
    }
    if (!response.ok || !response.body) throw new Error('Ergebnisdaten nicht verfügbar');
    let size = 0;
    const chunks = [];
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > maxBytes) throw new Error('Ergebnisdatei zu groß');
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }
  function sharedFile(url) {
    if (dataFiles.has(url)) return dataFiles.get(url);
    const request = fetchJson(url).catch(error => {
      dataFiles.delete(url);
      throw error;
    });
    dataFiles.set(url, request);
    return request;
  }
  async function version() {
    if (inflight) return inflight;
    if (now() < start || now() < nextManifest) return manifest;
    nextManifest = now() + 30_000;
    inflight = (async () => {
      const file = await fetchJson(origin + root + 'manifest.json');
      if (file?.official !== true || file.version !== 1 || file.election !== 'congreso-2026-11' || !Number.isSafeInteger(file.seq) || file.seq < 1 || file.root !== origin + root
          || !['turnout', 'results', 'provisional_final', 'final'].includes(file.phase)) return manifest;
      const base = validProviderPath(file.base, /^\d+\/$/);
      if (base !== origin + root + file.seq + '/') return manifest;
      if (manifest?.seq !== file.seq) dataFiles.clear();
      manifest = { ...file, base };
      return manifest;
    })().catch(() => manifest).finally(() => { inflight = undefined; });
    return inflight;
  }
  async function scope(code) {
    const update = await version();
    const saved = scopes.get(code);
    const last = update && (saved?.seq > update.seq || update.embargo && saved?.data?.result) ? undefined : saved;
    if (!update || update.seq === last?.seq) return last?.data ?? null;
    try {
      let url = update.base + 'es.json';
      if (code) {
        if (update.mun_index !== '_idx/mun/{prov}.json') return last?.data ?? null;
        const index = await sharedFile(update.base + update.mun_index.replace('{prov}', code.slice(0, 2)));
        const path = index?.municipalities?.[code] ?? index?.mun?.[code] ?? index?.[code];
        const relative = typeof path === 'string' ? path : path?.path;
        url = validProviderPath(relative, new RegExp('^[0-9]+/mun/' + code + '\\.json$'), origin + root);
      }
      if (!url) return last?.data ?? null;
      const data = parseProviderScope(await sharedFile(url), update, code, now());
      if (data) scopes.set(code, { seq: update.seq, data });
      return data ?? last?.data ?? null;
    } catch {
      return last?.data ?? null;
    }
  }
  return { national: () => scope(''), municipality: code => scope(code) };
}

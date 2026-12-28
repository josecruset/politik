import { languageOrigins, localizeMarkup, localizePage, siteLanguage } from './site-language.js';
import { pollingBannerFiles } from './polling-banner.js';
import { socialPreviewFiles } from './social-preview.js';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { buildData, buildStateData, rollingApprovalAverage, SHEETS, SOURCE_ID } from './data.js';

import { COUNTRIES, findArea, cacheName } from './countries.js';
import { fetchSpainData, isoDate, parseSpain2026Result, SPAIN_POLICY, SPAIN_2026_ELECTION_DATE, SPAIN_2026_RESULTS_START, SPAIN_2026_RESULTS_URL, withSpainCampaignSnapshot } from './spain.js';
import { fetchCataloniaData, CATALONIA_POLICY } from './catalonia.js';
import { fetchBarcelonaData, BARCELONA_POLICY } from './barcelona.js';
import { programPaths, renderPrograms } from './programs.js';
import { contextFor } from './context.js';
import { buildUSAData, USA_POLICY, USA_POLLS_URL } from './usa.js';
import { fetchPolymarket, marketStatus, marketsResolved, MARKET_TTL } from './polymarket.js';
import { feedStatus, pollWindow, REFRESH_INTERVAL as ttl } from './feed-status.js';
import { createElectionNews } from './election-news.js';
import { createElectionResults, electionPollComparison } from './election-results.js';
import { createTurnoutUpdates, explainSeats, municipalityCodes } from './election-extras.js';
import { createElectionProvider, electionProviderKey } from './election-provider.js';
import { createElectionXFeed } from './election-x.js';
import { homeElectionCard, renderHomeElection, HOME_ELECTION_SWITCH } from './home-election.js';
import { officialElectorate } from './election-electorate.js';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const cacheDir = process.env.DATA_DIR || fileURLToPath(new URL('../data/', import.meta.url));
const areas = COUNTRIES.flatMap(country => country.regions.map(region => ({ ...region, country: country.id })));
const caches = new Map();
for (const region of areas) {
  let data = null;
  try { data = JSON.parse(await readFile(`${cacheDir}/${cacheName(region.country, region.id)}.json`, 'utf8')); } catch {}
  if (region.country === 'us' ? data?.usaPolicy !== USA_POLICY : region.id === 'barcelona' ? data?.barcelonaPolicy !== BARCELONA_POLICY : region.id === 'katalonien' ? data?.cataloniaPolicy !== CATALONIA_POLICY : region.country === 'es' ? data?.spainPolicy !== SPAIN_POLICY : region.id !== 'bundestag' && data?.statePolicy !== 1) data = null;
  if (data && region.id === 'congreso') data = withSpainCampaignSnapshot(data);
  // Upgrade persisted raw observations even when the source is temporarily offline.
  for (const series of data?.approval || []) {
    if (series.aggregation !== 'rolling-7-days') {
      series.points = rollingApprovalAverage(series.points);
      series.aggregation = 'rolling-7-days';
    }
  }
  caches.set(region.id, { data, pending: null, lastAttempt: 0, lastError: null });
}

async function fetchSheet(gid) {
  const response = await fetch(`https://docs.google.com/spreadsheets/d/${SOURCE_ID}/export?format=csv&gid=${gid}`, { signal: AbortSignal.timeout(45000) });
  if (!response.ok) throw new Error(`Google Sheets: HTTP ${response.status}`);
  const csv = await response.text();
  if (/^\s*</.test(csv)) throw new Error('Google Sheets liefert keine CSV-Daten');
  return csv;
}
async function fetchJson(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(45000) });
  if (!response.ok) throw new Error(`JSON-Datenquelle: HTTP ${response.status}`);
  return response.json();
}
async function fetchBytes(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(45000) });
  if (!response.ok) throw new Error(`Barcelona-Datenquelle: HTTP ${response.status}`);
  if (Number(response.headers.get('content-length')) > 8 * 1024 * 1024) throw new Error('Barcelona: CSV-Download ist zu groß');
  return response.bytes();
}
async function fetchHtml(url) {
  const response = await fetch(url, { headers: { 'User-Agent': 'Politik/1.0 (public polling visualisation; github.com/josecruset/politik)' }, signal: AbortSignal.timeout(45000) });
  if (!response.ok) throw new Error(`Datenquelle: HTTP ${response.status}`);
  return response.text();
}
async function refresh(region = areas[0]) {
  const entry = caches.get(region.id);
  if (entry.pending) return entry.pending;
  entry.lastAttempt = Date.now();
  entry.pending = (async () => {
    let data;
    if (region.country === 'us') data = buildUSAData(await fetchHtml(USA_POLLS_URL));
    else if (region.id === 'barcelona') data = await fetchBarcelonaData(entry.data, fetchJson, fetchBytes);
    else if (region.id === 'katalonien') data = await fetchCataloniaData(fetchHtml);
    else if (region.country === 'es') data = await fetchSpainData(entry.data, fetchJson, Date.now(), fetchHtml);
    else if (region.id === 'bundestag') {
      const entries = await Promise.all(Object.entries(SHEETS).map(async ([name, gid]) => [name, await fetchSheet(gid)]));
      data = buildData(Object.fromEntries(entries));
    } else data = buildStateData(await fetchSheet(region.gid), region);
    await mkdir(cacheDir, { recursive: true });
    const file = `${cacheDir}/${cacheName(region.country, region.id)}`;
    await writeFile(`${file}.tmp`, JSON.stringify(data));
    await rename(`${file}.tmp`, `${file}.json`);
    entry.data = data; entry.lastError = null;
  })().catch(error => { entry.lastError = error.message; console.error(`Datenaktualisierung ${region.label}:`, error.message); }).finally(() => { entry.pending = null; });
  return entry.pending;
}

let markets = null, marketPending = null, marketAttempt = 0;
try {
  const stored = JSON.parse(await readFile(`${cacheDir}/markets-us.json`, 'utf8'));
  if (stored.version === 1 && Array.isArray(stored.events)) markets = stored;
} catch {}
async function refreshMarkets() {
  if (marketPending) return marketPending;
  marketAttempt = Date.now();
  marketPending = (async () => {
    markets = await fetchPolymarket(markets, fetchJson);
    await mkdir(cacheDir, { recursive: true });
    await writeFile(`${cacheDir}/markets-us.tmp`, JSON.stringify(markets));
    await rename(`${cacheDir}/markets-us.tmp`, `${cacheDir}/markets-us.json`);
  })().catch(error => console.error('Polymarket-Cache:', error.message)).finally(() => { marketPending = null; });
  return marketPending;
}

const electionNews = createElectionNews();
const electionResults = await createElectionResults(cacheDir);
const electionXFeed = await createElectionXFeed(cacheDir);
const turnout = await createTurnoutUpdates(cacheDir);
const electionProvider = createElectionProvider(await electionProviderKey(cacheDir));
let providerTurnout = [], providerNationalResult = null;
async function refreshTurnout() {
  const [, data] = await Promise.all([turnout.refresh(), electionProvider.national()]);
  if (data) {
    providerTurnout = data.turnout;
    providerNationalResult = data.result;
  }
}
const files = { ...pollingBannerFiles, ...socialPreviewFiles, '/language.js': ['language.js', 'text/javascript'], '/messages-es.js': ['messages-es.js', 'text/javascript'], '/wahlabend-social-20261129.png': ['wahlabend-social-20261129.png', 'image/png'], '/markets-ui.js': ['markets-ui.js', 'text/javascript'], '/event-data.js': ['event-data.js', 'text/javascript'], '/context-ui.js': ['context-ui.js', 'text/javascript'], '/seat-model.js': ['seat-model.js', 'text/javascript'], '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/theme.js': ['theme.js', 'text/javascript'], '/chart-scale.js': ['chart-scale.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'], '/favicon.svg': ['favicon.svg', 'image/svg+xml'], '/wahlabend': ['wahlabend.html', 'text/html'], '/wahlabend/': ['wahlabend.html', 'text/html'], '/wahlabend.js': ['wahlabend.js', 'text/javascript'], '/wahlabend-provinzen.js': ['wahlabend-provinzen.js', 'text/javascript'], '/wahlabend-provinzen.json': ['wahlabend-provinzen.json', 'application/json'], '/wahlabend-overview.js': ['wahlabend-overview.js', 'text/javascript'], '/wahlabend-extras.js': ['wahlabend-extras.js', 'text/javascript'], '/wahlabend-streams.js': ['wahlabend-streams.js', 'text/javascript'], '/wahlabend.css': ['wahlabend.css', 'text/css'] };
for (const name of ['election-basis.js', 'election-shares.js']) files['/' + name] = [name, 'text/javascript'];
for (const name of ['kompass', 'kompass-model', 'kompass-data']) {
  files['/' + name + '.js'] = [name + '.js', 'text/javascript'];
}
files['/kompass.css'] = ['kompass.css', 'text/css'];
files['/programs.css'] = ['programs.css', 'text/css'];
const discoveryPaths = new Set(['/robots.txt', '/sitemap.xml', '/llms.txt']);
const sitemapPaths = Object.keys(files).filter(path => files[path][1] === 'text/html' && (path === '/' || !path.endsWith('/')));
const llmsFiles = Object.fromEntries(await Promise.all(
  Object.keys(languageOrigins).map(async language => [
    language, await readFile(new URL(`./content/llms-${language}.txt`, import.meta.url), 'utf8'),
  ]),
));
function discoveryDocument(path, language) {
  const origin = languageOrigins[language];
  if (path === '/robots.txt') return {
    type: 'text/plain',
    body: `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`,
  };
  if (path === '/sitemap.xml') return {
    type: 'application/xml',
    body: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapPaths.concat(programPaths[language], language === 'de' ? programPaths.en : []).map(page => `  <url><loc>${origin}${page}</loc></url>`).join('\n')}\n</urlset>\n`,
  };
  return { type: 'text/plain', body: llmsFiles[language] };
}
const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  const path = url.pathname;
  const { language, onLanguageHost, redirect } = siteLanguage(url, request.headers.host);
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  const defaultPolicy = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'";
  const framePolicy = path === '/wahlabend' || path === '/wahlabend/' ? '; frame-src https://generales29n.com https://www.youtube-nocookie.com' : '';
  response.setHeader('Content-Security-Policy', defaultPolicy + framePolicy);
  const programLanguage = Object.keys(programPaths).find(code => programPaths[code].includes(path));
  const htmlPage = programLanguage || files[path]?.[1] === 'text/html';
  const discovery = discoveryPaths.has(path);
  if (!onLanguageHost || (!htmlPage && !discovery)) response.setHeader('X-Robots-Tag', 'noindex, nofollow');
  try {
    if (path === '/api/wahlabend/x') return await electionXFeed(request, response);
    if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405, { Allow: 'GET, HEAD' }); return response.end(); }
    if (redirect && (htmlPage || discovery)) {
      response.writeHead(301, { Location: redirect.href });
      return response.end();
    }
    if (programLanguage) {
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      response.setHeader('Content-Language', programLanguage);
      response.setHeader('Cache-Control', 'no-cache');
      return response.end(request.method === 'HEAD' ? undefined : renderPrograms(url));
    }
    if (discovery) {
      const { type, body } = discoveryDocument(path, language);
      response.setHeader('Content-Type', `${type}; charset=utf-8`);
      response.setHeader('Cache-Control', 'no-cache');
      if (path === '/llms.txt') response.setHeader('Content-Language', language);
      return response.end(request.method === 'HEAD' ? undefined : body);
    }
    if (path === '/healthz') {
      response.setHeader('Content-Type', 'application/json');
      response.setHeader('Cache-Control', 'no-store');
      const feeds = Object.fromEntries(areas.map(region => [region.id, feedStatus(region, caches.get(region.id))]));
      const degraded = Object.values(feeds).some(feed => ['failed', 'overdue', 'unavailable'].includes(feed.refreshStatus) || feed.coverageDelayed);
      return response.end(JSON.stringify({ status: degraded ? 'degraded' : 'ok', version: process.env.APP_VERSION || 'local', dataReady: Boolean(caches.get('bundestag').data), fetchedAt: feeds.bundestag.fetchedAt, feeds }));
    }
    if (path === '/api/wahlabend/news') {
      response.setHeader('Content-Type', 'application/json; charset=utf-8');
      response.setHeader('Cache-Control', 'no-store');
      return response.end(request.method === 'HEAD' ? undefined : JSON.stringify(await electionNews()));
    }
    if (path === '/wahlabend-kasten') {
      response.setHeader('Cache-Control', 'no-store');
      if (Date.now() < HOME_ELECTION_SWITCH) { response.writeHead(204); return response.end(); }
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      response.setHeader('Content-Language', language);
      return response.end(request.method === 'HEAD' ? undefined : localizeMarkup(homeElectionCard(electionResults.read().result, providerNationalResult, language), language, onLanguageHost));
    }
    if (path === '/api/wahlabend/overview') {
      response.setHeader('Content-Type', 'application/json; charset=utf-8');
      response.setHeader('Cache-Control', 'no-store');
      if (request.method === 'HEAD') return response.end();
      const { result, history } = electionResults.read();
      const pollData = caches.get('congreso').data;
      return response.end(JSON.stringify({ result, history, polls: electionPollComparison(pollData, result?.voteShares),
        turnout: turnout.read('', providerTurnout), analysis: explainSeats(result) }));
    }
    if (path === '/api/wahlabend/municipality') {
      response.setHeader('Content-Type', 'application/json; charset=utf-8');
      response.setHeader('Cache-Control', 'no-store');
      const code = url.searchParams.get('code');
      if (!municipalityCodes.includes(code)) { response.writeHead(400); return response.end(JSON.stringify({ error: 'Unbekannte Gemeinde' })); }
      if (request.method === 'HEAD') return response.end();
      const data = await electionProvider.municipality(code);
      return response.end(JSON.stringify({ code, turnout: turnout.read(code, data?.turnout), result: data?.result ?? null }));
    }
    if (path === '/api/markets') {
      response.setHeader('Content-Type', 'application/json; charset=utf-8');
      response.setHeader('Cache-Control', 'no-store');
      if ((url.searchParams.get('country') || 'us') !== 'us') { response.writeHead(400); return response.end(JSON.stringify({ error: 'Prognosemärkte sind für die USA angebunden' })); }
      if (!marketsResolved(markets) && Date.now() - marketAttempt >= MARKET_TTL) {
        const pending = refreshMarkets();
        if (!markets) await pending;
      }
      if (!markets && marketPending) await marketPending;
      if (!markets) { response.writeHead(503); return response.end(JSON.stringify({ error: 'Polymarket derzeit nicht erreichbar' })); }
      return response.end(JSON.stringify(marketStatus(markets)));
    }
    if (path === '/api/data') {
      response.setHeader('Content-Type', 'application/json; charset=utf-8');
      response.setHeader('Cache-Control', 'no-store');
      const area = findArea(url.searchParams.get('country') || 'de', url.searchParams.get('region'));
      if (!area) { response.writeHead(400); return response.end(JSON.stringify({ error: language === 'es' ? 'País o ámbito electoral desconocido' : 'Unbekanntes Land oder Wahlgebiet' })); }
      const { country } = area;
      const region = areas.find(r => r.country === country.id && r.id === area.region.id);
      const entry = caches.get(region.id);
      const months = url.searchParams.get('months'), from = url.searchParams.get('from');
      if (months !== null && !['3', '12', '60'].includes(months) || from !== null && (months === null || isoDate(from) === null)) { response.writeHead(400); return response.end(JSON.stringify({ error: language === 'es' ? 'Periodo no válido' : 'Ungültiger Zeitraum' })); }
      if (!entry.data || (entry.data.statePolicy && !entry.data.stateObservations) || !entry.data.latestPoll || !Array.isArray(entry.data.pollsters) || Date.now() - new Date(entry.data.fetchedAt).getTime() > ttl) {
        if (Date.now() - entry.lastAttempt > 60000 || entry.pending) {
          const pending = refresh(region);
          // Full-history clients retain the original refresh contract used by deployment checks.
          if (!entry.data || months === null) await pending;
        }
      }
      if (!entry.data) {
        response.writeHead(503);
        const error = language === 'es' ? 'Aún no se han podido cargar los datos de las encuestas. Vuelve a intentarlo.'
          : `Die Umfragedaten für ${region.label} konnten noch nicht geladen werden. Bitte erneut versuchen.`;
        return response.end(JSON.stringify({ error }));
      }
      const feed = feedStatus(region, entry);
      const { barcelonaPolls, campaignPolls, ...publicData } = entry.data;
      publicData.elections = (publicData.elections ?? []).map(election => {
        const electorate = election.electorate ?? officialElectorate(region.id, election.date);
        return electorate ? { ...election, electorate } : election;
      });
      if (region.id === 'congreso') {
        publicData.currentElection = { date: SPAIN_2026_ELECTION_DATE, sourceUrl: SPAIN_2026_RESULTS_URL };
        if (Date.now() >= SPAIN_2026_RESULTS_START) {
          let result;
          try {
            result = parseSpain2026Result(JSON.parse(await readFile(`${cacheDir}/congreso-2026-results.json`, 'utf8')));
          } catch (error) { if (error.code !== 'ENOENT') console.error(error.message); }
          const live = electionResults.read().result;
          if (live?.electorate && !result) {
            result = {
              date: SPAIN_2026_ELECTION_DATE,
              label: `Parlamentswahl (Congreso) · ${live.status === 'final' ? 'Endergebnis' : 'Vorläufiges Ergebnis'}`,
              values: live.voteShares, electorate: live.electorate, sourceUrl: live.sourceUrl, resultStatus: live.status,
            };
          }
          if (result) {
            publicData.elections = [...publicData.elections.filter(e => e.date !== result.date), result];
            publicData.currentElection = { ...publicData.currentElection, status: result.resultStatus };
          }
        }
      }
      publicData.electionBasisAvailable = publicData.elections.some(election => election.electorate);
      const payload = months === null ? { ...publicData, ...(barcelonaPolls ? { barcelonaPolls } : {}) } : pollWindow(publicData, Number(months), from);
      return response.end(JSON.stringify({ ...payload, feed, country: { id: country.id, label: country.label, context: country.context !== false }, countries: COUNTRIES.map(({ id, label }) => ({ id, label })), region: { id: region.id, label: region.label }, regions: country.regions.map(({ id, label }) => ({ id, label })), stale: Boolean(entry.lastError) || Date.now() - new Date(entry.data.fetchedAt).getTime() > ttl }));
    }
    if (path === '/api/context') {
      const area = findArea(url.searchParams.get('country') || 'de', url.searchParams.get('region'));
      response.setHeader('Content-Type', 'application/json; charset=utf-8'); response.setHeader('Cache-Control', 'no-cache');
      if (!area) { response.writeHead(400); return response.end(JSON.stringify({ error: 'Unbekanntes Wahlgebiet' })); }
      return response.end(JSON.stringify(contextFor(area.country.id, area.region.id, language)));
    }
    if (!files[path]) { response.writeHead(404); return response.end('Nicht gefunden'); }
    const [file, type] = files[path];
    const body = await readFile(`${publicDir}${file}`);
    response.setHeader('Content-Type', type === 'image/png' ? type : `${type}; charset=utf-8`);
    response.setHeader('Cache-Control', path === '/' ? 'no-store' : 'no-cache');
    const content = path === '/'
      ? localizePage(renderHomeElection(body.toString('utf8'), electionResults.read().result, providerNationalResult, Date.now(), language), language, url, onLanguageHost)
      : type === 'text/html' ? localizePage(body.toString('utf8'), language, url, onLanguageHost) : body;
    if (type === 'text/html') response.setHeader('Content-Language', language);
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch (error) { console.error(error.message); response.writeHead(500); response.end('Interner Fehler'); }
});
server.requestTimeout = 60000;
server.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('Politik läuft auf Port', server.address().port));
void refresh();
void electionResults.refresh();
void refreshTurnout();
setInterval(electionResults.refresh, 15_000).unref();
setInterval(refreshTurnout, 30_000).unref();
setInterval(() => {
  for (const region of areas) if (region.id === 'bundestag' || caches.get(region.id).data) void refresh(region);
}, ttl).unref();
setInterval(() => { if (markets && !marketsResolved(markets)) void refreshMarkets(); }, MARKET_TTL).unref();
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));

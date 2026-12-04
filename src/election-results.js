import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { DAY, rollingAverage } from './data.js';
import { CAMPAIGN_URL, campaignKeys, campaignParties, campaignSnapshot, selectCampaignPolls } from './spain-campaign.js';
import { closestSeat } from './election-extras.js';
import { electionElectorate } from './election-electorate.js';
import { SPAIN_2026_ELECTION_DATE, SPAIN_2026_RESULTS_START, spainResultPartyId } from './spain.js';

const publicFeed = 'https://datos.29nresponde.es/resultados-29n.json';
const permittedSourceHosts = new Set(['resultados.29neleccionesgenerales.es', 'resultados.29neleccionesgenerales.com', 'infoelectoral.interior.gob.es', 'www.interior.gob.es', 'www.boe.es', 'generales29n.com']);
// Congreso candidacies: BOE-A-2026-23103. Match ballot names rather than
// provider family IDs (e.g. "sumar" is an editorial family, not FA).
const resultAliases = {
  'PSC': 'PSOE', 'PSC-PSOE': 'PSOE', 'PSE-EE(PSOE)': 'PSOE',
  'PSIB-PSOE': 'PSOE', 'PSDEG-PSOE': 'PSOE', 'PSN-PSOE': 'PSOE',
  'JXCAT': 'Junts',
  'FRENTEAMPLIO-FRONTEZABALA': 'FA', 'FRENTEAMPLIO-FRONTEAMPLA': 'FA',
  'COMUNS-FRONTAMPLI': 'FA', 'ARAMES-EU-MS': 'FA', 'CHA-IU-MS-FRENTEAMPLIO': 'FA',
  'COMPROMIS-EUPV-PODEM-ERPV': 'FV', 'CCa-1ºCAN': 'CCa', '1ºCAN-CCa': 'CCa',
};
function resultParty(label) {
  const normalized = label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[. '’]/g, '').toUpperCase();
  const alias = Object.entries(resultAliases).find(([key]) => key.toUpperCase() === normalized)?.[1];
  return spainResultPartyId(alias || label);
}
const maxSamples = 720;
const maxBytes = 2 * 1024 * 1024;
const count = value => Number.isSafeInteger(value) && value >= 0;
const percent = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
const tidy = value => Number(value.toFixed(2));

export function parseNationalResults(data, now = Date.now()) {
  if (now < SPAIN_2026_RESULTS_START || data?.disponible !== true || data.simulacro || data.embargo || !['provisional', 'oficial'].includes(data.tipo)) return null;
  const time = Date.parse(data.actualizado);
  const source = URL.parse(data.fuente?.url || '');
  if (time < SPAIN_2026_RESULTS_START || time > now || !Number.isFinite(time) || source?.protocol !== 'https:' || !permittedSourceHosts.has(source.hostname) || source.username || source.password || source.port) return null;
  if (!Array.isArray(data.circunscripciones) || !data.circunscripciones.length || data.circunscripciones.length > 52) return null;

  const districts = new Set(), parties = new Map(), votesByPollParty = new Map(), margins = [];
  let validVotes = 0, reportedSeats = 0, seatsAvailable = true;
  let eligible = 0, voted = 0, electorateAvailable = true, partial = false;
  for (const district of data.circunscripciones) {
    const name = district?.nombre?.trim?.();
    if (!name || districts.has(name) || !count(district.blancos) || !Array.isArray(district.candidaturas)) return null;
    districts.add(name);
    validVotes += district.blancos;
    const candidacies = new Set();
    let districtVotes = 0, districtSeats = 0, completeSeats = true;
    for (const candidate of district.candidaturas) {
      const label = candidate?.siglas?.trim?.();
      if (!label || label.length > 120 || !count(candidate.votos)) return null;
      const key = typeof candidate.id === 'string' && candidate.id ? candidate.id : `sigla:${label.toUpperCase()}`;
      if (candidacies.has(key)) return null;
      candidacies.add(key);
      const party = parties.get(key) || { id: key, label, votes: 0, seats: 0 };
      party.votes += candidate.votos;
      districtVotes += candidate.votos;
      if (count(candidate.escanos)) { party.seats += candidate.escanos; districtSeats += candidate.escanos; }
      else completeSeats = false;
      parties.set(key, party);
      const pollId = resultParty(label);
      if (pollId) votesByPollParty.set(pollId, (votesByPollParty.get(pollId) || 0) + candidate.votos);
    }
    if (districtVotes && (!completeSeats || !count(district.escanos) || districtSeats > district.escanos || districtSeats === 0)) seatsAvailable = false;
    if (districtVotes && completeSeats && districtSeats === district.escanos) {
      const margin = closestSeat(district);
      if (margin) margins.push(margin);
    }
    const countedCensus = district.censoEscrutado ?? (district.escrutado === 100 ? district.censo : null);
    if (count(countedCensus) && count(district.censo) && countedCensus <= district.censo &&
        count(district.votantes) && count(district.nulos) && district.votantes <= countedCensus &&
        district.votantes === districtVotes + district.blancos + district.nulos) {
      eligible += countedCensus;
      voted += district.votantes;
      partial ||= countedCensus < district.censo;
    } else electorateAvailable = false;
    validVotes += districtVotes;
    reportedSeats += districtSeats;
  }
  if (!validVotes || !Number.isSafeInteger(validVotes) || ![...parties.values()].some(party => party.votes > 0) || reportedSeats > 350) return null;
  const voteShares = Object.fromEntries([...votesByPollParty].map(([id, votes]) => [id, tidy(votes / validVotes * 100)]));
  const publishedSeats = seatsAvailable && reportedSeats > 0;
  const electorate = electorateAvailable && districts.size === 52 ? electionElectorate(eligible, voted, validVotes) : null;
  const partyResults = [...parties.values()].filter(party => party.votes > 0).sort((a, b) => b.votes - a.votes)
    .map(party => ({ label: party.label, pct: party.votes / validVotes * 100, seats: publishedSeats ? party.seats : null }));
  return {
    time: new Date(time).toISOString(), status: data.tipo === 'oficial' && source.hostname !== 'generales29n.com' ? 'final' : 'provisional', counted: percent(data.escrutado),
    sourceUrl: source.href, voteShares,
    sourceKind: source.hostname === 'generales29n.com' ? 'intermediary' : 'official',
    sourceNote: source.hostname === 'generales29n.com' ? 'Vorläufiger Anbieterstand: Innenministerium laut Elecciones 29N; Originalportal beim Quellenabgleich nicht abrufbar (HTTP 403).' : null,
    leaders: partyResults.slice(0, 5).map(party => ({ ...party, pct: tidy(party.pct) })),
    partyResults, ...(electorate ? { electorate: { ...electorate, partial } } : {}),
    closeSeats: margins.sort((a, b) => a.extraVotes - b.extraVotes || a.district.localeCompare(b.district)).slice(0, 5),
    seats: publishedSeats ? [...parties.values()].filter(party => party.seats).map(({ id, label, seats }) => ({ id, label, seats })).sort((a, b) => b.seats - a.seats || a.id.localeCompare(b.id)) : [],
    unseated: publishedSeats && reportedSeats === 350 ? [...parties.values()].filter(party => !party.seats && party.votes).map(({ id, label }) => ({ id, label })) : [],
  };
}

const archiveParties = campaignKeys.map(key => ({
  key, id: spainResultPartyId(key), label: campaignParties.find(party => party.key === key)?.short || key,
})).filter(party => party.id);
const campaign = selectCampaignPolls(campaignSnapshot);
const campaignValues = poll => Object.fromEntries(archiveParties.map(({ id, key }) => [id, poll.values[key]]));
const campaignObservations = [...campaign].reverse().map(poll => ({ date: Date.parse(poll.end), values: campaignValues(poll) }));
const campaignAverage = rollingAverage(campaignObservations, archiveParties.map(party => party.id)).at(-1);
const campaignLatest = { date: campaign[0].end, pollster: campaign[0].pollster, sourceUrl: CAMPAIGN_URL, values: campaignValues(campaign[0]) };

export function electionPollComparison(data, voteShares = {}) {
  const candidate = data?.latestPoll;
  const latest = candidate?.date >= campaignLatest.date && candidate.date < SPAIN_2026_ELECTION_DATE ? candidate : campaignLatest;
  const candidateAverage = data?.points?.findLast(point => point.date < SPAIN_2026_ELECTION_DATE && Object.values(point.values).some(Boolean));
  const average = candidateAverage?.date >= campaignAverage.date ? candidateAverage : campaignAverage;
  const parties = new Map([...archiveParties, ...(data?.parties || [])].map(party => [party.id, party.label]));
  const rows = [...parties].map(([id, party]) => {
    const poll = percent(latest.values[id]), mean = percent(average.values[id]?.value) === null ? null : tidy(average.values[id].value), result = percent(voteShares[id]);
    return { party, poll, average: mean, result, difference: mean !== null && result !== null ? tidy(result - mean) : null };
  }).filter(row => row.poll !== null || row.average !== null || row.result !== null)
    .sort((a, b) => (b.result ?? b.average ?? b.poll) - (a.result ?? a.average ?? a.poll));
  return { date: latest.date, pollster: latest.pollster, pollSource: latest.sourceUrl || data?.sourceUrl, averageDate: average.date, rows };
}

function seatPoint(result) {
  const { time, counted, seats } = result;
  return { time, counted, seats };
}

export function recordElectionResult(previous, snapshot) {
  if (!snapshot || previous?.current?.time > snapshot.time || previous?.current?.status === 'final' && snapshot.status !== 'final') return previous;
  if (JSON.stringify(previous?.current) === JSON.stringify(snapshot)) return previous;
  const history = (previous?.history || []).filter(point => point.time !== snapshot.time);
  if (snapshot.seats.length) history.push(seatPoint(snapshot));
  return { version: 1, current: snapshot, history: history.slice(-maxSamples) };
}

export async function createElectionResults(cacheDir, fetchSource = fetch, now = Date.now) {
  const cacheFile = `${cacheDir}/wahlabend-national-2026.json`;
  let state = { version: 1, current: null, history: [] };
  try {
    const stored = JSON.parse(await readFile(cacheFile, 'utf8'));
    if (stored.version === 1 && stored.current?.time && Array.isArray(stored.history)) state = stored;
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Wahlabend Ergebniscache:', error.message);
  }
  let pending, lastAttempt = 0, lastError;
  function refresh() {
    const time = now();
    const interval = time < SPAIN_2026_RESULTS_START + DAY ? 30_000 : 15 * 60_000;
    if (pending || time < SPAIN_2026_RESULTS_START || state.current?.status === 'final' && state.current.electorate || time - lastAttempt < interval) return pending;
    lastAttempt = time;
    pending = (async () => {
      const response = await fetchSource(publicFeed, { signal: AbortSignal.timeout(8_000), redirect: 'error', headers: { Accept: 'application/json' } });
      if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
      let size = 0;
      const chunks = [];
      for await (const chunk of response.body) {
        size += chunk.byteLength;
        if (size > maxBytes) throw new Error('Ergebnisdatei zu groß');
        chunks.push(chunk);
      }
      const snapshot = parseNationalResults(JSON.parse(Buffer.concat(chunks).toString('utf8')), now());
      if (!snapshot) throw new Error('Ergebnisstand nicht validierbar');
      const updated = recordElectionResult(state, snapshot);
      if (updated !== state) {
        await mkdir(cacheDir, { recursive: true });
        await writeFile(`${cacheFile}.tmp`, JSON.stringify(updated));
        await rename(`${cacheFile}.tmp`, cacheFile);
        state = updated;
      }
      lastError = undefined;
    })().catch(error => {
      if (error.message !== lastError) console.error('Wahlabend Ergebnisfeed:', error.message);
      lastError = error.message;
    }).finally(() => { pending = undefined; });
    return pending;
  }
  return {
    refresh,
    read() {
      const at = now();
      if (at < SPAIN_2026_RESULTS_START || Date.parse(state.current?.time) > at) return { result: null, history: [] };
      return { result: state.current, history: state.history };
    },
  };
}

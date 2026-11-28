import { rollingAverage, listPollsters } from './data.js';
import { isoDate } from './spain.js';
import { clean, descendants, tableGrid, wikiTable } from './wiki-table.js';

export const CATALONIA_POLICY = 1;
export const CATALONIA_SOURCES = [
  { title: 'Next_Catalan_regional_election', label: 'Aktuelle Katalonien-Umfragen' },
  { title: '2024_Catalan_regional_election', label: 'Katalonien-Umfragen 2021–2024' },
].map(s => ({ ...s, url: `https://en.wikipedia.org/wiki/${s.title}` }));
const iso = time => new Date(time).toISOString().slice(0, 10);
const definitions = [
  ['psc', 'PSC', ["Socialists'_Party_of_Catalonia"]],
  ['junts', 'Junts', ['Together_for_Catalonia_(2020)']],
  ['erc', 'ERC', ['Republican_Left_of_Catalonia']],
  ['pp', 'PP', ["People's_Party_of_Catalonia"]],
  ['vox', 'Vox', ['Vox_(political_party)']],
  ['comuns', 'Comuns / ECP', ['En_Comú_Podem', 'Comuns_Sumar']],
  ['cup', 'CUP', ['Popular_Unity_Candidacy']],
  ['alianca', 'Aliança Catalana', ['Catalan_Alliance']],
  ['podem', 'Podem', ['Podemos_(Spanish_political_party)']],
  ['cs', 'Ciudadanos', ['Citizens_(Spanish_political_party)']],
  ['pdecat', 'PDeCAT', ['Catalan_European_Democratic_Party']],
  ['valents', 'Valents', ['Valents']],
  ['alhora', 'Alhora', ['Alhora']],
  ['salf', 'SALF', ['Se_Acabó_La_Fiesta']],
];
const partyByTitle = new Map(definitions.flatMap(([id, , titles]) => titles.map(title => [title, `cat-${id}`])));
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function fieldworkDate(value) {
  // Use the final date of single-month, cross-month and cross-year ranges.
  const match = value.trim().match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{4})$/);
  return match ? isoDate(`${match[3]}-${String(months.indexOf(match[2]) + 1).padStart(2, '0')}-${match[1].padStart(2, '0')}`) : null;
}
export function catalanPercent(cellText) {
  const value = cellText.trim();
  const interval = percentInterval(value);
  if (interval) return (interval.low + interval.high) / 2;
  if (!/^\d{1,3}(?:[.,]\d+)?\s*%?$/.test(value)) return null;
  const number = Number(value.replace('%', '').replace(',', '.'));
  return number <= 100 ? number : null;
}
function percentInterval(value) {
  const match = value.match(/^(\d{1,3}(?:[.,]\d+)?)\s*%?\s*[–—-]\s*(\d{1,3}(?:[.,]\d+)?)\s*%?$/);
  if (!match) return null;
  const low = Number(match[1].replace(',', '.')), high = Number(match[2].replace(',', '.'));
  return low <= high && high <= 100 ? { low, high } : null;
}
export function parseCataloniaTable(html, today = Date.now()) {
  const grid = tableGrid(wikiTable(html, 'Voting_intention_estimates')), header = grid[0];
  if (clean(header[0]) !== 'Polling firm/Commissioner' || clean(header[1]) !== 'Fieldwork date') throw new Error('Katalonien: unbekannte Spaltenstruktur');
  const columns = [], parties = [];
  for (let column = 4; column < header.length - 1; column++) {
    const titles = descendants(header[column], 'a').map(a => {
      try { return decodeURIComponent(new URL(a.attrs.href, CATALONIA_SOURCES[0].url).pathname).replace(/^\/wiki\//, ''); } catch { return ''; }
    });
    const ids = [...new Set(titles.map(t => partyByTitle.get(t)).filter(Boolean))];
    if (ids.length !== 1) throw new Error(`Katalonien: unbekannte Parteispalte ${titles.join(', ') || clean(header[column])}`);
    const color = grid[1][column]?.attrs.style?.match(/background(?:-color)?\s*:\s*(#[\da-f]{6})/i)?.[1];
    if (!color) throw new Error('Katalonien: Parteifarbe fehlt');
    columns.push({ column, id: ids[0] }); parties.push({ id: ids[0], color });
  }
  if (new Set(parties.map(p => p.id)).size !== parties.length || !parties.some(p => p.id === 'cat-psc')) throw new Error('Katalonien: doppelte oder fehlende Parteispalten');
  const polls = [], elections = [];
  for (const row of grid.slice(2)) {
    if (!row[0] || !row[1] || row[0] === row[1]) continue;
    const pollster = clean(row[0]), fieldwork = clean(row[1]), date = fieldworkDate(fieldwork);
    if (date === null || date > today || !pollster) continue;
    if (row.length !== header.length) throw new Error('Katalonien: verschobene Umfragespalten');
    const ranges = {};
    const values = Object.fromEntries(columns.map(({ column, id }) => {
      if (Number(row[column]?.attrs.colspan || 1) !== 1) throw new Error('Katalonien: gemeinsamer Wert mehrerer Parteien');
      const cellText = clean(row[column]), interval = percentInterval(cellText);
      if (interval) ranges[id] = interval;
      return [id, catalanPercent(cellText)];
    }));
    if (!Object.values(values).some(v => v !== null)) continue;
    if (/\belection\b/i.test(pollster)) {
      if (/^\d{4} regional election$/.test(pollster)) elections.push({ date: iso(date), label: 'Parlamentswahl Katalonien', values });
      continue;
    }
    if (/projection|forecast/i.test(pollster)) continue;
    polls.push({ date, pollster, fieldwork, values, ranges, alternative: /Logoslab/i.test(pollster) });
  }
  if (!polls.length || !elections.length) throw new Error('Katalonien: keine verwertbaren Umfragen oder Wahlresultate');
  return { parties, polls, elections };
}
export function buildCataloniaData(documents, today = Date.now()) {
  const parsed = documents.map(html => parseCataloniaTable(html, today));
  const colors = new Map(parsed.flatMap(p => p.parties).reverse().map(p => [p.id, p.color]));
  const parties = definitions.filter(([id]) => colors.has(`cat-${id}`)).map(([id, label]) => ({ id: `cat-${id}`, label, color: colors.get(`cat-${id}`) }));
  const ids = parties.map(p => p.id), normalize = values => Object.fromEntries(ids.map(id => [id, values[id] ?? null]));
  const polls = [], seen = new Set(), electionMap = new Map();
  for (const source of parsed) {
    for (const p of source.polls) {
      if (p.alternative) continue;
      const key = JSON.stringify([p.pollster.toLowerCase(), p.date, normalize(p.values)]);
      if (!seen.has(key)) { seen.add(key); polls.push(p); }
    }
    for (const e of source.elections) {
      const previous = electionMap.get(e.date);
      if (previous) {
        for (const [id, value] of Object.entries(e.values)) {
          if (value !== null && previous.values[id] !== null && previous.values[id] !== undefined && previous.values[id] !== value) throw new Error('Katalonien: widersprüchliche Wahlresultate');
          if (value !== null) previous.values[id] = value;
        }
      } else electionMap.set(e.date, { ...e, values: { ...e.values } });
    }
  }
  polls.sort((a, b) => a.date - b.date);
  const latest = polls.find(p => p.date === polls.at(-1)?.date);
  if (!latest) throw new Error('Katalonien: Umfragen fehlen');
  return {
    cataloniaPolicy: CATALONIA_POLICY, fetchedAt: new Date().toISOString(), sourceUrl: CATALONIA_SOURCES[0].url,
    dateBasis: 'fieldwork-end', observationDates: [...new Set(polls.map(p => iso(p.date)))],
    dataNote: 'Katalonien: Datierung am Ende des Befragungszeitraums, ersatzweise am Veröffentlichungstag gemäß Quelle. Comuns / ECP umfasst die jeweiligen Bündnisse der Quelle; Podem wird separat geführt, wenn eigenständig erhoben. Prozentintervalle gehen mit ihrem arithmetischen Mittelpunkt in den Durchschnitt ein; die neuesten Karten zeigen gegebenenfalls das gemeldete Intervall. Bei CIS zählt nur die Originalschätzung, keine Logoslab-Neuberechnung. Befragungen, die am Wahltag enden, einschließlich Wahlabendbefragungen, werden einbezogen. Kleine Punkte markieren Umfragetage mit ihrem 7-Tage-Durchschnitt. Die Linien verbinden vorhandene Werte über Umfragepausen hinweg; im Tooltip erscheint bei leeren 7-Tage-Fenstern kein Wert.',
    parties, points: rollingAverage(polls, ids), pollCount: polls.length, latestPollDate: iso(latest.date),
    latestPoll: { date: iso(latest.date), pollster: latest.pollster, values: normalize(latest.values), ranges: latest.ranges, fieldwork: latest.fieldwork },
    elections: [...electionMap.values()].map(e => ({ ...e, values: normalize(e.values) })).sort((a, b) => a.date.localeCompare(b.date)),
    pollsters: listPollsters(polls), approval: [],
    sources: [
      ...CATALONIA_SOURCES.map(s => ({ label: `Wikipedia-Autorinnen und -Autoren · ${s.label}`, url: s.url })),
      { label: 'CC BY-SA 4.0 · eigener 7-Tage-Durchschnitt', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
    ],
  };
}
export async function fetchCataloniaData(fetchHtml, today = Date.now()) {
  return buildCataloniaData(await Promise.all(CATALONIA_SOURCES.map(s => fetchHtml(s.url))), today);
}

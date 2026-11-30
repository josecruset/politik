import { readFile } from 'node:fs/promises';
import { parseDate } from './data.js';
import { clean, descendants, tableGrid, wikiTable } from './wiki-table.js';

const heading = '2026_(Oct–Nov)';
export const CAMPAIGN_URL = `https://en.wikipedia.org/wiki/Opinion_polling_for_the_2026_Spanish_general_election#${heading}`;
const startDate = Date.UTC(2026, 9, 10);
const endDate = Date.UTC(2026, 10, 23);
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const columns = [
  ['PP', "People's_Party_(Spain)"], ['PSOE', "Spanish_Socialist_Workers'_Party"], ['Vox', 'Vox_(political_party)'],
  ['FA', 'Broad_Front_(Spain)', 'Frente Amplio', '#F07901'], ['FV', 'Valencian_Front', 'Front Valencià', '#E84D00'],
  ['ERC', 'Republican_Left_of_Catalonia', 'ERC', '#FFB232'], ['Junts', 'Together_for_Catalonia_(2020)', 'Junts', '#00C7AE'],
  ['EH Bildu', 'EH_Bildu', 'EH Bildu', '#00AC8E'], ['PNV', 'Basque_Nationalist_Party', 'PNV', '#4AAE4A'],
  ['BNG', 'Galician_Nationalist_Bloc', 'BNG', '#ADCFEF'], ['CCa', 'Canarian_Coalition', 'Coalición Canaria', '#D6A700'],
  ['AA', 'Adelante_Andalucía_(2021)', 'Adelante Andalucía', '#24C87E'], ['Podemos', 'Podemos_(Spanish_political_party)'],
  ['SALF', 'Se_Acabó_La_Fiesta', 'SALF', '#785A46'],
];
const partyByTitle = new Map(columns.map(([key, title]) => [title, key]));
export const campaignKeys = [...partyByTitle.values()];
export const campaignParties = columns.filter(([, , label]) => label).map(([key, , short, color]) => ({ key, short, color }));
const partyIds = new Set(campaignParties.map(p => p.key));
const trackingSurveys = /^(?:40db\/|data10\/|sigma dos\/|em-analytics\/|sw demoscopia\/|sociométrica\/|sondaxe\/|gesop\/the adelaide review)/i;
const iso = timestamp => new Date(timestamp).toISOString().slice(0, 10);

function fieldwork(value) {
  const match = /^(?:(\d{1,2})(?: ([A-Z][a-z]{2}))?\s*[–—-]\s*)?(\d{1,2}) ([A-Z][a-z]{2})(?: (2026))?$/.exec(value);
  if (!match) return null;
  const [, first, firstMonth, last, lastMonth] = match;
  const parse = (day, month) => months.includes(month) ? parseDate(`${day.padStart(2, '0')}.${String(months.indexOf(month) + 1).padStart(2, '0')}.2026`) : null;
  const start = parse(first || last, firstMonth || lastMonth), end = parse(last, lastMonth);
  return start !== null && end !== null && start <= end && end >= startDate && end <= endDate ? [iso(start), iso(end)] : null;
}

function percent(raw) {
  return /^(?:\d{1,2}(?:[.,]\d+)?|100(?:[.,]0+)?)\s*%?$/.test(raw) ? Number(raw.replace('%', '').replace(',', '.')) : null;
}

function record(pollster, dates, size, values) {
  if (!dates || !pollster || /\belection\b|^PSOE$|^PP$|^Vox(?:\s*\/|$)|^CIS\s*\(/i.test(pollster) || ['PP', 'PSOE', 'Vox'].some(key => values[key] === null || values[key] === undefined) || Object.values(values).reduce((sum, v) => sum + (v ?? 0), 0) > 101) return null;
  const [start, end] = dates;
  const digits = size.replace(/[,.\s]/g, '');
  const sample = /^\d{1,7}$/.test(digits) ? Number(digits) : null;
  return { id: `campaign-2026:${pollster.toLowerCase()}:${start}:${end}`, pollster, start, end, sample, values };
}

const snapshot = await readFile(new URL('./content/spain-campaign-2026.txt', import.meta.url), 'utf8');
// Values retain the source's party columns. Combined estimates have empty cells.
export const campaignSnapshot = snapshot.trim().split('\n').filter(line => !line.startsWith('#')).map(line => {
  const [pollster, dates, size, ...figures] = line.split('|');
  const values = Object.fromEntries(columns.map(([key], i) => [key, percent(figures[i] || '')]));
  const poll = record(pollster, fieldwork(dates), size, values);
  if (!poll || figures.length !== columns.length) throw new Error('Spanien: ungültiger geprüfter Kampagnenstand');
  return poll;
});

export function parseCampaignTable(html) {
  const table = wikiTable(html, heading);
  const [header, , ...rows] = tableGrid(table);
  if (!clean(header[0]).endsWith('Polling firm/Commissioner') || clean(header[1]) !== 'Fieldwork date' || clean(header[2]) !== 'Sample size' || clean(header.at(-1)) !== 'Lead') throw new Error('Spanien: unbekannte Kampagnentabelle');
  const parties = header.slice(4, -1).map(cell => {
    const href = descendants(cell, 'a')[0]?.attrs.href;
    return href && partyByTitle.get(decodeURIComponent(new URL(href, CAMPAIGN_URL).pathname).replace(/^\/wiki\//, ''));
  });
  if (parties.length !== columns.length || parties.some(key => !key) || new Set(parties).size !== parties.length) throw new Error('Spanien: unbekannte oder doppelte Parteispalte');
  const polls = rows.flatMap(row => {
    const dates = fieldwork(clean(row[1]));
    if (!dates || row[0] === row[1] || row.length !== header.length) return [];
    const values = Object.fromEntries(parties.map((key, i) => {
      const cell = row[i + 4];
      return [key, cell && Number(cell.attrs.colspan || 1) === 1 ? percent(clean(cell)) : null];
    }));
    const poll = record(clean(row[0]), dates, clean(row[2]), values);
    return poll ? [poll] : [];
  });
  if (!polls.length) throw new Error('Spanien: keine nationalen Kampagnenumfragen');
  return polls;
}

export function selectCampaignPolls(polls) {
  const selected = [];
  for (const poll of [...polls].sort((a, b) => b.end.localeCompare(a.end) || (b.sample || 0) - (a.sample || 0))) {
    const overlaps = prior => prior.pollster === poll.pollster && prior.start <= poll.end && poll.start <= prior.end;
    if (selected.some(prior => prior.id === poll.id || trackingSurveys.test(poll.pollster) && overlaps(prior))) continue;
    selected.push(poll);
  }
  return selected;
}

export function campaignElectionParty(name) {
  const mapping = { JUNTS: 'Junts', EHBILDU: 'EH Bildu', 'EAJ-PNV': 'PNV', CCA: 'CCa', 'CC-PNC': 'CCa', ADELANTEANDALUCIA: 'AA', FRENTEAMPLIO: 'FA', FRONTVALENCIA: 'FV' };
  const key = mapping[name] || name;
  return partyIds.has(key) ? key : null;
}

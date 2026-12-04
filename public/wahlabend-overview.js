import { language, locale, msg, t } from './language.js';
import { renderElectionExtras } from './wahlabend-extras.js';
import { bindElectionBasis, usesElectorate } from './election-basis.js';
import { nonVoterParty, shareOfElectorate, sharesWithNonVoters } from './election-shares.js';

const $ = id => document.getElementById(id);
const madrid = 'Europe/Madrid';
const dateLabel = new Intl.DateTimeFormat(locale, { timeZone: madrid, day: '2-digit', month: '2-digit' });
const timeLabel = new Intl.DateTimeFormat(locale, { timeZone: madrid, hour: '2-digit', minute: '2-digit' });
const secondsLabel = new Intl.DateTimeFormat(locale, { timeZone: madrid, hour: '2-digit', minute: '2-digit', second: '2-digit' });
const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
const signed = new Intl.NumberFormat(locale, { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
const percent = value => value === null ? '—' : `${number.format(value)} %`;
const voteTime = value => new Date(value);
const visitKey = 'politik-29n-last-visit';
let previousVisit = {};
try { previousVisit = JSON.parse(localStorage.getItem(visitKey)) || {}; } catch { /* The ticker works without storage. */ }
const visit = { ...previousVisit };
const svgNS = 'http://www.w3.org/2000/svg';
const majority = 176;
const selectedParties = new Set();
let history = [], overviewSignature, selectionMade = false;
let lastOverview, congresoActive = true;

function updateVisit(field, timestamp) {
  if (!timestamp || timestamp <= (visit[field] || '')) return;
  visit[field] = timestamp;
  try { localStorage.setItem(visitKey, JSON.stringify(visit)); } catch { /* Comparing visits is optional. */ }
  if (!previousVisit.news && !previousVisit.result) return;
  const changes = [];
  if (visit.news && visit.news > (previousVisit.news || '')) changes.push(t('eine neue amtliche Meldung'));
  if (visit.result && visit.result > (previousVisit.result || '')) changes.push(t('ein neuer Ergebnisstand'));
  const note = $('ticker-changes');
  note.hidden = !changes.length;
  if (changes.length) note.textContent = msg`Seit Deinem letzten Besuch: ${changes.join(t(' und '))}.`;
}

export function showTickerNews(item) {
  if (!item) return;
  const stamp = voteTime(item.time);
  $('ticker-news').textContent = msg`${dateLabel.format(stamp)}, ${timeLabel.format(stamp)} Uhr · ${language === 'es' ? item.title : item.summary}`;
  const link = $('ticker-original');
  link.href = item.url;
  link.lang = 'es';
  link.textContent = item.title;
  link.hidden = false;
  updateVisit('news', item.time);
}

export function showTickerSchedule(next) {
  const description = next?.time.nextElementSibling?.textContent;
  $('ticker-next').textContent = next ? msg`${next.time.textContent} Uhr · ${description}` : t('Alle geplanten Termine des Wahltags sind vorbei.');
}

function showTickerResult(result) {
  if (!result) return;
  const exact = result.counted === null ? t('Ergebnisstand') : msg`${percent(result.counted)} ausgezählt`;
  const status = result.status === 'final' ? t('Endergebnis') : t('vorläufig');
  $('ticker-count').textContent = msg`${exact} · ${status} · ${timeLabel.format(voteTime(result.time))} Uhr`;
  $('ticker-result-source').href = result.sourceUrl;
  $('ticker-result-attribution').hidden = false;
  for (const link of document.querySelectorAll('.official-result-link')) {
    link.href = result.sourceUrl;
    link.textContent = result.sourceKind === 'intermediary' ? t('Elecciones 29N (Datenanbieter)') : t('Spanisches Innenministerium');
  }
  $('ticker-result-source').textContent = result.sourceKind === 'intermediary' ? t('Ergebnisquelle: Elecciones 29N') : t('Amtliches Ergebnisportal');
  updateVisit('result', result.time);
}

function tableRow(label, columns) {
  const row = document.createElement('tr');
  const heading = document.createElement('th');
  heading.scope = 'row';
  heading.textContent = label;
  row.append(heading);
  for (const value of columns) {
    const cell = document.createElement('td');
    cell.textContent = value;
    row.append(cell);
  }
  return row;
}

function showPollComparison(polls, result) {
  const electorate = usesElectorate() ? result?.electorate : null;
  $('poll-election-control').hidden = !result?.electorate;
  $('poll-difference-heading').hidden = Boolean(electorate);
  $('poll-valid-note').hidden = Boolean(electorate);
  $('poll-electorate-note').hidden = !electorate;
  const status = result ? result.status === 'final' ? t('Amtliches Endergebnis.') : t('Vorläufige Stimmenanteile. Die Abweichung kann sich während der Auszählung ändern.') : t('Das Ergebnis wird ergänzt, sobald geprüfte Wahldaten vorliegen.');
  $('poll-comparison-status').textContent = msg`${polls.pollster}, Feldende ${dateLabel.format(voteTime(polls.date))} · 7-Tage-Durchschnitt bis ${dateLabel.format(voteTime(polls.averageDate))} ${status}`;
  if (result) $('poll-comparison-status').textContent += msg` Stand ${dateLabel.format(voteTime(result.time))}, ${timeLabel.format(voteTime(result.time))} Uhr · ${percent(result.counted)} ausgezählt. ${t(result.sourceNote || '')}`;
  const rows = polls.rows.map(row => tableRow(row.party, [
    percent(row.poll), percent(row.average), percent(electorate ? shareOfElectorate(row.result, electorate) : row.result),
    ...(electorate ? [] : [row.difference === null ? '—' : msg`${signed.format(row.difference)} Pp.`]),
  ]));
  if (electorate) rows.unshift(tableRow(t(nonVoterParty.label), ['—', '—', percent(electorate.nonVoterShare * 100)]));
  $('poll-comparison-rows').replaceChildren(...rows);
  $('poll-comparison-table').hidden = !rows.length;
  const source = $('poll-comparison-source');
  source.hidden = !polls.pollSource;
  if (polls.pollSource) source.href = polls.pollSource;
  $('poll-result-sources').hidden = !result;
  $('poll-comparison-sources').hidden = !polls.pollSource && !result;
}

function showCongresoVotes() {
  const result = lastOverview?.result;
  const available = congresoActive && Boolean(result?.electorate && result.partyResults?.length);
  const showElectorate = available && usesElectorate();
  $('congreso-election-control').hidden = !available;
  $('congreso-electorate').hidden = !showElectorate;
  if (congresoActive) {
    $('results-frame').hidden = showElectorate;
    $('results-direct').textContent = showElectorate ? t('Standardansicht öffnen') : t('Diese Ansicht öffnen');
  }
  if (!showElectorate) return;
  $('congreso-electorate-note').textContent = result.electorate.partial
    ? t('Bezugsgröße sind die ausgewerteten Wahlbezirke.')
    : t('Anteile an allen Wahlberechtigten');
  const rows = sharesWithNonVoters(result.partyResults, result.electorate, t(nonVoterParty.label));
  $('congreso-electorate-rows').replaceChildren(...rows.map(party => tableRow(party.label, [
    percent(party.pct), party.seats == null ? '—' : number.format(party.seats),
  ])));
}

export function setCongresoActive(active) {
  congresoActive = active;
  showCongresoVotes();
}

function renderVotes() {
  showCongresoVotes();
  if (lastOverview) showPollComparison(lastOverview.polls, lastOverview.result);
}

bindElectionBasis($('congreso-election-basis'), renderVotes);
bindElectionBasis($('poll-election-basis'));

function svgElement(tag, attributes, text) {
  const element = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (text !== undefined) element.textContent = text;
  return element;
}

function drawHistory(points) {
  const first = Date.parse(points[0].time), last = Date.parse(points.at(-1).time);
  const x = stamp => 42 + (Date.parse(stamp) - first) / (last - first) * 550;
  const topSeats = Math.max(200, Math.ceil(Math.max(...points.map(point => point.total)) / 50) * 50);
  const y = seats => 203 - seats / topSeats * 172;
  const chart = $('history-chart');
  const grid = [0, Math.round(topSeats / 2), topSeats].flatMap(seats => [
    svgElement('line', { x1: 42, x2: 592, y1: y(seats), y2: y(seats), class: 'history-grid-line' }),
    svgElement('text', { x: 35, y: y(seats) + 4, 'text-anchor': 'end' }, String(seats)),
  ]);
  const path = points.slice(1).reduce((commands, point) => `${commands} H${x(point.time).toFixed(2)} V${y(point.total).toFixed(2)}`, `M${x(points[0].time)} ${y(points[0].total).toFixed(2)}`);
  chart.replaceChildren(...grid,
    svgElement('line', { x1: 42, x2: 592, y1: y(majority), y2: y(majority), class: 'history-majority-line' }),
    svgElement('text', { x: 588, y: y(majority) - 7, 'text-anchor': 'end' }, msg`${majority} · Mehrheit`),
    svgElement('path', { d: path, class: 'history-series' }),
    svgElement('circle', { cx: x(points.at(-1).time), cy: y(points.at(-1).total), r: 4, class: 'history-marker' }),
    svgElement('text', { x: 42, y: 228 }, timeLabel.format(new Date(first))),
    svgElement('text', { x: 592, y: 228, 'text-anchor': 'end' }, timeLabel.format(new Date(last))),
  );
}

function renderHistorySeries() {
  const points = history.map(point => ({
    time: point.time, total: point.seats.filter(party => selectedParties.has(party.id)).reduce((sum, party) => sum + party.seats, 0),
  }));
  const last = points.at(-1);
  const status = $('history-majority');
  const show = Boolean(last && selectedParties.size);
  if (show) {
    const detail = last.total >= majority ? t('absolute Mehrheit erreicht') : msg`noch ${majority - last.total} bis zur absoluten Mehrheit`;
    status.textContent = msg`${last.total} Sitze · ${detail} · Stand ${timeLabel.format(voteTime(last.time))} Uhr`;
  } else status.textContent = t('Wähle eine oder mehrere Parteien aus.');
  $('history-figure').hidden = !show || points.length < 2;
  $('history-table-wrap').hidden = !show || points.length < 2;
  if (!show || points.length < 2) return;
  const changes = points.slice(1).flatMap((point, i) => {
    const before = points[i].total;
    const difference = point.total - before;
    if (!difference) return [];
    const crossing = before < majority && point.total >= majority ? t(' · Mehrheit erreicht') : before >= majority && point.total < majority ? t(' · Mehrheit verloren') : '';
    const stamp = voteTime(point.time);
    return [tableRow(`${dateLabel.format(stamp)}, ${secondsLabel.format(stamp)}`, [String(point.total), signed.format(difference) + crossing])];
  });
  $('history-rows').replaceChildren(...(changes.length ? changes.slice(-8).reverse() : [tableRow(t('Seit dem ersten Stand'), [String(last.total), t('Unverändert')])]));
  drawHistory(points);
}

function showHistory(points) {
  history = points;
  const last = points.at(-1);
  $('count-history-data').hidden = !last;
  $('count-history-status').textContent = points.length > 1 ? msg`${points.length} gespeicherte Sitzstände im Congreso.` : last ? t('Der erste Sitzstand liegt vor. Die Grafik erscheint mit dem nächsten Stand.') : t('Der Verlauf beginnt mit den ersten veröffentlichten Sitzzahlen.');
  if (!last) return;
  if (!selectionMade) {
    selectedParties.add(last.seats[0].id);
    selectionMade = true;
  }
  const options = $('history-options');
  const shown = new Set([...options.querySelectorAll('input')].map(input => input.value));
  const parties = new Map([...last.seats, ...points.flatMap(point => point.seats)].map(party => [party.id, party.label]));
  for (const [id, party] of parties) {
    if (shown.has(id)) continue;
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = id;
    input.checked = selectedParties.has(id);
    input.addEventListener('change', () => {
      if (input.checked) selectedParties.add(id);
      else selectedParties.delete(id);
      renderHistorySeries();
    });
    label.append(input, party);
    options.append(label);
  }
  renderHistorySeries();
}

let pending;
export async function updateOverview() {
  if (document.hidden || pending) return;
  pending = true;
  try {
    const response = await fetch('/api/wahlabend/overview', { cache: 'no-store', signal: AbortSignal.timeout(8_000) });
    if (!response.ok) return;
    const data = await response.json();
    const signature = JSON.stringify(data);
    if (signature === overviewSignature) return;
    lastOverview = data;
    showTickerResult(data.result);
    renderVotes();
    showHistory(data.history);
    renderElectionExtras(data);
    overviewSignature = signature;
  } catch { /* Retain the last displayed data and official links. */ }
  finally { pending = false; }
}

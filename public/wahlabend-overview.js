import { language, locale, msg, t } from './language.js';
import { renderElectionExtras } from './wahlabend-extras.js';
import { bindElectionBasis, usesElectorate } from './election-basis.js';
import { congresoVoteBreakdown, nonVoterParty, shareOfElectorate } from './election-shares.js';

const $ = id => document.getElementById(id);
const madrid = 'Europe/Madrid';
const dateLabel = new Intl.DateTimeFormat(locale, { timeZone: madrid, day: '2-digit', month: '2-digit' });
const timeLabel = new Intl.DateTimeFormat(locale, { timeZone: madrid, hour: '2-digit', minute: '2-digit' });
const secondsLabel = new Intl.DateTimeFormat(locale, { timeZone: madrid, hour: '2-digit', minute: '2-digit', second: '2-digit' });
const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
const signed = new Intl.NumberFormat(locale, { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
const percent = value => value === null ? '—' : `${number.format(value)} %`;
const votePercent = value => value < 0.005 ? `< ${percent(0.01)}` : percent(value);
const voteTime = value => new Date(value);
const visitKey = 'politik-29n-last-visit';
let previousVisit = {};
try { previousVisit = JSON.parse(localStorage.getItem(visitKey)) || {}; } catch { /* The ticker works without storage. */ }
const visit = { ...previousVisit };
const svgNS = 'http://www.w3.org/2000/svg';
const congresoSeats = 350;
const majority = congresoSeats / 2 + 1;
const selectedParties = new Set();
let history = [], overviewSignature, selectionMade = false;
let lastOverview, congresoActive = true;
const congresoColors = new Map([
  ['PP', '#1685cb'], ['PSOE', '#e11318'], ['VOX', '#388830'], ['FA', '#b8d856'],
  ['ERC', '#ffb232'], ['ADELANTE ANDALUCÍA', '#24c87f'], ['EH BILDU', '#a3c940'],
  ['SALF', '#9d4f2a'], ['JxCat', '#00c5b3'], ['COMPROMIS-EUPV-PODEM-ERPV', '#f15722'],
  ['B.N.G.', '#76b2e1'], ['EAJ-PNV', '#288a59'], ['PODEMOS', '#8a64e9'],
  ['1.ºCAN-CCa', '#e8c900'], ['UPN-PP', '#0556a1'],
]);
const ballotColors = { 'non-voters': nonVoterParty.color, blank: '#cfdae1', invalid: '#525b66' };
const votePie = $('congreso-vote-pie');
let pieSlices = [];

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

function congresoColor({ label, kind }) {
  if (kind) return ballotColors[kind];
  if (congresoColors.has(label)) return congresoColors.get(label);
  const hash = [...label].reduce((value, char) => (Math.imul(value, 31) + char.codePointAt(0)) >>> 0, 0);
  return `hsl(${hash % 360} 45% ${44 + hash % 23}%)`;
}

function renderCongresoCharts(rows, maximum) {
  const bars = rows.slice(0, 8).map(({ label, pct, color }) => {
    const item = document.createElement('li');
    const name = document.createElement('span');
    const value = document.createElement('strong');
    const track = document.createElement('span');
    const fill = document.createElement('span');
    name.textContent = label;
    value.textContent = votePercent(pct);
    track.className = 'congreso-bar-track';
    track.setAttribute('aria-hidden', 'true');
    fill.className = 'congreso-bar-fill';
    fill.style.setProperty('--vote-color', color);
    fill.style.width = `${pct / maximum * 100}%`;
    track.append(fill);
    item.append(name, value, track);
    return item;
  });
  $('congreso-vote-bars').replaceChildren(...bars);
  $('congreso-bar-max').textContent = percent(maximum);

  let start = 0;
  pieSlices = rows.map((row, index) => {
    const end = index === rows.length - 1 ? 100 : Math.min(start + row.pct, 100);
    const slice = { ...row, start, end };
    start = end;
    return slice;
  });
  const segments = pieSlices.map(({ color, start, end }) => `${color} ${start}% ${end}%`);
  votePie.style.backgroundImage = `conic-gradient(${segments.join(', ')})`;
  showPieValue(pieSlices[0]);
}

function showPieValue(slice) {
  if (slice) $('congreso-pie-value').textContent = `${slice.label} · ${votePercent(slice.pct)}`;
}

function inspectPie(event) {
  const { left, top, width, height } = votePie.getBoundingClientRect();
  const x = event.clientX - left - width / 2;
  const y = event.clientY - top - height / 2;
  if (Math.hypot(x, y) < 6) return;
  const angle = (Math.atan2(x, -y) / (Math.PI * 2) * 100 + 100) % 100;
  showPieValue(pieSlices.find(slice => angle < slice.end));
}

votePie.addEventListener('pointermove', inspectPie);
votePie.addEventListener('pointerdown', inspectPie);

function showCongresoVotes() {
  const result = lastOverview?.result;
  const available = congresoActive && Boolean(result?.partyResults?.length);
  const electorate = available && usesElectorate() ? result.electorate : null;
  $('congreso-election-control').hidden = !available || !result.electorate;
  $('congreso-votes').hidden = !available;
  if (congresoActive) {
    $('results-frame').hidden = Boolean(electorate);
    $('results-direct').textContent = electorate ? t('Standardansicht öffnen') : t('Diese Ansicht öffnen');
  }
  if (!available) return;
  $('congreso-vote-basis').textContent = electorate?.partial
    ? t('Anteile an allen Wahlberechtigten') + ' · ' + t('Bezugsgröße sind die ausgewerteten Wahlbezirke.')
    : t(electorate ? 'Anteile an allen Wahlberechtigten' : 'Anteile an gültigen Stimmen');
  const rows = congresoVoteBreakdown(result.partyResults, electorate).map(row => ({
    ...row, label: row.kind ? t(row.label) : row.label, color: congresoColor(row),
  }));
  const largest = Math.max(result.partyResults[0].pct, rows[0].pct, (result.electorate?.nonVoterShare ?? 0) * 100);
  renderCongresoCharts(rows, Math.ceil(largest / 10) * 10);
  $('congreso-vote-rows').replaceChildren(...rows.map(({ label, pct, seats, color }) => {
    const row = tableRow(label, [votePercent(pct), seats == null ? '—' : number.format(seats)]);
    const swatch = document.createElement('i');
    swatch.className = 'swatch';
    swatch.setAttribute('aria-hidden', 'true');
    swatch.style.setProperty('--vote-color', color);
    row.firstElementChild.prepend(swatch);
    return row;
  }));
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
  const first = new Date(points[0].time), last = new Date(points.at(-1).time);
  const x = stamp => 42 + (Date.parse(stamp) - first.getTime()) / (last - first) * 550;
  const topSeats = Math.max(200, Math.ceil(Math.max(...points.map(point => point.total)) / 50) * 50);
  const y = seats => 203 - seats / topSeats * 172;
  const lastPoint = points.at(-1);
  const lastX = x(lastPoint.time);
  const lastY = y(lastPoint.total);
  const chart = $('history-chart');
  const grid = [0, Math.round(topSeats / 2), topSeats].flatMap(seats => [
    svgElement('line', { x1: 42, x2: 592, y1: y(seats), y2: y(seats), class: 'history-grid-line' }),
    svgElement('text', { x: 35, y: y(seats) + 4, 'text-anchor': 'end' }, String(seats)),
  ]);
  const path = points.slice(1).reduce((commands, point) => `${commands} H${x(point.time).toFixed(2)} V${y(point.total).toFixed(2)}`, `M${x(points[0].time)} ${y(points[0].total).toFixed(2)}`);
  const sameDay = dateLabel.format(first) === dateLabel.format(last);
  const stampLabel = stamp => sameDay ? timeLabel.format(stamp) : `${dateLabel.format(stamp)} · ${timeLabel.format(stamp)}`;
  chart.replaceChildren(...grid,
    svgElement('line', { x1: 42, x2: 592, y1: y(majority), y2: y(majority), class: 'history-majority-line' }),
    svgElement('text', { x: 588, y: y(majority) - 7, 'text-anchor': 'end' }, msg`${majority} · Mehrheit`),
    svgElement('path', { d: path, class: 'history-series' }),
    svgElement('circle', { cx: lastX, cy: lastY, r: 4, class: 'history-marker' }),
    svgElement('text', { x: 42, y: 228 }, stampLabel(first)),
    svgElement('text', { x: 592, y: 228, 'text-anchor': 'end' }, stampLabel(last)),
  );
}

function drawSeatCircle(parties) {
  let seats = 0;
  const slices = parties.map(party => {
    const start = seats / congresoSeats * 100;
    seats += party.seats;
    return `${congresoColor(party)} ${start}% ${seats / congresoSeats * 100}%`;
  });
  slices.push(`var(--inactive) ${seats / congresoSeats * 100}% 100%`);
  const circle = $('congreso-seat-circle');
  circle.style.backgroundImage = seats ? `conic-gradient(${slices.join(', ')})` : '';
  circle.dataset.majority = String(seats >= majority);
  return seats;
}

function renderHistorySeries() {
  const last = history.at(-1);
  const selectedSeats = point => point.seats.filter(party => selectedParties.has(party.id));
  const total = drawSeatCircle(selectedSeats(last));
  const status = $('history-majority');
  if (selectedParties.size) {
    const detail = total >= majority ? t('absolute Mehrheit erreicht') : msg`noch ${majority - total} bis zur absoluten Mehrheit`;
    status.textContent = msg`${total} Sitze · ${detail} · Stand ${timeLabel.format(voteTime(last.time))} Uhr`;
  } else status.textContent = t('Wähle eine oder mehrere Parteien aus.');
  const showTimeline = selectedParties.size > 0 && history.length > 1;
  $('history-figure').hidden = !showTimeline;
  $('history-table-wrap').hidden = !showTimeline;
  if (!showTimeline) return;
  const points = history.map(point => ({
    time: point.time, total: selectedSeats(point).reduce((sum, party) => sum + party.seats, 0),
  }));
  drawHistory(points);
  const changes = points.slice(1).flatMap((point, i) => {
    const before = points[i].total;
    const difference = point.total - before;
    if (!difference) return [];
    const crossing = before < majority && point.total >= majority ? t(' · Mehrheit erreicht') : before >= majority && point.total < majority ? t(' · Mehrheit verloren') : '';
    const stamp = voteTime(point.time);
    return [tableRow(`${dateLabel.format(stamp)}, ${secondsLabel.format(stamp)}`, [String(point.total), signed.format(difference) + crossing])];
  });
  $('history-rows').replaceChildren(...(changes.length ? changes.slice(-8).reverse() : [tableRow(t('Seit dem ersten Stand'), [String(total), t('Unverändert')])]));
}

function showHistory(points) {
  history = points;
  const last = points.at(-1);
  $('count-history-data').hidden = !last;
  $('count-history-status').hidden = points.length === 1;
  $('count-history-status').textContent = last ? msg`${points.length} gespeicherte Sitzstände im Congreso.` : t('Die Sitzverteilung erscheint, sobald Sitzzahlen vorliegen.');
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
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.setAttribute('aria-hidden', 'true');
    swatch.style.setProperty('--seat-color', congresoColor({ label: party }));
    label.append(input, swatch, party);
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

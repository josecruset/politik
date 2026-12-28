import { language, locale, localizedPath, msg, t, updateLanguageSwitch } from './language.js';
import { axisMaximum } from './chart-scale.js';
import { loadContext, clearContext, drawEventTrack } from './context-ui.js';
import { showMarkets } from './markets-ui.js';
import { bindElectionBasis, usesElectorate } from './election-basis.js';
import { nonVoterParty, shareOfElectorate } from './election-shares.js';

const $ = id => document.getElementById(id);
const DAY = 86400000;
const svgNS = 'http://www.w3.org/2000/svg';
const dateLabel = date => new Date(date).toLocaleDateString(locale, { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' });
const number = (value, precision = 1) => value.toLocaleString(locale, { maximumFractionDigits: precision, minimumFractionDigits: 1 });
let data, width, height, scale, start, end, ymax;
const active = new Set();
const selections = new Map();
let selectedCountry = 'de', selectedRegion = 'bundestag', months = '12', selectedFrom = null, loadController;
const countryRegions = new Map([['de', [{ id: 'bundestag', label: t('Bundestagswahl') }]], ['es', [{ id: 'congreso', label: t('Parlamentswahl (Congreso)') }, { id: 'katalonien', label: t('Katalonien') }, { id: 'barcelona', label: 'Barcelona' }]], ['us', [{ id: 'generic-ballot', label: t('Kongresswahl 2026 (Generic Ballot)') }]]]);
const lastRegions = new Map(), views = new Map();
const selectionKey = () => `${selectedCountry}:${selectedRegion}`;
const scroll = $('chart-scroll'), chart = $('chart');
const electionBasis = $('chart-election-basis');
let curves = [], markers = [], dots = [], ticks = [], curveLayer;
let scaleTimer, scaleAnimation, targetYmax, refreshTimer;

function element(tag, attributes = {}, text) {
  const el = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
  if (text !== undefined) el.textContent = text;
  return el;
}
function swatch(color) { const el = document.createElement('i'); el.className = 'swatch'; el.style.background = color; return el; }
function toggle(series, approval = false, compact = false) {
  const button = document.createElement('button');
  button.type = 'button'; button.className = approval ? 'approval-toggle' : compact ? 'timeline-toggle' : 'party-toggle';
  button.dataset.series = series.id;
  button.setAttribute('aria-pressed', String(active.has(series.id)));
  if (approval) {
    const handle = document.createElement('span'); handle.className = 'switch'; handle.setAttribute('aria-hidden', 'true');
    button.append(handle, swatch(series.color), document.createTextNode(series.label));
  } else {
    const label = document.createElement('span'); label.className = 'party-label'; label.textContent = series.label;
    const name = document.createElement('span'); name.className = 'party-name'; name.append(swatch(series.color), label);
    button.append(name);
    if (!compact) {
      const value = document.createElement('span'); value.className = 'party-value';
      const last = data.latestPoll?.values[series.id];
      const range = data.latestPoll?.ranges?.[series.id];
      if (range) value.classList.add('interval-value');
      const rawValue = range ? `${range.low.toLocaleString(locale)}–${range.high.toLocaleString(locale)}` : last.toLocaleString(locale, { maximumFractionDigits: 2 });
      value.append(document.createTextNode(rawValue));
      const unit = document.createElement('small'); unit.textContent = '%'; value.append(unit);
      button.append(value);
    }
  }
  button.addEventListener('click', () => {
    const previousDate = start + scroll.scrollLeft / scale * DAY;
    active.has(series.id) ? active.delete(series.id) : active.add(series.id);
    button.setAttribute('aria-pressed', String(active.has(series.id)));
    render(previousDate, false, true);
    if ($('chart-data').open) renderTable();
  });
  return button;
}
const x = date => (new Date(date).getTime() - start) / DAY * scale;
const y = value => 14 + (ymax - value) / ymax * (height - 55);

function electionSeries(election) {
  const parties = data.parties.filter(party => active.has(party.id));
  const rows = parties.flatMap(party => Number.isFinite(election.values[party.id])
    ? [{ party, value: election.values[party.id] }] : []);
  if (!usesElectorate() || electionBasis.disabled) return rows;
  const { electorate } = election;
  if (!electorate) return [];
  return [
    { party: { ...nonVoterParty, label: t(nonVoterParty.label) }, value: electorate.nonVoterShare * 100 },
    ...rows.map(({ party, value }) => ({ party, value: shareOfElectorate(value, electorate) })),
  ];
}

function renderElectionBasis() {
  const elections = data?.elections ?? [];
  const available = Boolean(data?.electionBasisAvailable);
  $('chart-election-control').hidden = !available && !elections.length;
  electionBasis.disabled = !available;
  electionBasis.value = available && usesElectorate() ? 'electorate' : 'valid';
  const missing = elections.some(election => !election.electorate);
  const showNonVoters = usesElectorate() && elections.some(election => election.electorate);
  $('chart-election-note').hidden = available ? !usesElectorate() : !missing;
  $('chart-election-method').textContent = [
    showNonVoters && t('Wahlpunkte zeigen Anteile an allen Wahlberechtigten.'),
    available && !elections.length && t('Wähle einen Zeitraum mit Wahltermin, um Wahlergebnisse zu sehen.'),
    missing && t('Für einzelne Wahlen fehlen Angaben zur Wahlbeteiligung.'),
  ].filter(Boolean).join(' ');
  $('chart-non-voters').hidden = !showNonVoters;
}

$('chart-non-voters').append(swatch(nonVoterParty.color), document.createTextNode(t(nonVoterParty.label)));
bindElectionBasis(electionBasis, () => {
  if (data) render(start + scroll.scrollLeft / scale * DAY);
});

function render(firstDate = null, latest = false, animate = false) {
  if (!data) return;
  renderElectionBasis();
  height = window.innerWidth <= 600 ? 302 : 340;
  start = Date.parse(data.window.from);
  end = Math.min(Date.parse(data.window.to), Date.parse(data.window.lastDate));
  scale = Math.max(1, scroll.clientWidth - 12) / Math.max(1, (end - start) / DAY);
  width = Math.max(scroll.clientWidth, (end - start) / DAY * scale + 12);
  clearTimeout(scaleTimer); cancelAnimationFrame(scaleAnimation);
  targetYmax = null; ymax ??= 100;
  curves = []; markers = []; dots = []; ticks = [];
  chart.replaceChildren(); chart.setAttribute('width', width); chart.setAttribute('height', height); chart.style.height = `${height}px`;
  const axis = $('y-axis'); axis.replaceChildren(); axis.setAttribute('height', height); axis.style.height = `${height}px`;
  const grid = element('g', { id: 'horizontal-grid' }); chart.append(grid);
  let month = new Date(start); month = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1));
  while (month.getTime() <= end) {
    const pos = x(month);
    chart.append(element('line', { x1: pos, x2: pos, y1: 14, y2: height - 41, stroke: 'var(--month-grid)' }));
    const tickSpacing = scale * 30;
    if (tickSpacing >= 31 || tickSpacing >= 10 && month.getUTCMonth() % 3 === 0) chart.append(element('text', { x: pos + 3, y: height - 17 }, month.toLocaleDateString(locale, { month: 'short', timeZone: 'UTC' })));
    if (month.getUTCMonth() === 0) chart.append(element('text', { x: pos + 3, y: height - 3, style: 'fill:var(--year);font-size:10px;font-weight:600' }, month.getUTCFullYear()));
    month.setUTCMonth(month.getUTCMonth() + 1);
  }
  curveLayer = element('g', { id: 'curves' }); chart.append(curveLayer);
  const baseY = value => height - 41 - value / 100 * (height - 55);
  const state = Boolean(data.stateObservations);
  const observationDates = new Set(data.observationDates || []);
  for (const party of data.parties.filter(p => active.has(p.id))) {
    let path = '', dashedPath = '', previous, points = [], lastTime = -Infinity;
    for (const point of data.stateObservations ?? data.points) {
      const v = point.values[party.id];
      if (!v) continue;
      const time = Date.parse(point.date), connected = state ? Boolean(previous) : time - lastTime === DAY;
      if (!connected) { points = []; curves.push(points); }
      points.push({ time, value: v.value });
      const position = `${x(point.date).toFixed(2)},${baseY(v.value).toFixed(2)}`;
      if (state && previous && time - lastTime > 30 * DAY) {
        dashedPath += `M${previous}L${position}`;
        path += `M${position}`;
      } else path += (connected ? 'L' : 'M') + position;
      previous = position;
      lastTime = time;
      const observation = state || observationDates.has(point.date);
      if (observation || !connected) {
        const dot = element('circle', { cx: x(point.date), cy: y(v.value), r: observation ? 2.8 : 1.4, fill: party.color, ...(observation ? { 'data-observation': point.date } : {}), 'data-party': party.id, 'pointer-events': 'none' });
        chart.append(dot); dots.push({ element: dot, value: v.value });
        markers.push({ time: new Date(point.date).getTime(), value: v.value });
      }
    }
    for (const [d, dashed] of [[path, party.kind === 'response-group'], [dashedPath, true]]) {
      if (!d) continue;
      const dash = dashed ? { 'stroke-dasharray': '6 4' } : {};
      // A subtle outline makes the source's bright yellow FDP line readable.
      if (party.id === 'fdp') curveLayer.append(element('path', { d, ...dash, fill: 'none', stroke: '#b0a545', 'stroke-width': 3.3, opacity: .6, 'vector-effect': 'non-scaling-stroke' }));
      if (['union', 'bsw', 'es-pce', 'cat-alianca', 'cat-comuns', 'cat-valents', 'cat-pdecat', 'bcn-alianca', 'bcn-comu', 'bcn-canvi', 'bcn-pdecat'].includes(party.id)) curveLayer.append(element('path', { d, ...dash, class: 'dark-line-outline', fill: 'none', stroke: '#dce6e1', 'stroke-width': 3.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', opacity: .4, 'vector-effect': 'non-scaling-stroke' }));
      const line = element('path', { d, ...dash, fill: 'none', stroke: party.color, 'stroke-width': 2.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'data-line': party.id, 'vector-effect': 'non-scaling-stroke' });
      line.append(element('title', {}, party.label)); curveLayer.append(line);
    }
  }
  for (const series of data.approval.filter(s => active.has(s.id))) {
    let points = [], lastTime = -Infinity;
    const path = series.points.filter(p => p.value !== null).map(p => {
      const time = Date.parse(p.date), connected = time - lastTime === DAY;
      if (!connected) { points = []; curves.push(points); }
      points.push({ time, value: p.value }); lastTime = time;
      return `${connected ? 'L' : 'M'}${x(p.date).toFixed(2)},${baseY(p.value).toFixed(2)}`;
    }).join('');
    curveLayer.append(element('path', { d: path, fill: 'none', stroke: series.color, 'stroke-width': 1.8, 'stroke-dasharray': '5 4', 'data-line': series.id, 'vector-effect': 'non-scaling-stroke' }));
  }
  for (const election of data.elections || []) {
    for (const { party, value } of electionSeries(election)) {
      const dot = element('circle', { cx: x(election.date), cy: y(value), r: 5.5, fill: party.color, stroke: 'var(--surface)', 'stroke-width': 2, tabindex: 0, 'data-election': election.date, 'data-party': party.id, 'aria-label': msg`${t(election.label || 'Bundestagswahl')} ${dateLabel(election.date)}, ${party.label}: ${number(value, 2)} Prozent` });
      dot.append(element('title', {}, t(election.label || 'Bundestagswahl')));
      dot.addEventListener('focus', () => showElection(election, x(election.date) - scroll.scrollLeft));
      dot.addEventListener('blur', hideTooltip);
      chart.append(dot);
      markers.push({ time: new Date(election.date).getTime(), value }); dots.push({ element: dot, value });
    }
  }
  chart.append(element('line', { id: 'crosshair', y1: 14, y2: height - 41, stroke: 'var(--crosshair)', 'stroke-dasharray': '3 4', visibility: 'hidden', 'pointer-events': 'none' }));
  scroll.scrollLeft = latest ? scroll.scrollWidth : firstDate === null ? 0 : (firstDate - start) / DAY * scale;
  updateScale(animate); updatePeriod(); hideTooltip();
  drawEventTrack();
}

function paintScale(maximum) {
  ymax = maximum;
  const ratio = 100 / maximum, baseline = height - 41;
  // Transform the curves without rebuilding thousands of daily SVG coordinates.
  curveLayer.setAttribute('transform', `matrix(1 0 0 ${ratio} 0 ${baseline * (1 - ratio)})`);
  for (const tick of ticks) {
    tick.line.setAttribute('y1', y(tick.value)); tick.line.setAttribute('y2', y(tick.value));
    tick.label.setAttribute('y', y(tick.value) + 4);
  }
  for (const dot of dots) dot.element.setAttribute('cy', y(dot.value));
}

function updateScale(animate = true) {
  if (!data || !curveLayer) return;
  const first = start + scroll.scrollLeft / scale * DAY;
  const last = Math.min(end, start + (scroll.scrollLeft + scroll.clientWidth) / scale * DAY);
  // Election dots can still be partly visible with their centre just outside.
  const maximum = axisMaximum(curves, markers, first, last, 6.5 / scale * DAY);
  if (maximum === targetYmax) return;
  cancelAnimationFrame(scaleAnimation); targetYmax = maximum;
  const axis = $('y-axis'), grid = $('horizontal-grid');
  axis.replaceChildren(); grid.replaceChildren(); ticks = [];
  const step = maximum <= 50 ? 5 : 10;
  const values = [];
  for (let value = 0; value < maximum; value += step) values.push(value);
  // Avoid two labels only five points apart on the larger scales.
  if (maximum - values.at(-1) < step) values.pop();
  values.push(maximum);
  for (const value of values) {
    const line = element('line', { x1: 0, x2: width, stroke: 'var(--grid)', 'stroke-dasharray': value ? '3 5' : '0' });
    const label = element('text', { x: 32, 'text-anchor': 'end' }, value);
    grid.append(line); axis.append(label); ticks.push({ value, line, label });
  }
  chart.setAttribute('data-y-max', maximum);
  if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { paintScale(maximum); return; }
  const from = ymax, started = performance.now();
  paintScale(from);
  const frame = now => {
    const progress = Math.min(1, (now - started) / 240);
    paintScale(from + (maximum - from) * (1 - (1 - progress) ** 3));
    if (progress < 1) scaleAnimation = requestAnimationFrame(frame);
  };
  scaleAnimation = requestAnimationFrame(frame);
}

function updatePeriod() {
  if (!data) return;
  const first = new Date(start + scroll.scrollLeft / scale * DAY);
  const last = new Date(Math.min(end, start + (scroll.scrollLeft + scroll.clientWidth) / scale * DAY));
  const label = d => d.toLocaleDateString(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' });
  $('period').textContent = `${label(first)} – ${label(last)}`;
}
function hideTooltip() { $('tooltip').hidden = true; document.getElementById('crosshair')?.setAttribute('visibility', 'hidden'); }
function renderTable() {
  if (!data) return;
  const month = $('table-month').value;
  const series = [...data.parties, ...data.approval].filter(p => active.has(p.id));
  const days = new Map();
  for (const point of (data.stateObservations ?? data.points).filter(point => point.date.startsWith(month))) days.set(point.date, { ...point.values });
  for (const line of data.approval.filter(p => active.has(p.id))) {
    for (const point of line.points.filter(point => point.date.startsWith(month) && point.value !== null)) {
      if (!days.has(point.date)) days.set(point.date, {});
      days.get(point.date)[line.id] = point;
    }
  }
  const table = document.createElement('table');
  table.createCaption().textContent = data.stateObservations ? t('Tagesmittel in Prozent und Anzahl der Umfragen (n). Ein Strich steht für einen fehlenden Wert.') : t('7-Tage-Durchschnitt in Prozent und Anzahl der Umfragen (n). Ein Strich steht für einen fehlenden Wert.');
  const header = table.createTHead().insertRow();
  for (const label of [t('Datum'), ...series.map(p => p.label)]) {
    const cell = document.createElement('th'); cell.scope = 'col'; cell.textContent = label; header.append(cell);
  }
  const body = table.createTBody();
  for (const [date, values] of [...days].sort(([a], [b]) => b.localeCompare(a))) {
    if (!series.some(p => values[p.id])) continue;
    const row = body.insertRow(), day = document.createElement('th');
    day.scope = 'row'; day.textContent = dateLabel(date); row.append(day);
    for (const p of series) {
      const value = values[p.id];
      row.insertCell().textContent = value ? `${number(value.value)} % (${value.count})` : '–';
    }
  }
  if (!body.rows.length) {
    const message = document.createElement('p'); message.textContent = t('Keine Messwerte für die gewählten Reihen in diesem Monat.');
    $('table-wrap').replaceChildren(message);
  } else $('table-wrap').replaceChildren(table);
}

function updateTableMonths() {
  const select = $('table-month'), old = select.value;
  const cursor = new Date(start), options = [];
  while (cursor.getTime() <= end) {
    options.unshift(new Option(cursor.toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }), cursor.toISOString().slice(0, 7)));
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  select.replaceChildren(...options);
  if (options.some(option => option.value === old)) select.value = old;
  if ($('chart-data').open) renderTable();
}

function updateFeed(feed, campaign) {
  const time = feed.fetchedAt && new Date(feed.fetchedAt).toLocaleString(locale, { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' });
  const warnings = { failed: t('Aktualisierung fehlgeschlagen'), overdue: t('Aktualisierung überfällig'), refreshing: t('Aktualisierung läuft') };
  const details = [warnings[feed.refreshStatus], time && msg`Letzter erfolgreicher Abruf ${time}`, feed.coverageDelayed && t('Umfrageabdeckung möglicherweise veraltet'), feed.cycleClosed && t('Abgeschlossener Wahlzyklus'), ['snapshot', 'cached'].includes(campaign?.mode) && t('Wahlkampf 2026 aus gespeichertem Quellenstand')];
  $('freshness').textContent = details.filter(Boolean).join(' · ');
  $('freshness').classList.toggle('feed-warning', feed.coverageDelayed || ['failed', 'overdue'].includes(feed.refreshStatus));
  $('freshness').hidden = false;
  $('updated').textContent = t('Umfragequellen werden alle 15 Minuten geprüft.');
}

function pollDataNote(note = '') {
  const campaign = ' Wahlkampf 2026:';
  const position = note.indexOf(campaign);
  return position < 0 ? t(note) : t(note.slice(0, position)) + t(note.slice(position));
}

function pollMeasurement(data) {
  if (language !== 'es' || data.country.id !== 'us') return t(data.measurementNote || '');
  const poll = data.latestPoll;
  const sample = poll.sample ? ` · n = ${poll.sample.toLocaleString(locale)}` : '';
  return `EE. UU. · Intención de voto en las elecciones al Congreso de 2026 para candidaturas demócratas o republicanas. Se muestran los porcentajes originales. Última encuesta: ${t(poll.population)}${sample}.`;
}

function showSpainElection(election) {
  const panel = $('spain-election');
  panel.hidden = !election;
  if (!election) { panel.replaceChildren(); return; }
  const link = document.createElement('a');
  link.href = election.sourceUrl; link.target = '_blank'; link.rel = 'noopener noreferrer';
  link.textContent = t('Amtliches Ergebnisportal ↗');
  const live = document.createElement('a');
  live.href = localizedPath('/wahlabend'); live.textContent = t('Zum Wahlabend');
  const statuses = { provisional: t('Vorläufiges Ergebnis im Diagramm'), final: t('Endergebnis im Diagramm') };
  panel.replaceChildren(msg`Congreso · Wahl am ${dateLabel(election.date)}${statuses[election.status] ? ` · ${statuses[election.status]}` : ''} · `, live, ' · ', link);
}
function tooltipTitle(text, position) {
  const tooltip = $('tooltip'); tooltip.replaceChildren();
  const title = document.createElement('strong'); title.textContent = text; tooltip.append(title);
  tooltip.hidden = false;
  tooltip.style.left = `${Math.max(48, Math.min(position + 60, $('chart-frame').clientWidth - Math.min(290, tooltip.offsetWidth) - 8))}px`;
  return tooltip;
}
function tooltipRow(container, series, value, detail, precision = 1, count) {
  const row = document.createElement('div'); row.className = 'tooltip-row';
  const label = document.createElement('span'); label.append(swatch(series.color), document.createTextNode(series.label));
  const result = document.createElement('b'); result.textContent = `${number(value, precision)} %${count ? ` · n=${count}` : ''}`; row.append(label, result); container.append(row);
  if (detail) { const note = document.createElement('small'); note.textContent = detail; container.append(note); }
}
function showElection(election, position) {
  const tooltip = tooltipTitle(`${t(election.label || 'Bundestagswahl')} · ${dateLabel(election.date)}`, position);
  for (const { party, value } of electionSeries(election)) {
    tooltipRow(tooltip, party, value, election.candidacies?.[party.id] ? msg`Kandidaturen: ${election.candidacies[party.id]}` : null, 2);
  }
  if (usesElectorate() && election.electorate?.partial) {
    const note = document.createElement('small');
    note.textContent = t('Bezugsgröße sind die ausgewerteten Wahlbezirke.');
    tooltip.append(note);
  }
}
function inspect(event) {
  if (!data) return;
  const rect = scroll.getBoundingClientRect();
  const position = event.clientX - rect.left;
  const time = start + (position + scroll.scrollLeft) / scale * DAY;
  // Only show the election tooltip over an actual, enlarged election marker.
  const target = event.target.closest?.('[data-election]');
  if (target) { const e = data.elections.find(e => e.date === target.dataset.election); showElection(e, position); return; }
  let day = new Date(Math.round(time / DAY) * DAY).toISOString().slice(0, 10);
  // Snap within a few pixels of a poll, without inventing values between polls.
  if (data.stateObservations) {
    let distance = 7;
    for (const p of data.stateObservations) {
      const pixels = Math.abs(Date.parse(p.date) - time) / DAY * scale;
      if (pixels < distance) { day = p.date; distance = pixels; }
    }
  }
  const point = (data.stateObservations ?? data.points).find(p => p.date === day);
  const tooltip = tooltipTitle(dateLabel(day), position); let rows = 0;
  if (point) for (const p of data.parties.filter(p => active.has(p.id))) {
    const value = point.values[p.id];
    if (value) { tooltipRow(tooltip, p, value.value, null, 1, value.count); rows++; }
  }
  for (const s of data.approval.filter(s => active.has(s.id))) {
    const p = s.points.find(p => p.date === day);
    if (p?.value !== null && p?.value !== undefined) {
      tooltipRow(tooltip, s, p.value, null, 1, p.count); rows++;
    }
  }
  if (!rows) { const note = document.createElement('small'); note.textContent = t('Keine Messwerte für diesen Tag.'); tooltip.append(note); }
  const crosshair = $('crosshair'); crosshair.setAttribute('x1', x(day)); crosshair.setAttribute('x2', x(day)); crosshair.setAttribute('visibility', 'visible');
}
scroll.addEventListener('scroll', () => {
  if (!data) return;
  updatePeriod(); hideTooltip();
  drawEventTrack();
  clearTimeout(scaleTimer);
  // Wait for scrolling to settle so the scale does not jump on every pixel.
  scaleTimer = setTimeout(() => updateScale(), 160);
}, { passive: true });
chart.addEventListener('pointermove', inspect);
chart.addEventListener('pointerleave', hideTooltip);
chart.addEventListener('click', inspect);
new ResizeObserver(() => {
  if (!data) return;
  const wasLatest = scroll.scrollLeft + scroll.clientWidth >= scroll.scrollWidth - 40;
  const firstDate = start + scroll.scrollLeft / scale * DAY;
  render(firstDate, wasLatest);
}).observe(scroll);

async function load(initial = true) {
  clearTimeout(refreshTimer);
  if (initial) { $('loading').hidden = false; $('loading').textContent = t('Die Umfragen werden geladen …'); }
  loadController?.abort();
  const controller = new AbortController(); loadController = controller;
  const region = selectedRegion, country = selectedCountry, key = selectionKey();
  try {
    const query = new URLSearchParams({ country, region, months });
    if (language === 'es') query.set('lang', language);
    if (selectedFrom) query.set('from', selectedFrom);
    const response = await fetch(`/api/data?${query}`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(60000)]) });
    const result = await response.json();
    if (controller.signal.aborted || country !== selectedCountry || region !== selectedRegion) return;
    if (response.status === 400 && !countryRegions.get(country).some(option => option.id === region)) {
      selectedRegion = countryRegions.get(country)[0].id;
      writeLocation(true); switchView(); return;
    }
    if (!response.ok) throw new Error(result.error || t('Die Daten sind derzeit nicht verfügbar.'));
    updateFeed(result.feed, result.campaign);
    if (result.feed.refreshStatus === 'refreshing') refreshTimer = setTimeout(() => { if (!document.hidden) void load(false); }, 5000);
    if (!initial && data?.fetchedAt === result.fetchedAt && JSON.stringify(data.elections) === JSON.stringify(result.elections) && data.campaign?.mode === result.campaign?.mode) {
      data.feed = result.feed; data.stale = result.stale;
      return;
    }
    const firstLoad = !data;
    data = language === 'es' ? {
      ...result,
      parties: result.parties.map(party => ({ ...party, label: t(party.label) })),
      approval: result.approval.map(series => ({ ...series, label: t(series.label) })),
    } : result;
    if (selectedFrom && selectedFrom !== data.window.from) { selectedFrom = data.window.from; writeLocation(true); }
    if (firstLoad) {
      active.clear();
      for (const id of selections.get(key) || data.parties.map(p => p.id)) active.add(id);
    }
    $('period-previous').disabled = data.window.from <= data.window.firstDate;
    $('period-next').disabled = data.window.from >= data.window.latestFrom;
    $('period-latest').disabled = !selectedFrom;
    if (data.regions) {
      countryRegions.set(country, data.regions);
      $('region').replaceChildren(...data.regions.map(r => { const option = document.createElement('option'); option.value = r.id; option.textContent = t(r.label); return option; }));
      $('region').value = region; $('region').disabled = false;
    }
    $('additional').hidden = !data.approval.length;
    $('source').href = data.sourceUrl; $('source').hidden = false;
    $('source').textContent = country === 'us' ? t('Silver Bulletin: Umfragen und Methodik ↗') : country === 'es' ? t('Umfragearchiv ansehen ↗') : t('Originaltabelle ansehen ↗');
    $('source-credits').replaceChildren(...(data.sources || []).map(source => {
      const link = document.createElement('a'); link.href = source.url; link.textContent = t(source.label);
      link.target = '_blank'; link.rel = 'noopener noreferrer'; return link;
    }));
    $('source-credits').hidden = !data.sources?.length;
    $('data-note').textContent = pollDataNote(data.dataNote); $('data-note').hidden = !data.dataNote;
    $('measurement-note').textContent = pollMeasurement(data); $('measurement-note').hidden = !data.measurementNote;
    if (country === 'de' && region !== 'bundestag') {
      $('subtitle').textContent = data.stateObservations
        ? t('Punkte zeigen den Tagesdurchschnitt der Umfragen. Bei mehr als 30 Tagen Abstand ist die Linie gestrichelt.')
        : t('Parteien und Zufriedenheit im gleitenden 7-Tage-Durchschnitt.');
    }
    $('axis-label').textContent = data.stateObservations ? t('Umfragewert in %') : data.axisLabel ? msg`7-Tage-Durchschnitt · ${t(data.axisLabel)}` : t('7-Tage-Durchschnitt in %');
    $('legend').setAttribute('aria-label', region === 'barcelona' ? t('Parteien und Antwortgruppen ein- und ausblenden') : t('Parteien ein- und ausblenden'));
    const latestParties = data.parties.filter(p => data.latestPoll?.values[p.id] > 0);
    const otherParties = data.parties.filter(p => !(data.latestPoll?.values[p.id] > 0));
    $('legend').style.setProperty('--party-columns', Math.max(1, Math.min(7, latestParties.length)));
    $('legend').classList.toggle('regional-legend', country === 'es' && region !== 'congreso');
    $('legend').replaceChildren(...latestParties.map(p => toggle(p)));
    $('other-parties').hidden = !otherParties.length;
    $('other-parties-legend').replaceChildren(...otherParties.map(p => toggle(p, false, true)));
    $('approval-legend').replaceChildren(...data.approval.map(p => toggle(p, true)));
    $('latest-poll').hidden = false;
    $('chart-data').hidden = false;
    $('status').textContent = msg`Letzte Einzelumfrage ${dateLabel(data.latestPollDate)}${data.dateBasis === 'fieldwork-end' ? t(' (Befragungsende)') : ''}${data.latestPoll ? ` · ${data.latestPoll.pollster}` : ''}${data.latestPoll?.sample ? ` · n=${data.latestPoll.sample.toLocaleString(locale)}` : ''}`;
    $('pollsters').textContent = data.pollsters?.length ? data.pollsters.join(' · ') : t('Die Liste der Umfrageinstitute wird aktualisiert …');
    showSpainElection(data.currentElection);
    $('loading').hidden = true;
    render(null, true);
    updateTableMonths();
    if (data.country.context !== false) void loadContext(data, () => ({ start, end, scale, width, scrollLeft: scroll.scrollLeft }));
  } catch (error) {
    if (controller.signal.aborted || country !== selectedCountry || region !== selectedRegion) return;
    if (!initial) { $('freshness').textContent = t('Aktualisierung fehlgeschlagen · zuletzt geladene Daten'); $('freshness').classList.add('feed-warning'); return; }
    $('status').textContent = t('Daten aktuell nicht erreichbar');
    $('loading').textContent = language === 'es' && error.name !== 'Error' ? t('Die Daten sind derzeit nicht verfügbar.') : error.message;
    const retry = document.createElement('button'); retry.className = 'error-retry'; retry.textContent = t('Erneut laden'); retry.addEventListener('click', () => void load()); $('loading').append(retry);
  }
}
function saveView() {
  if (!data) return;
  selections.set(selectionKey(), [...active]);
  views.set(selectionKey(), { months, from: selectedFrom });
  lastRegions.set(selectedCountry, selectedRegion);
}
function updateCountryText() {
  const germany = selectedCountry === 'de', usa = selectedCountry === 'us';
  $('page-title').textContent = usa ? t('USA: Umfragen und Prognosemärkte') : germany ? t('Umfragewerte Parteien und Regierung') : t('Umfragewerte Parteien');
  $('subtitle').textContent = usa ? t('Kongresswahl 2026 · Nationale Wahlabsichten und Polymarket zur Mehrheit in beiden Kammern.') : germany ? t('Parteien und Zufriedenheit im gleitenden 7-Tage-Durchschnitt.') : selectedRegion === 'barcelona' ? t('Direkte Wahlabsicht aller Befragten mit Wahlrecht im städtischen Barometer.') : t('Spanien · Parteien im gleitenden 7-Tage-Durchschnitt.');
  document.title = `${$('page-title').textContent} · ${usa ? t('USA') : germany ? t('Deutschland') : t('Spanien')}`;
  for (const section of document.querySelectorAll('[data-us-only]')) section.hidden = !usa;
  const localBanner = document.querySelector('.polling-banner:not([data-us-only])');
  if (localBanner) localBanner.hidden = usa;
  showMarkets(selectedCountry);
}
function switchView() {
  clearContext();
  loadController?.abort(); data = null; active.clear();
  renderElectionBasis();
  clearTimeout(scaleTimer); cancelAnimationFrame(scaleAnimation); curveLayer = null;
  chart.replaceChildren(); $('y-axis').replaceChildren(); $('legend').replaceChildren(); $('approval-legend').replaceChildren();
  $('other-parties').hidden = true; $('other-parties-legend').replaceChildren(); $('other-parties').open = false;
  $('latest-poll').hidden = true; $('chart-data').hidden = true; $('chart-data').open = false;
  $('table-wrap').replaceChildren(); $('table-month').replaceChildren();
  $('additional').hidden = true;
  $('source').hidden = true; $('source-credits').replaceChildren(); $('source-credits').hidden = true;
  $('data-note').hidden = true;
  $('measurement-note').hidden = true; $('axis-label').textContent = t('7-Tage-Durchschnitt in %');
  $('status').textContent = t('Umfragedaten werden geladen …'); $('period').textContent = '';
  $('freshness').hidden = true; showSpainElection(null);
  $('period-months').value = months;
  for (const id of ['period-previous', 'period-next', 'period-latest']) $(id).disabled = true;
  $('pollsters').textContent = t('Die Umfrageinstitute werden geladen …'); $('updated').textContent = t('Daten werden geladen …'); hideTooltip();
  updateCountryText();
  void load();
}

function writeLocation(replace = false) {
  const url = new URL(location.href);
  for (const [key, value] of [['country', selectedCountry], ['region', selectedRegion], ['months', months], ['from', selectedFrom]]) {
    if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
  }
  if (url.href !== location.href) history[replace ? 'replaceState' : 'pushState'](null, '', url);
  updateLanguageSwitch();
}

function populateRegions() {
  const regions = countryRegions.get(selectedCountry);
  const options = regions.map(r => new Option(r.label, r.id));
  if (!regions.some(r => r.id === selectedRegion)) options.push(new Option(t('Wahlgebiet wird geladen …'), selectedRegion));
  $('region').replaceChildren(...options);
  $('region').value = selectedRegion; $('region').disabled = false;
}

function readLocation() {
  const query = new URLSearchParams(location.search);
  const country = query.get('country');
  selectedCountry = countryRegions.has(country) ? country : language;
  const region = query.get('region');
  selectedRegion = /^[a-z-]+$/.test(region || '') ? region : countryRegions.get(selectedCountry)[0].id;
  months = ['3', '12', '60'].includes(query.get('months')) ? query.get('months') : '12';
  const from = query.get('from');
  selectedFrom = /^\d{4}-\d{2}-\d{2}$/.test(from || '') && Number.isFinite(Date.parse(from)) && new Date(from).toISOString().slice(0, 10) === from ? from : null;
  $('country').value = selectedCountry;
  updateLanguageSwitch();
  populateRegions(); switchView();
}

function switchRegion() {
  const saved = views.get(selectionKey());
  months = saved?.months || '12'; selectedFrom = saved?.from || null;
  writeLocation(); switchView();
}

function pagePeriod(offset) {
  const date = new Date(data.window.from);
  date.setUTCMonth(date.getUTCMonth() + offset);
  const month = date.toISOString().slice(0, 10);
  selectedFrom = month < data.window.latestFrom ? month : null;
  writeLocation(); void load();
}

$('region').addEventListener('change', () => {
  saveView(); selectedRegion = $('region').value; switchRegion();
});
$('country').addEventListener('change', () => {
  saveView(); selectedCountry = $('country').value;
  const regions = countryRegions.get(selectedCountry);
  selectedRegion = lastRegions.get(selectedCountry) || regions[0].id;
  populateRegions(); switchRegion();
});
$('period-months').addEventListener('change', event => { months = event.target.value; writeLocation(); void load(); });
$('period-previous').addEventListener('click', () => pagePeriod(-Number(months)));
$('period-next').addEventListener('click', () => pagePeriod(Number(months)));
$('period-latest').addEventListener('click', () => { selectedFrom = null; writeLocation(); void load(); });
$('chart-data').addEventListener('toggle', () => { if ($('chart-data').open) renderTable(); });
$('table-month').addEventListener('change', renderTable);
window.addEventListener('popstate', () => { saveView(); readLocation(); });
$('latest-poll').open = !window.matchMedia('(max-width: 600px)').matches;
readLocation();
setInterval(() => { if (!document.hidden && data) void load(false); }, 15 * 60 * 1000);

// Keep a homepage left open overnight in sync with the server's release time.
const homeElection = $('home-election');
if (homeElection) {
  const switchAt = Date.now() + Number(homeElection.dataset.switchDelay);
  let timer, currentMarkup, unbindBasis, pending = false;

  function bindHomeElection() {
    unbindBasis?.();
    const select = $('home-election-basis');
    if (!select) return;
    const renderRows = () => {
      homeElection.querySelector('[data-home-votes="valid"]').hidden = usesElectorate();
      homeElection.querySelector('[data-home-votes="electorate"]').hidden = !usesElectorate();
    };
    unbindBasis = bindElectionBasis(select, renderRows);
    renderRows();
  }

  async function refreshHomeElection() {
    clearTimeout(timer);
    if (pending || document.hidden || homeElection.querySelector('[data-final="true"]')) return;
    const wait = switchAt - Date.now();
    if (wait > 0) {
      timer = setTimeout(refreshHomeElection, wait);
      return;
    }
    pending = true;
    try {
      const response = await fetch(localizedPath('/wahlabend-kasten'), { signal: AbortSignal.timeout(10_000) });
      if (response.status === 200) {
        const markup = await response.text();
        if (markup !== currentMarkup) {
          const card = new DOMParser().parseFromString(markup, 'text/html').querySelector('.home-election-card');
          if (card) {
            homeElection.replaceChildren(card);
            currentMarkup = markup;
            bindHomeElection();
          }
        }
      }
    } catch {
      // Keep the last visible result and retry while the page is open.
    } finally {
      pending = false;
    }
    if (!homeElection.querySelector('[data-final="true"]')) timer = setTimeout(refreshHomeElection, 60_000);
  }

  document.addEventListener('visibilitychange', refreshHomeElection);
  bindHomeElection();
  void refreshHomeElection();
}

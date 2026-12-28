import { language, locale, msg, t } from './language.js';
import { projectSeats, coalition, currentSeats } from './seat-model.js';
import { EVENT_CATEGORIES as category, filterEvents, clusterEvents } from './event-data.js';
const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
const date = value => new Date(value).toLocaleDateString(locale, { timeZone: 'UTC' });
const percent = value => value.toLocaleString(locale, { maximumFractionDigits: 1 }) + ' %';
const palette = ['#408fca', '#ba6b9e', '#d79535', '#5a9b78', '#9982cf', '#ca665d', '#72a6aa', '#807866'];
let context, poll, timeline, key, controller, result, topicSet = new Set(), chosen = new Set(), exceptions = new Set();
function node(tag, text, cls) { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }
function svg(tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; return e; }
function links(container, sources) { container.replaceChildren(...sources.map(s => { const a = node('a', t(s.title)); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; })); }
function button(label, pressed, color, action) {
  const b = node('button', label, 'context-toggle'); b.type = 'button'; b.setAttribute('aria-pressed', String(pressed));
  if (color) { const i = node('i', undefined, 'swatch'); i.style.background = color; b.prepend(i); }
  b.addEventListener('click', action); return b;
}
function showCompassLink(visible) {
  const nav = document.querySelector('.section-links');
  if (!nav) return;
  let link = nav.querySelector('a[href="/parteienkompass"]');
  if (!link && visible) {
    link = node('a', language === 'es' ? 'Afinidad (DE)' : 'Parteienkompass');
    link.href = '/parteienkompass';
    link.hreflang = 'de';
    nav.append(link);
  }
  if (link) link.hidden = !visible;
}
export function clearContext() {
  showCompassLink(false);
  controller?.abort(); context = null; poll = null;
  for (const id of ['hemicycle', 'seat-parties', 'seat-exceptions', 'seat-sources', 'topic-ranking', 'topic-toggles', 'topic-chart', 'event-list', 'event-detail']) $(id).replaceChildren();
  $('event-track').hidden = true; $('seat-basis').textContent = t('Warte auf Umfragedaten …'); $('seat-warning').textContent = '';
  $('coalition-result').textContent = ''; $('seat-threshold').textContent = ''; $('coalition-progress').hidden = true;
  for (const id of ['topic-series', 'topic-question', 'topic-method', 'topic-fieldwork', 'topic-updated', 'topic-scope', 'topic-selection']) $(id).textContent = '';
  $('topic-sources').replaceChildren(); $('topic-wave').replaceChildren(); $('event-count').textContent = ''; $('event-detail').hidden = true;
}
export async function loadContext(data, getTimeline) {
  showCompassLink(data.country.id === "de");
  controller?.abort(); const current = new AbortController(); controller = current;
  const nextKey = `${data.country.id}:${data.region.id}`;
  if (nextKey !== key) { chosen.clear(); exceptions.clear(); topicSet.clear(); $('seat-mode').value = 'poll'; $('event-region').value = 'current'; key = nextKey; }
  poll = data; timeline = getTimeline;
  try {
    const response = await fetch(`/api/context?country=${data.country.id}&region=${data.region.id}&lang=${language}`, { signal: current.signal });
    if (!response.ok) throw new Error(t('Zusatzdaten derzeit nicht verfügbar'));
    const loaded = await response.json(); if (current.signal.aborted) return;
    context = loaded; renderSeats(); renderTopics(true); renderEvents();
  } catch (error) { if (!current.signal.aborted) { $('seat-warning').textContent = language === 'es' ? t('Zusatzdaten derzeit nicht verfügbar') : error.message; $('topic-updated').textContent = t('Themen und Chronik konnten nicht geladen werden.'); } }
}
function renderSeats() {
  if (!context || !poll) return;
  const rule = context.rule, mode = $('seat-mode').value;
  const actual = mode === 'actual', snapshot = context.actualSeats;
  result = actual ? currentSeats(snapshot) : projectSeats(poll, rule, mode, [...exceptions]);
  $('seat-title').textContent = actual ? t('Reale Sitzverteilung und rechnerische Mehrheiten') : t('Sitzmodell und rechnerische Mehrheiten');
  $('seat-selection-label').textContent = actual ? t('Wähle Fraktionen/Gruppen für eine gemeinsame Sitzzahl:') : t('Wähle Parteien für eine gemeinsame Sitzzahl:');
  $('hemicycle').setAttribute('aria-label', actual ? t('Reale Sitzverteilung nach Fraktionen und Gruppen') : t('Sitze im bedingten Modell'));
  const basis = actual ? '' : mode === 'poll' ? msg`Einzelumfrage: ${date(poll.latestPoll.date)} · ${poll.latestPoll.pollster}${poll.latestPoll.fieldwork ? t(' · Feldzeit ') + poll.latestPoll.fieldwork : poll.dateBasis === 'fieldwork-end' ? t(' · Datum: Befragungsende') : t(' · Datum der Quelle; Feldzeit nicht verfügbar')}` : msg`7-Tage-Durchschnitt am ${date((poll.currentPoint || poll.points.at(-1)).date)} · alle vorhandenen Institute; fehlende Parteiwert-Fenster ausgelassen`;
  $('seat-basis').textContent = `${t(rule.title)} · ${basis}${poll.stale ? t(' · Umfragedaten veraltet') : ''}`;
  $('seat-warning').textContent = result.status === 'gap' ? t(result.reason) : Array.isArray(rule.assumptions) ? rule.assumptions.map(t).join(' ') : t(rule.assumptions);
  links($('seat-sources'), rule.sources); $('seat-sources').append(node('span', msg`Regelstand geprüft: ${date(rule.checkedAt)}`));
  if (actual) {
    $('seat-basis').textContent = snapshot ? msg`${t(snapshot.title)} · ${t(snapshot.legislature)} · ${t(snapshot.qualification || 'Reale Mandate')} · Stand ${date(snapshot.asOf || snapshot.checkedAt)} · Quellen geprüft am ${date(snapshot.checkedAt)}` : t('Reale Sitzverteilung');
    $('seat-warning').textContent = result.status === 'gap' ? t(result.reason) : t(snapshot.note) + (result.stale ? t(' Der Datenstand wurde seit mehr als 30 Tagen nicht erneut geprüft.') : '');
    links($('seat-sources'), snapshot?.sources || []);
    if (snapshot?.historical) $('hemicycle').setAttribute('aria-label', t('Letzte vollständige Sitzverteilung vor der Auflösung'));
  }
  const exceptionsOpen = $('seat-exceptions').querySelector('details')?.open;
  $('hemicycle').replaceChildren(); $('seat-parties').replaceChildren(); $('seat-exceptions').replaceChildren();
  const layout = document.querySelector('.seat-layout'); layout.hidden = result.status === 'gap';
  if (result.status === 'gap') return;
  if (result.missing?.length) $('seat-warning').append(document.createTextNode(t(' Nicht ausgewiesen und im Modell ausgeschlossen: ') + result.missing.join(', ') + '.'));
  if (!actual && result.total !== result.baseTotal) $('seat-warning').append(document.createTextNode(msg` Mehrheitsgarantie: ${result.total - result.baseTotal} zusätzliche Sitze gegenüber der regulären Größe.`));
  if (result.tied) $('seat-warning').append(document.createTextNode(t(' Ein Sitzgleichstand wurde für das Szenario stabil nach Stimmenzahl/ID aufgelöst; gesetzliche Losentscheidungen können abweichen.')));
  if (!actual && (rule.type === 'bundestag' || rule.directException)) {
    const count = rule.directException || 3;
    const wrap = node('details'); wrap.open = Boolean(exceptionsOpen); wrap.append(node('summary', msg`Annahmen zur Grundmandatsklausel (mindestens ${count} gewonnene Wahlkreise)`));
    for (const p of result.rows.filter(p => p.value < rule.threshold && p.value > 0 && !rule.exceptions?.includes(p.id))) {
      const label = node('label'), input = node('input'); input.type = 'checkbox'; input.checked = exceptions.has(p.id);
      input.setAttribute('aria-label', msg`${t(p.label)}: ${count} Wahlkreise annehmen`);
      input.addEventListener('change', () => { input.checked ? exceptions.add(p.id) : exceptions.delete(p.id); renderSeats(); }); label.append(input, document.createTextNode(t(p.label))); wrap.append(label);
    }
    $('seat-exceptions').append(wrap);
  }
  $('seat-threshold').textContent = msg`Absolute rechnerische Mehrheit: ${result.majority} von ${result.total} Sitzen`;
  for (const p of result.rows) $('seat-parties').append(button(msg`${t(p.label)}: ${p.seats} Sitze`, chosen.has(p.id), p.color, () => { chosen.has(p.id) ? chosen.delete(p.id) : chosen.add(p.id); renderSeats(); }));
  const positions = [], rings = result.total > 200 ? 9 : result.total > 80 ? 6 : 3;
  const radii = Array.from({ length: rings }, (_, i) => 100 + i * 100 / (rings - 1));
  let remaining = result.total;
  radii.forEach((r, i) => { const n = i === rings - 1 ? remaining : Math.floor(result.total * r / radii.reduce((a, b) => a + b, 0)); remaining -= n;
    for (let j = 0; j < n; j++) { const angle = Math.PI - Math.PI * (j + .5) / n; positions.push({ angle, x: 230 + r * Math.cos(angle), y: 215 - r * Math.sin(angle) }); }
  });
  positions.sort((a, b) => b.angle - a.angle); let index = 0;
  for (const p of result.rows) for (let i = 0; i < p.seats; i++) {
    const pos = positions[index++], dot = svg('circle', { cx: pos.x, cy: pos.y, r: result.total > 200 ? 3.4 : result.total > 80 ? 5 : 7, fill: p.color, opacity: chosen.size && !chosen.has(p.id) ? '.25' : '1', 'data-seat-party': p.id });
    dot.append(svg('title', {}, `${t(p.label)}: ${p.seats} ${actual ? t('reale Sitze') : t('Modellsitze')}`)); $('hemicycle').append(dot);
  }
  $('hemicycle').append(svg('line', { x1: 230, x2: 230, y1: 9, y2: 83, stroke: 'var(--text)', 'stroke-dasharray': '3 3' }), svg('text', { x: 230, y: 160, 'text-anchor': 'middle', style: 'font-size:20px;font-weight:700;fill:var(--text)' }, msg`${result.total} Sitze`), svg('text', { x: 230, y: 185, 'text-anchor': 'middle' }, msg`Mehrheit ab ${result.majority}`));
  const sum = coalition(result, [...chosen]);
  const majority = sum.majority ? t('rechnerische Mehrheit') : msg`keine Mehrheit; es fehlen ${sum.needed} Sitze`;
  $('coalition-result').textContent = chosen.size ? msg`${sum.seats} Sitze · ${majority}. Keine Aussage über politische Koalitionsbereitschaft.` : actual ? t('Wähle eine oder mehrere Fraktionen/Gruppen.') : t('Wähle eine oder mehrere Parteien.');
  $('coalition-progress').hidden = false; $('coalition-progress').max = result.total; $('coalition-progress').value = sum.seats;
}
const series = () => context?.topics.series[0];
function renderTopics(initial = false) {
  const s = series(); if (!s) { $('topic-updated').textContent = t('Keine vergleichbare Themenreihe importiert.'); return; }
  const observations = s.observations;
  if (initial) {
    $('topic-wave').replaceChildren(...observations.map(o => { const option = node('option', date(o.date)); option.value = o.id; return option; })); $('topic-wave').value = observations.at(-1).id;
  }
  const observation = observations.find(o => o.id === $('topic-wave').value) || observations.at(-1);
  const ranking = Object.entries(observation.values).filter(([, v]) => v !== null).sort((a, b) => b[1] - a[1]);
  if (!topicSet.size && initial) topicSet = new Set(ranking.slice(0, 4).map(([label]) => label));
  $('topic-scope').textContent = t(context.topics.scopeNote); $('topic-series').textContent = t(s.label);
  $('topic-question').textContent = t('Fragewortlaut: „') + t(s.question) + (language === 'es' ? '»' : '“'); $('topic-method').textContent = `${t(s.population)}. ${t(s.measurement)}`;
  $('topic-fieldwork').textContent = msg`Datierung: ${t(s.dateBasis)}. Feldzeit: ${observation.fieldwork ? date(observation.fieldwork.start) + ' – ' + date(observation.fieldwork.end) : t('in der Langzeitdatei nicht angegeben; Quellendatum ') + date(observation.date)}.`;
  links($('topic-sources'), [{ title: t('Originalergebnisse der Erhebung'), url: observation.url }, { title: t('Frage und Methodik'), url: s.questionUrl }]);
  const spanish = s.id === 'cis';
  const comparisonLabel = spanish
    ? (language === 'es' ? 'Comparar programas de 2026 por tema' : 'Wahlprogramme 2026 vergleichen (Spanisch)')
    : (language === 'es' ? 'Comparar programas de 2025 (en alemán)' : 'Wahlprogramme 2025 nach Themen vergleichen');
  if (s.id === 'fgw' || spanish) {
    const compare = node('a', comparisonLabel);
    compare.href = spanish ? '/comparador' : '/themenvergleich';
    compare.hreflang = spanish ? 'es' : 'de';
    $('topic-sources').append(compare);
    if (s.id === 'fgw') {
      const compass = node('a', language === 'es' ? 'Partidos y afinidad (en alemán)' : 'Parteienkompass starten');
      compass.href = '/parteienkompass';
      compass.hreflang = 'de';
      $('topic-sources').append(' · ', compass);
    }
  }
  $('topic-ranking').replaceChildren(...ranking.map(([label, v]) => {
    const li = node('li');
    const href = s.id === 'fgw' ? '/themenvergleich?thema=' + encodeURIComponent(label) : context.topics.comparisonLinks?.[label];
    const title = node(href ? 'a' : 'span', t(label));
    if (href) {
      title.href = href;
      title.hreflang = spanish ? 'es' : 'de';
      title.title = comparisonLabel;
    }
    li.append(title, node('strong', percent(v)));
    return li;
  }));
  $('topic-updated').textContent = msg`Daten geprüft/importiert: ${date(context.topics.checkedAt)}. ${t(context.topics.updatePolicy)} Importiert: ${observations.length} Erhebungen. Frühere oder weitere Erhebungen können ergänzt werden.`;
  $('topic-toggles').replaceChildren(...s.topics.map((label, i) => button(t(label), topicSet.has(label), palette[i % palette.length], () => { topicSet.has(label) ? topicSet.delete(label) : topicSet.add(label); renderTopics(); })));
  drawTopics();
}
function drawTopics() {
  const s = series(); if (!s) return;
  const until = new Date(s.observations.at(-1).date), cutoff = new Date(until); cutoff.setUTCMonth(cutoff.getUTCMonth() - 24);
  const observations = s.observations.filter(o => $('topic-period').value === 'all' || new Date(o.date) >= cutoff);
  const frame = $('topic-chart'); frame.replaceChildren();
  if (!topicSet.size) { $('topic-selection').textContent = t('Wähle Themen für den Verlauf.'); return; }
  const first = new Date(observations[0].date).getTime(), last = new Date(observations.at(-1).date).getTime();
  const x = day => 45 + (new Date(day).getTime() - first) / Math.max(1, last - first) * 720;
  const max = Math.max(10, ...observations.flatMap(o => [...topicSet].map(t => o.values[t] ?? 0)));
  const top = Math.min(100, Math.ceil((max + 2) / 10) * 10), y = value => 265 - value / top * 240;
  for (let v = 0; v <= top; v += top / 5) frame.append(svg('line', { x1: 45, x2: 765, y1: y(v), y2: y(v), stroke: 'var(--grid)' }), svg('text', { x: 36, y: y(v) + 4, 'text-anchor': 'end' }, Math.round(v) + '%'));
  for (const [i, topic] of s.topics.entries()) if (topicSet.has(topic)) {
    let path = '', connected = false;
    for (const obs of observations) {
      const value = obs.values[topic];
      if (value === undefined || value === null) { connected = false; continue; }
      path += `${connected ? 'L' : 'M'}${x(obs.date)},${y(value)}`; connected = true;
      const circle = svg('circle', { cx: x(obs.date), cy: y(value), r: 4, fill: palette[i % palette.length], tabindex: 0, 'data-topic': topic, 'aria-label': `${t(topic)}, ${date(obs.date)}: ${percent(value)}` });
      circle.append(svg('title', {}, `${t(topic)} · ${date(obs.date)} · ${percent(value)}`));
      for (const event of ['focus', 'pointerenter', 'click']) circle.addEventListener(event, () => { $('topic-selection').textContent = `${t(topic)} · ${date(obs.date)} · ${percent(value)}${obs.fieldwork ? t(' · Feldzeit ') + date(obs.fieldwork.start) + ' – ' + date(obs.fieldwork.end) : ''}`; });
      frame.append(circle);
    }
    frame.prepend(svg('path', { d: path, fill: 'none', stroke: palette[i % palette.length], 'stroke-width': 2, 'data-topic-line': topic }));
  }
  for (const [day, pos, anchor] of [[observations[0].date, 45, 'start'], [observations.at(-1).date, 765, 'end']]) frame.append(svg('text', { x: pos, y: 290, 'text-anchor': anchor }, date(day)));
  $('topic-selection').textContent = msg`${observations.length} Erhebungen im dargestellten Zeitraum. Punkte zeigen die tatsächlich erhobenen Werte.`;
}
function eventFilter(withDates = true) {
  return { country: poll.country.id, region: poll.region.id, filterRegion: $('event-region').value,
    category: $('event-category').value, ...(withDates ? { start: poll.window.from, end: poll.window.to < poll.window.lastDate ? poll.window.to : poll.window.lastDate } : {}) };
}
function filteredEvents() { return filterEvents(context?.events || [], eventFilter()); }
const eventDate = event => date(event.date) + (event.endDate && event.endDate !== event.date ? ' – ' + date(event.endDate) : '');
function eventArea(event) {
  if (event.country === 'all') return t('International');
  if (event.regions.includes('all')) return t(poll.country.label) + t(' · landesweiter Kontext');
  return event.regions.map(id => t(poll.regions.find(r => r.id === id)?.label || id)).join(', ');
}
function eventCard(event) {
  const article = node('article'); article.append(node('strong', `${eventDate(event)} · ${event.title}`), node('p', `${t(category[event.category])} · ${eventArea(event)}` , 'context-note'), node('p', event.description));
  if (event.quote) {
    const quote = node('blockquote', language === 'es' ? `«${event.quote}» — ${event.speaker}` : `„${event.quote}“ — ${event.speaker}`);
    if (event.quoteTranslation) {
      quote.lang = 'de';
      const original = node('details');
      original.append(node('summary', 'Cita original'), quote);
      article.append(node('blockquote', `«${event.quoteTranslation}» — ${event.speaker}`), original);
    } else {
      article.append(quote);
    }
    article.append(node('p', t('Anlass: ') + event.occasion));
  }
  if (event.statementFormat === 'summary') article.append(node('p', msg`Sinngemäße Zusammenfassung · ${event.speaker} · Anlass: ${event.occasion}`, 'context-note'));
  const sources = node('div', undefined, 'context-sources'); links(sources, [event.source]); article.append(sources, node('small', msg`Beleg geprüft: ${date(event.verifiedAt)}`)); return article;
}
function renderEvents() {
  if (!context || !poll) return;
  const selected = $('event-region').value;
  $('event-region').replaceChildren(node('option', t('Zum ausgewählten Wahlgebiet')), node('option', t('Alle Regionen des Landes')), ...poll.regions.map(r => { const opt = node('option', t(r.label)); opt.value = r.id; return opt; }));
  $('event-region').options[0].value = 'current'; $('event-region').options[1].value = 'all'; $('event-region').value = selected || 'current';
  const events = filteredEvents(); $('event-list').replaceChildren(...[...events].reverse().map(e => { const li = node('li'); li.append(eventCard(e)); return li; }));
  const outside = filterEvents(context.events, eventFilter(false)).length - events.length;
  const range = eventFilter();
  $('event-count').textContent = msg`${events.length} ${events.length === 1 ? t('Ereignis') : t('Ereignisse')} von ${date(range.start)} bis ${date(range.end)}.${outside === 1 ? t(' 1 passender Eintrag liegt außerhalb dieses Zeitraums.') : outside > 1 ? msg` ${outside} passende Einträge liegen außerhalb dieses Zeitraums.` : ''}`;
  $('event-detail').hidden = true; drawEventTrack();
}
export function drawEventTrack() {
  if (!context || !poll || !timeline) return;
  const show = $('events-visible').checked; $('event-track').hidden = !show; if (!show) return;
  const view = timeline(); if (!Number.isFinite(view.start)) return;
  const inner = $('event-track-inner'); inner.style.width = view.width + 'px'; inner.style.transform = `translateX(${-view.scrollLeft}px)`; inner.replaceChildren();
  for (const group of clusterEvents(filteredEvents(), view)) {
    const b = node('button', group.length === 1 ? '◆' : String(group.length), 'event-marker'); b.type = 'button'; b.style.left = group[0].position + 'px';
    b.setAttribute('aria-label', group.map(({ event }) => eventDate(event) + ' ' + event.title).join('; ')); b.title = b.getAttribute('aria-label'); b.dataset.event = group[0].event.id;
    b.addEventListener('click', () => { $('event-detail').replaceChildren(...group.map(({ event }) => eventCard(event))); $('event-detail').hidden = false; $('event-detail').scrollIntoView({ block: 'nearest', behavior: 'auto' }); }); inner.append(b);
  }
}
$('seat-mode').addEventListener('change', () => { chosen.clear(); renderSeats(); });
$('topic-wave').addEventListener('change', () => renderTopics()); $('topic-period').addEventListener('change', drawTopics);
for (const id of ['event-region', 'event-category']) $(id).addEventListener('change', renderEvents);
$('events-visible').addEventListener('change', drawEventTrack);

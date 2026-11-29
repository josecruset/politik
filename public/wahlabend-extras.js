const $ = id => document.getElementById(id);
const madrid = 'Europe/Madrid';
const clock = new Intl.DateTimeFormat('de-DE', { timeZone: madrid, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const number = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
const signed = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
const pct = value => value == null ? '–' : number.format(value) + ' %';
const displayTime = value => clock.format(new Date(value)) + ' Uhr (Madrid)';
const officialUrl = 'https://resultados.29neleccionesgenerales.com/';
const towns = new Map([...$('municipality-picker').options].filter(option => option.value).map(option => [option.value, option.textContent]));
const turnoutScope = $('turnout-scope');
const shareScope = $('share-scope');
for (const select of [turnoutScope, shareScope]) {
  for (const [code, label] of towns) select.add(new Option(label, code));
}
const requestedTown = new URLSearchParams(location.search).get('gemeinde');
let selected = towns.has(requestedTown) ? requestedTown : '';
let national, pendingMunicipality;
const local = new Map();

function row(label, values) {
  const record = document.createElement('tr');
  const heading = document.createElement('th');
  heading.scope = 'row';
  heading.textContent = label;
  record.append(heading);
  for (const value of values) {
    const cell = document.createElement('td');
    cell.textContent = value;
    record.append(cell);
  }
  return record;
}

function updateTurnout(result) {
  const rows = result?.rows ?? ['14:00', '18:00'].map(label => ({ label }));
  $('turnout-rows').replaceChildren(...rows.map(item => row(item.label + ' Uhr', [
    pct(item.current), pct(item.previous), item.difference == null ? '–' : signed.format(item.difference) + ' Pp.',
  ])));
  const available = rows.filter(item => item.current != null).length;
  $('turnout-status').textContent = available === 2 ? 'Verglichen werden die gemeldeten Zwischenstände zur gleichen Uhrzeit.'
    : available === 1 ? 'Der fehlende Zwischenstand wird ergänzt, sobald bestätigte Zahlen vorliegen.'
    : selected && result ? 'Für 2026 liegen hier noch keine geprüften Zahlen zu dieser Gemeinde vor.'
    : result ? 'Für 2026 ist hier noch kein geprüfter Zwischenstand verfügbar.' : 'Beteiligungsdaten werden geladen …';
  const latest = rows.findLast(item => item.sourceUrl);
  $('turnout-official').href = latest?.sourceUrl ?? result?.officialUrl ?? officialUrl;
  $('turnout-official').textContent = latest ? 'Quelle zum aktuellen Zwischenstand' : 'Amtliches Wahlportal';
  $('turnout-history-source').hidden = !result?.historicalUrl;
  if (result?.historicalUrl) $('turnout-history-link').href = result.historicalUrl;
}

function updateCloseSeats(result) {
  const places = result?.closeSeats ?? [];
  $('close-seats-data').hidden = !places.length;
  if (!places.length) {
    $('close-seats-status').textContent = 'Die Liste erscheint, sobald geprüfte Stimmen- und Sitzzahlen je Wahlkreis vorliegen.';
    return;
  }
  const phase = result.status === 'final' ? 'Amtliches Endergebnis' : 'Momentaufnahme der Auszählung';
  const counted = result.counted == null ? '' : ' · ' + pct(result.counted) + ' landesweit ausgezählt';
  $('close-seats-status').textContent = phase + counted + ' · ' + displayTime(result.time);
  $('close-seats-rows').replaceChildren(...places.map(place => row(
    place.district + (place.counted == null ? '' : ' · ' + pct(place.counted) + ' ausgezählt'),
    [place.winner, place.runnerUp, number.format(place.extraVotes)],
  )));
}

function list(id, labels, empty) {
  $(id).replaceChildren(...(labels.length ? labels : [empty]).map(label => {
    const item = document.createElement('li');
    item.textContent = label;
    return item;
  }));
}

function updateAnalysis(result, analysis) {
  $('analysis-data').hidden = !analysis;
  if (!analysis) {
    $('analysis-status').textContent = 'Die Einordnung erscheint, sobald alle 350 Sitze im Congreso ausgewiesen sind.';
    return;
  }
  const phase = result.status === 'final' ? 'Amtliches Endergebnis' : 'Vorläufige Sitzverteilung';
  $('analysis-status').textContent = phase + ' · ' + displayTime(result.time);
  const change = party => party.party + ': ' + signed.format(party.difference) + ' (' + party.before + ' → ' + party.after + ')';
  list('analysis-gains', analysis.gains.map(change), 'Keine Gewinne bei vergleichbaren Listen.');
  list('analysis-losses', analysis.losses.map(change), 'Keine Verluste bei vergleichbaren Listen.');
  list('analysis-majorities', analysis.majorities.map(group => group.parties.join(' + ') + ': ' + group.seats + ' Sitze'), 'Keine Mehrheit mit bis zu drei Parteien.');
  $('analysis-more').textContent = analysis.majorityCount > analysis.majorities.length
    ? 'Die ersten ' + analysis.majorities.length + ' von ' + analysis.majorityCount + ' Mehrheiten aus bis zu drei Parteien.'
    : 'Einzelparteien und Mehrheiten aus bis zu drei Parteien, bei denen keine davon entbehrlich ist.';
}

function selectedData() {
  return selected ? local.get(selected) : national;
}

function shareCard() {
  const data = selectedData();
  const result = data?.result;
  const last = data?.turnout?.rows.findLast(item => item.current != null);
  const label = towns.get(selected) ?? 'Ganz Spanien';
  const url = new URL('/wahlabend', location.origin);
  if (selected) url.searchParams.set('gemeinde', selected);
  url.hash = 'ergebnis-teilen';
  if (result) {
    const leaders = selected
      ? result.leaders.map(party => party.label + ' ' + pct(party.pct))
      : result.seats.slice(0, 3).map(party => party.label + ' ' + party.seats + ' Sitze');
    const votes = selected || leaders.length ? leaders.join(' · ') : 'Sitzzahlen noch nicht vollständig ausgewiesen';
    const counted = result.counted == null ? '' : pct(result.counted) + ' ausgezählt · ';
    const phase = result.status === 'final' ? 'Amtliches Endergebnis' : 'Vorläufig';
    return { label, summary: counted + votes + ' · ' + phase, time: displayTime(result.time), source: result.sourceUrl, url };
  }
  if (last) {
    const difference = last.difference == null ? '' : ' (' + signed.format(last.difference) + ' Pp. gegenüber 2023)';
    return { label, summary: 'Wahlbeteiligung um ' + last.label + ' Uhr: ' + pct(last.current) + difference,
      time: 'Veröffentlicht: ' + displayTime(last.time), source: last.sourceUrl, url };
  }
  const source = selected ? 'https://generales29n.com/embed/v1/municipio/?ine=' + selected + '&lang=de' : officialUrl;
  return { label, summary: selected ? 'Für 2026 sind hier noch keine geprüften Zahlen verfügbar. Der Link führt zur Ergebnisansicht dieser Gemeinde.'
    : 'Amtliche Zahlen werden ergänzt, sobald sie verfügbar sind.', time: '', source, url };
}

function renderShare() {
  const card = shareCard();
  $('share-name').textContent = card.label;
  $('share-summary').textContent = card.summary;
  $('share-time').textContent = card.time;
  $('share-time').hidden = !card.time;
  $('share-source').href = card.source;
  $('share-source').textContent = card.time ? 'Quelle öffnen' : 'Ergebnisansicht öffnen';
}

function renderSelected() {
  updateTurnout(selectedData()?.turnout);
  renderShare();
}

export function renderElectionExtras(data) {
  national = data;
  if (!selected) renderSelected();
  updateCloseSeats(data.result);
  updateAnalysis(data.result, data.analysis);
}

export async function refreshSelectedMunicipality() {
  const code = selected;
  if (document.hidden || !code || pendingMunicipality === code) return;
  pendingMunicipality = code;
  try {
    const response = await fetch('/api/wahlabend/municipality?code=' + code, { cache: 'no-store', signal: AbortSignal.timeout(18_000) });
    if (!response.ok) throw new Error('Gemeindedaten nicht verfügbar');
    const data = await response.json();
    if (data.code !== code) return;
    local.set(code, data);
    if (selected === code) renderSelected();
  } catch {
    if (selected === code && !local.has(code)) $('turnout-status').textContent = 'Gemeindedaten vorübergehend nicht erreichbar.';
  } finally {
    if (pendingMunicipality === code) pendingMunicipality = undefined;
  }
}

function select(scope) {
  selected = towns.has(scope) ? scope : '';
  for (const field of [turnoutScope, shareScope]) field.value = selected;
  $('share-status').textContent = '';
  $('share-fallback').hidden = true;
  renderSelected();
  void refreshSelectedMunicipality();
}

const shareText = card => ['Wahlabend 29N · ' + card.label, card.summary, card.time, 'Quelle: ' + card.source].filter(Boolean).join('\n');

$('copy-election').addEventListener('click', async () => {
  const card = shareCard();
  const text = shareText(card) + '\n' + card.url.href;
  try {
    await navigator.clipboard.writeText(text);
    $('share-status').textContent = 'Text und Link kopiert.';
    $('share-fallback').hidden = true;
  } catch {
    const field = $('share-fallback');
    field.value = text;
    field.hidden = false;
    field.focus();
    field.select();
    $('share-status').textContent = 'Der Text kann jetzt manuell kopiert werden.';
  }
});
const share = $('share-election');
share.hidden = typeof navigator.share !== 'function';
share.addEventListener('click', async () => {
  const card = shareCard();
  try {
    await navigator.share({ title: 'Wahlabend 29N · ' + card.label, text: shareText(card), url: card.url.href });
  } catch (error) {
    if (error.name !== 'AbortError') $('share-status').textContent = 'Teilen nicht verfügbar. Text und Link lassen sich kopieren.';
  }
});
for (const field of [turnoutScope, shareScope]) field.addEventListener('change', () => select(field.value));
select(selected);

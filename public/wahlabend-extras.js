import { language, locale, localizedPath, t } from './language.js';
import { bindElectionBasis, usesElectorate } from './election-basis.js';
import { nonVoterParty, sharesWithNonVoters } from './election-shares.js';
const $ = id => document.getElementById(id);
const madrid = 'Europe/Madrid';
const clock = new Intl.DateTimeFormat(locale, { timeZone: madrid, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
const signed = new Intl.NumberFormat(locale, { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
const pct = value => value == null ? '–' : number.format(value) + ' %';
const displayTime = value => clock.format(new Date(value)) + t(' Uhr (Madrid)');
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
  $('turnout-rows').replaceChildren(...rows.map(item => row(item.label + t(' Uhr'), [
    pct(item.current), pct(item.previous), item.difference == null ? '–' : signed.format(item.difference) + t(' Pp.'),
  ])));
  const available = rows.filter(item => item.current != null).length;
  $('turnout-status').textContent = available === 2 ? t('Verglichen werden die gemeldeten Zwischenstände zur gleichen Uhrzeit.')
    : available === 1 ? t('Der fehlende Zwischenstand wird ergänzt, sobald bestätigte Zahlen vorliegen.')
    : selected && result ? t('Für 2026 liegen hier noch keine geprüften Zahlen zu dieser Gemeinde vor.')
    : result ? t('Für 2026 ist hier noch kein geprüfter Zwischenstand verfügbar.') : t('Beteiligungsdaten werden geladen …');
  const latest = rows.findLast(item => item.sourceUrl);
  $('turnout-official').href = latest?.sourceUrl ?? result?.officialUrl ?? officialUrl;
  $('turnout-official').textContent = latest ? t('Quelle zum aktuellen Zwischenstand') : t('Amtliches Wahlportal');
  $('turnout-history-source').hidden = !result?.historicalUrl;
  if (result?.historicalUrl) $('turnout-history-link').href = result.historicalUrl;
}

function updateCloseSeats(result) {
  const places = result?.closeSeats ?? [];
  $('close-seats-data').hidden = !places.length;
  if (!places.length) {
    $('close-seats-status').textContent = t('Die Liste erscheint, sobald geprüfte Stimmen- und Sitzzahlen je Wahlkreis vorliegen.');
    return;
  }
  const phase = result.status === 'final' ? t('Amtliches Endergebnis') : t('Momentaufnahme der Auszählung');
  const counted = result.counted == null ? '' : ' · ' + pct(result.counted) + t(' landesweit ausgezählt');
  $('close-seats-status').textContent = phase + counted + ' · ' + displayTime(result.time);
  $('close-seats-rows').replaceChildren(...places.map(place => row(
    place.district + (place.counted == null ? '' : ' · ' + pct(place.counted) + t(' ausgezählt')),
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
    $('analysis-status').textContent = t('Die Einordnung erscheint, sobald alle 350 Sitze im Congreso ausgewiesen sind.');
    return;
  }
  const phase = result.status === 'final' ? t('Amtliches Endergebnis') : t('Vorläufige Sitzverteilung');
  $('analysis-status').textContent = phase + ' · ' + displayTime(result.time);
  const change = party => party.party + ': ' + signed.format(party.difference) + ' (' + party.before + ' → ' + party.after + ')';
  list('analysis-gains', analysis.gains.map(change), t('Keine Gewinne bei vergleichbaren Listen.'));
  list('analysis-losses', analysis.losses.map(change), t('Keine Verluste bei vergleichbaren Listen.'));
  list('analysis-majorities', analysis.majorities.map(group => group.parties.join(' + ') + ': ' + group.seats + t(' Sitze')), t('Keine Mehrheit mit bis zu drei Parteien.'));
  $('analysis-more').textContent = analysis.majorityCount > analysis.majorities.length
    ? t('Die ersten ') + analysis.majorities.length + t(' von ') + analysis.majorityCount + t(' Mehrheiten aus bis zu drei Parteien.')
    : t('Einzelparteien und Mehrheiten aus bis zu drei Parteien, bei denen keine davon entbehrlich ist.');
}

function selectedData() {
  return selected ? local.get(selected) : national;
}

function shareCard() {
  const data = selectedData();
  const result = data?.result;
  const last = data?.turnout?.rows.findLast(item => item.current != null);
  const label = towns.get(selected) ?? t('Ganz Spanien');
  const url = new URL(localizedPath('/wahlabend'), location.origin);
  if (selected) url.searchParams.set('gemeinde', selected);
  url.hash = 'ergebnis-teilen';
  if (result) {
    const electorate = selected && usesElectorate() ? result.electorate : null;
    const leaders = selected
      ? sharesWithNonVoters(result.leaders, electorate, t(nonVoterParty.label)).map(party => party.label + ' ' + pct(party.pct))
      : result.seats.slice(0, 3).map(party => party.label + ' ' + party.seats + t(' Sitze'));
    const votes = selected || leaders.length ? leaders.join(' · ') : t('Sitzzahlen noch nicht vollständig ausgewiesen');
    const counted = result.counted == null ? '' : pct(result.counted) + t(' ausgezählt · ');
    const phase = result.status === 'final' ? t('Amtliches Endergebnis') : t('Vorläufig');
    const basis = electorate ? ' · ' + t(electorate.partial
      ? 'Bezugsgröße sind die ausgewerteten Wahlbezirke.' : 'Anteile an allen Wahlberechtigten') : '';
    return { label, summary: counted + votes + ' · ' + phase + basis, time: displayTime(result.time), source: result.sourceUrl, url };
  }
  if (last) {
    const difference = last.difference == null ? '' : ' (' + signed.format(last.difference) + t(' Pp. gegenüber 2023)');
    return { label, summary: t('Wahlbeteiligung um ') + last.label + t(' Uhr: ') + pct(last.current) + difference,
      time: t('Veröffentlicht: ') + displayTime(last.time), source: last.sourceUrl, url };
  }
  const source = selected ? 'https://generales29n.com/embed/v1/municipio/?ine=' + selected + '&lang=' + language : officialUrl;
  return { label, summary: selected ? t('Für 2026 sind hier noch keine geprüften Zahlen verfügbar. Der Link führt zur Ergebnisansicht dieser Gemeinde.')
    : t('Amtliche Zahlen werden ergänzt, sobald sie verfügbar sind.'), time: '', source, url };
}

function renderShare() {
  const card = shareCard();
  $('share-election-control').hidden = !selected || !selectedData()?.result?.electorate;
  $('share-name').textContent = card.label;
  $('share-summary').textContent = card.summary;
  $('share-time').textContent = card.time;
  $('share-time').hidden = !card.time;
  $('share-source').href = card.source;
  $('share-source').textContent = card.time ? t('Quelle öffnen') : t('Ergebnisansicht öffnen');
}

bindElectionBasis($('share-election-basis'), renderShare);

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
    if (!response.ok) throw new Error(t('Gemeindedaten nicht verfügbar'));
    const data = await response.json();
    if (data.code !== code) return;
    local.set(code, data);
    if (selected === code) renderSelected();
  } catch {
    if (selected === code && !local.has(code)) $('turnout-status').textContent = t('Gemeindedaten vorübergehend nicht erreichbar.');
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

const shareText = card => [t('Wahlabend 29N · ') + card.label, card.summary, card.time, t('Quelle: ') + card.source].filter(Boolean).join('\n');

$('copy-election').addEventListener('click', async () => {
  const card = shareCard();
  const text = shareText(card) + '\n' + card.url.href;
  try {
    await navigator.clipboard.writeText(text);
    $('share-status').textContent = t('Text und Link kopiert.');
    $('share-fallback').hidden = true;
  } catch {
    const field = $('share-fallback');
    field.value = text;
    field.hidden = false;
    field.focus();
    field.select();
    $('share-status').textContent = t('Der Text kann jetzt manuell kopiert werden.');
  }
});
const share = $('share-election');
share.hidden = typeof navigator.share !== 'function';
share.addEventListener('click', async () => {
  const card = shareCard();
  try {
    await navigator.share({ title: t('Wahlabend 29N · ') + card.label, text: shareText(card), url: card.url.href });
  } catch (error) {
    if (error.name !== 'AbortError') $('share-status').textContent = t('Teilen nicht verfügbar. Text und Link lassen sich kopieren.');
  }
});
for (const field of [turnoutScope, shareScope]) field.addEventListener('change', () => select(field.value));
select(selected);

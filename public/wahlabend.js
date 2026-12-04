import { language, locale, msg, t } from './language.js';
import { setCongresoActive, showTickerNews, showTickerSchedule, updateOverview } from './wahlabend-overview.js';
import { refreshSelectedMunicipality } from './wahlabend-extras.js';
import { setupProvinceMap } from './wahlabend-provinzen.js';

const resultViews = {
  congreso: ['espana/?lang=de', t('Congreso · Ergebnisse in ganz Spanien'), 900],
  senado: ['senado/?lang=de', t('Senado · Direkt gewählte Sitze'), 760],
  beteiligung: ['participacion/?lang=de', t('Wahlbeteiligung · Spanien'), 460],
  karte: ['mapa/?lang=de', t('Wahlergebnisse nach Provinzen'), 780],
  mehrheiten: ['simulador/', t('Mehrheitssimulator · Congreso'), 1900],
};
const resultsBase = 'https://generales29n.com/embed/v1/';
const firstPollsOpen = Date.parse('2026-11-29T09:00:00+01:00');
const resultsBegin = Date.parse('2026-11-29T21:00:00+01:00');
const updateInterval = 60_000;
const $ = id => document.getElementById(id);
const resultsFrame = $('results-frame');
const provinceMap = setupProvinceMap($, resultsFrame);
const buttons = [...document.querySelectorAll('[data-result]')];
const seatComparison = $('sitzvergleich');
const schedule = [...document.querySelectorAll('.election-schedule time')].map(time => ({ time, date: Date.parse(time.dateTime) }));
let currentView = 'congreso', manualView = false, newsRequest, xPostsRequest;
const newsSignatures = new Map();
const municipalityPicker = $('municipality-picker');
const municipalities = new Map([...municipalityPicker.options].filter(option => option.value).map(option => [option.value, option]));
const municipalityComparison = $('municipality-comparison');
const municipalitySides = ['left', 'right'].map(side => ({ select: $(`municipality-${side}`), frame: $(`municipality-${side}-frame`), link: $(`municipality-${side}-link`) }));
const favoritesKey = 'politik-29n-municipalities';
let favoriteMunicipalities = [...municipalities.values()].filter(option => option.hasAttribute('data-default')).map(option => option.value);
let currentMunicipality;

function showResults(name) {
  if (name === currentView) return;
  const [path, title, height] = resultViews[name];
  resultsFrame.title = title;
  resultsFrame.height = height;
  const url = new URL(path, resultsBase);
  if (language === 'es') url.searchParams.set('lang', language);
  resultsFrame.src = url.href;
  $('results-direct').href = resultsFrame.src;
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.result === name));
  seatComparison.hidden = name !== 'congreso';
  currentView = name;
  provinceMap.setActive(name === 'karte');
  setCongresoActive(name === 'congreso');
}

function openSeatComparison() {
  manualView = true;
  showResults('congreso');
  seatComparison.open = true;
}

function updateElectionPhase() {
  const now = Date.now();
  const phase = $('election-phase');
  if (now < firstPollsOpen) phase.textContent = t('Wahlbeteiligung am Sonntag, vorläufige Ergebnisse ab 21:00 Uhr (Madrid).');
  else if (now < resultsBegin) {
    phase.textContent = t('Wahlbeteiligung im Tagesverlauf. Das Innenministerium veröffentlicht Ergebnisse ab 21:00 Uhr (Madrid).');
    if (!manualView) showResults('beteiligung');
  } else {
    phase.textContent = t('Das Innenministerium veröffentlicht Ergebnisse seit dem 29. November um 21:00 Uhr (Madrid). Den Datenstand findest Du in der jeweiligen Ansicht.');
    if (!manualView) showResults('congreso');
  }
}

function updateSchedule() {
  const now = Date.now();
  const next = schedule.find(event => event.date > now);
  for (const event of schedule) {
    if (event === next) event.time.parentElement.setAttribute('aria-current', 'time');
    else event.time.parentElement.removeAttribute('aria-current');
  }
  const status = $('next-election-event');
  status.textContent = next ? msg`Nächster geplanter Termin am 29. November um ${next.time.textContent.replace('ca. ', 'etwa ')} Uhr.` : t('Zeitplan vom 29. November (Madrider Zeit).');
  showTickerSchedule(next);
}

const municipalityUrl = code => `${resultsBase}municipio/?ine=${code}&lang=${language}`;

function showMunicipality(code) {
  currentMunicipality = code;
  const option = municipalities.get(code);
  const frame = $('municipality-frame');
  $('municipality-result').hidden = !option || municipalityComparison.open;
  if (option) {
    const url = municipalityUrl(code);
    frame.title = msg`${option.textContent} · Ergebnis der Parlamentswahl`;
    if (frame.src !== url) frame.src = url;
    $('municipality-direct').href = url;
  } else {
    frame.removeAttribute('src');
  }
  for (const button of $('municipality-favorites').children) button.setAttribute('aria-pressed', String(button.value === code));
}

function renderMunicipalityComparison() {
  const available = favoriteMunicipalities.length >= 2;
  municipalityComparison.hidden = !available;
  if (!available) municipalityComparison.open = false;
  const [left, right] = municipalitySides.map(({ select }) => select.value);
  const first = favoriteMunicipalities.includes(left) ? left : favoriteMunicipalities[0];
  const second = favoriteMunicipalities.includes(right) && right !== first ? right : favoriteMunicipalities.find(code => code !== first);
  const selection = [first, second];
  for (const [index, side] of municipalitySides.entries()) {
    const code = selection[index];
    side.select.replaceChildren(...favoriteMunicipalities.map(favorite => {
      const option = document.createElement('option');
      option.value = favorite;
      option.textContent = municipalities.get(favorite).textContent;
      option.disabled = favorite === selection[1 - index];
      return option;
    }));
    side.select.value = code || '';
    if (available && municipalityComparison.open) {
      const url = municipalityUrl(code);
      side.frame.title = msg`${municipalities.get(code).textContent} · Wahlbeteiligung und Wahlergebnis`;
      if (side.frame.src !== url) side.frame.src = url;
      side.link.href = url;
    } else if (side.frame.hasAttribute('src')) side.frame.removeAttribute('src');
  }
  $('municipality-result').hidden = !currentMunicipality || municipalityComparison.open;
}

function renderMunicipalityFavorites() {
  const buttons = favoriteMunicipalities.map(code => {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = code;
    button.textContent = municipalities.get(code).textContent;
    button.addEventListener('click', () => {
      showMunicipality(code);
      saveMunicipalityFavorites();
    });
    return button;
  });
  $('municipality-favorites').replaceChildren(...buttons);
  for (const [code, option] of municipalities) option.disabled = favoriteMunicipalities.includes(code);
  municipalityPicker.value = '';
  $('municipality-add').disabled = true;
  showMunicipality(favoriteMunicipalities.includes(currentMunicipality) ? currentMunicipality : favoriteMunicipalities[0]);
  renderMunicipalityComparison();
}

function saveMunicipalityFavorites() {
  try {
    localStorage.setItem(favoritesKey, JSON.stringify({ favorites: favoriteMunicipalities, current: currentMunicipality }));
  } catch {
    const status = $('municipality-status');
    status.hidden = false;
    status.textContent = t('Die Favoriten konnten nur für diese Sitzung gemerkt werden.');
  }
}

try {
  const saved = JSON.parse(localStorage.getItem(favoritesKey));
  if (Array.isArray(saved?.favorites)) {
    favoriteMunicipalities = [...new Set(saved.favorites.filter(code => municipalities.has(code)))];
    currentMunicipality = saved.current;
  }
} catch { /* The default favorites also work without storage. */ }
renderMunicipalityFavorites();
municipalityComparison.addEventListener('toggle', renderMunicipalityComparison);
for (const side of municipalitySides) side.select.addEventListener('change', renderMunicipalityComparison);
municipalityPicker.addEventListener('change', () => { $('municipality-add').disabled = !municipalityPicker.value; });
$('municipality-form').addEventListener('submit', event => {
  event.preventDefault();
  const code = municipalityPicker.value;
  if (!municipalities.has(code) || favoriteMunicipalities.includes(code)) return;
  favoriteMunicipalities.push(code);
  currentMunicipality = code;
  renderMunicipalityFavorites();
  saveMunicipalityFavorites();
  $('municipality-favorites').querySelector('[aria-pressed="true"]')?.focus();
});
$('municipality-remove').addEventListener('click', () => {
  favoriteMunicipalities = favoriteMunicipalities.filter(code => code !== currentMunicipality);
  renderMunicipalityFavorites();
  saveMunicipalityFavorites();
  ($('municipality-favorites').querySelector('[aria-pressed="true"]') || municipalityPicker).focus();
});

function setNewsStatus(id, message) {
  if ($(id).textContent !== message) $(id).textContent = message;
}

function showNews(id, items) {
  const signature = items.map(({ url, title, time }) => `${url}\t${title}\t${time}`).join('\n');
  if (signature === newsSignatures.get(id)) return;
  newsSignatures.set(id, signature);
  const list = $(id);
  const focusedLink = list.contains(document.activeElement) ? document.activeElement.href : null;
  const replacements = items.map(item => {
    const entry = document.createElement('li');
    const details = document.createElement('div');
    const time = document.createElement('time');
    time.dateTime = item.time;
    time.textContent = new Date(item.time).toLocaleString(locale, { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    details.append(time, ` · ${item.source}`);
    const link = document.createElement('a');
    link.href = item.url;
    link.textContent = item.title;
    if (id !== 'election-x-posts') link.lang = 'es';
    link.target = '_blank';
    link.rel = 'noopener';
    entry.append(details, link);
    return entry;
  });
  list.replaceChildren(...replacements);
  if (focusedLink) [...list.querySelectorAll('a')].find(link => link.href === focusedLink)?.focus({ preventScroll: true });
}

async function updateNews() {
  if (document.hidden || newsRequest) return;
  newsRequest = true;
  try {
    const response = await fetch('/api/wahlabend/news', { cache: 'no-store', signal: AbortSignal.timeout(12_000) });
    if (!response.ok) throw new Error(t('Nachrichtenfeed nicht erreichbar'));
    const data = await response.json();
    showTickerNews(data.latestOfficial);
    showNews('election-news', data.items);
    $('news-attribution').hidden = !data.items.some(item => item.source === 'La Moncloa');
    const officialItems = data.officialItems ?? [];
    showNews('official-news', officialItems);
    $('official-news-attribution').hidden = !officialItems.length;
    const officialSource = data.sources.find(source => source.name === 'La Moncloa');
    const officialStatus = [];
    if (!officialItems.length) officialStatus.push(t('Im amtlichen Feed liegen noch keine Meldungen vom Wahltag vor.'));
    if (officialSource?.stale) officialStatus.push(t('Abruf bei La Moncloa verzögert.'));
    setNewsStatus('official-news-status', officialStatus.join(' '));
    const last = data.sources.map(source => source.fetchedAt).filter(Boolean).sort().at(-1);
    const details = [];
    if (!data.items.length) details.push(t('Zurzeit keine Meldungen im Feed.'));
    if (last) details.push(msg`Letzter Abruf ${new Date(last).toLocaleTimeString(locale, { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' })} Uhr.`);
    const failed = data.sources.filter(source => source.stale);
    if (failed.length) details.push(msg`Abruf verzögert bei ${failed.map(source => source.name).join(t(' und '))}.`);
    setNewsStatus('election-news-status', details.join(' '));
  } catch {
    setNewsStatus('election-news-status', t('Nachrichtenfeed vorübergehend nicht erreichbar. Die Quellen sind unten verlinkt.'));
    setNewsStatus('official-news-status', t('Der amtliche Feed ist vorübergehend nicht erreichbar.'));
  } finally {
    newsRequest = false;
  }
}

async function updateXPosts() {
  if (document.hidden || xPostsRequest) return;
  xPostsRequest = true;
  try {
    const response = await fetch('/api/wahlabend/x', { cache: 'no-store', signal: AbortSignal.timeout(12_000) });
    if (!response.ok) throw new Error(t('X-Feed nicht erreichbar'));
    const { items, fetchedAt } = await response.json();
    if (!fetchedAt) {
      setNewsStatus('x-posts-status', t('Noch keine X-Beiträge zur Wahl aus den letzten 24 Stunden verfügbar.'));
      return;
    }
    showNews('election-x-posts', items);
    const last = new Date(fetchedAt).toLocaleString(locale, { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const status = items.length ? t('X-Beiträge zur Wahl aus den letzten 24 Stunden.') : t('Keine passenden X-Beiträge zur Wahl aus den letzten 24 Stunden gefunden.');
    setNewsStatus('x-posts-status', msg`${status} Letzter erfolgreicher Suchlauf: ${last} Uhr.`);
  } catch {
    if (!$('election-x-posts').childElementCount) {
      setNewsStatus('x-posts-status', t('Beiträge sind vorübergehend nicht verfügbar.'));
    }
  } finally {
    xPostsRequest = false;
  }
}

for (const button of buttons) button.addEventListener('click', () => {
  manualView = true;
  showResults(button.dataset.result);
});
$('seat-comparison-link').addEventListener('click', openSeatComparison);
if (window.location.hash === '#sitzvergleich') openSeatComparison();
function update() {
  updateElectionPhase();
  updateSchedule();
  void updateNews();
  void updateOverview();
  void updateXPosts();
  void refreshSelectedMunicipality();
}
update();
setInterval(update, updateInterval);
document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });

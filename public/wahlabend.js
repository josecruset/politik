const resultViews = {
  congreso: ['espana/?lang=de', 'Congreso · Ergebnisse in ganz Spanien', 900],
  senado: ['senado/?lang=de', 'Senado · Direkt gewählte Sitze', 760],
  beteiligung: ['participacion/?lang=de', 'Wahlbeteiligung · Spanien', 460],
  karte: ['mapa/?lang=de', 'Wahlergebnisse nach Provinzen', 780],
  mehrheiten: ['simulador/', 'Mehrheitssimulator · Congreso', 1900],
};
const resultsBase = 'https://generales29n.com/embed/v1/';
const firstPollsOpen = Date.parse('2026-11-29T09:00:00+01:00');
const resultsBegin = Date.parse('2026-11-29T21:00:00+01:00');
const updateInterval = 60_000;
const $ = id => document.getElementById(id);
const resultsFrame = $('results-frame');
const buttons = [...document.querySelectorAll('[data-result]')];
const seatComparison = $('sitzvergleich');
const schedule = [...document.querySelectorAll('.election-schedule time')].map(time => ({ time, date: Date.parse(time.dateTime) }));
const xStatus = $('x-status');
let xFrame, xTimeout;
let currentView = 'congreso', manualView = false, newsRequest;
const newsSignatures = new Map();
const municipalityPicker = $('municipality-picker');
const municipalities = new Map([...municipalityPicker.options].filter(option => option.value).map(option => [option.value, option]));
const favoritesKey = 'politik-29n-municipalities';
let favoriteMunicipalities = [...municipalities.values()].filter(option => option.hasAttribute('data-default')).map(option => option.value);
let currentMunicipality;

function showResults(name) {
  if (name === currentView) return;
  const [path, title, height] = resultViews[name];
  resultsFrame.title = title;
  resultsFrame.height = height;
  resultsFrame.src = resultsBase + path;
  $('results-direct').href = resultsFrame.src;
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.result === name));
  seatComparison.hidden = name !== 'congreso';
  currentView = name;
}

function openSeatComparison() {
  manualView = true;
  showResults('congreso');
  seatComparison.open = true;
}

function updateElectionPhase() {
  const now = Date.now();
  const phase = $('election-phase');
  if (now < firstPollsOpen) phase.textContent = 'Wahlbeteiligung am Sonntag, vorläufige Ergebnisse ab 21:00 Uhr (Madrid).';
  else if (now < resultsBegin) {
    phase.textContent = 'Wahlbeteiligung im Tagesverlauf. Das Innenministerium veröffentlicht Ergebnisse ab 21:00 Uhr (Madrid).';
    if (!manualView) showResults('beteiligung');
  } else {
    phase.textContent = 'Das Innenministerium veröffentlicht Ergebnisse seit dem 29. November um 21:00 Uhr (Madrid). Den Datenstand findest Du in der jeweiligen Ansicht.';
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
  status.textContent = next ? `Nächster geplanter Termin am 29. November um ${next.time.textContent.replace('ca. ', 'etwa ')} Uhr.` : 'Zeitplan vom 29. November (Madrider Zeit).';
}

function showMunicipality(code) {
  currentMunicipality = code;
  const option = municipalities.get(code);
  const frame = $('municipality-frame');
  $('municipality-result').hidden = !option;
  if (option) {
    const url = `${resultsBase}municipio/?ine=${code}&lang=de`;
    frame.title = `${option.textContent} · Ergebnis der Parlamentswahl`;
    if (frame.src !== url) frame.src = url;
    $('municipality-direct').href = url;
  } else {
    frame.removeAttribute('src');
  }
  for (const button of $('municipality-favorites').children) button.setAttribute('aria-pressed', String(button.value === code));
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
}

function saveMunicipalityFavorites() {
  try {
    localStorage.setItem(favoritesKey, JSON.stringify({ favorites: favoriteMunicipalities, current: currentMunicipality }));
  } catch {
    const status = $('municipality-status');
    status.hidden = false;
    status.textContent = 'Die Favoriten konnten nur für diese Sitzung gemerkt werden.';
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
    time.textContent = new Date(item.time).toLocaleString('de-DE', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    details.append(time, ` · ${item.source}`);
    const link = document.createElement('a');
    link.href = item.url;
    link.textContent = item.title;
    link.lang = 'es';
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
    if (!response.ok) throw new Error('Nachrichtenfeed nicht erreichbar');
    const data = await response.json();
    showNews('election-news', data.items);
    $('news-attribution').hidden = !data.items.some(item => item.source === 'La Moncloa');
    const officialItems = data.officialItems ?? [];
    showNews('official-news', officialItems);
    $('official-news-attribution').hidden = !officialItems.length;
    const officialSource = data.sources.find(source => source.name === 'La Moncloa');
    const officialStatus = [];
    if (!officialItems.length) officialStatus.push('Im amtlichen Feed liegen noch keine Meldungen vom Wahltag vor.');
    if (officialSource?.stale) officialStatus.push('Abruf bei La Moncloa verzögert.');
    setNewsStatus('official-news-status', officialStatus.join(' '));
    const last = data.sources.map(source => source.fetchedAt).filter(Boolean).sort().at(-1);
    const details = [];
    if (!data.items.length) details.push('Zurzeit keine Meldungen im Feed.');
    if (last) details.push(`Letzter Abruf ${new Date(last).toLocaleTimeString('de-DE', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' })} Uhr.`);
    const failed = data.sources.filter(source => source.stale);
    if (failed.length) details.push(`Abruf verzögert bei ${failed.map(source => source.name).join(' und ')}.`);
    setNewsStatus('election-news-status', details.join(' '));
  } catch {
    setNewsStatus('election-news-status', 'Nachrichtenfeed vorübergehend nicht erreichbar. Die Quellen sind unten verlinkt.');
    setNewsStatus('official-news-status', 'Der amtliche Feed ist vorübergehend nicht erreichbar.');
  } finally {
    newsRequest = false;
  }
}

for (const button of buttons) button.addEventListener('click', () => {
  manualView = true;
  showResults(button.dataset.result);
});
$('seat-comparison-link').addEventListener('click', openSeatComparison);
if (window.location.hash === '#sitzvergleich') openSeatComparison();
$('x-load').addEventListener('click', () => {
  clearTimeout(xTimeout);
  xFrame = document.createElement('iframe');
  xFrame.title = 'Meldungen des spanischen Innenministeriums auf X';
  xFrame.tabIndex = -1;
  xFrame.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
  xFrame.src = '/wahlabend/x';
  $('x-feed').replaceChildren(xFrame);
  xStatus.hidden = false;
  xStatus.textContent = 'X-Feed wird geladen …';
  $('x-load').textContent = 'X-Feed aktualisieren';
  xTimeout = setTimeout(() => {
    xStatus.textContent = 'X hat den Feed noch nicht angezeigt. Die Meldungen findest Du über den Link unten.';
  }, 8_000);
});
window.addEventListener('message', event => {
  if (!xFrame || event.source !== xFrame.contentWindow || event.origin !== 'null' || event.data !== 'x-timeline-ready') return;
  clearTimeout(xTimeout);
  xFrame.classList.add('is-ready');
  xFrame.removeAttribute('tabindex');
  xStatus.hidden = true;
});

function update() { updateElectionPhase(); updateSchedule(); void updateNews(); }
update();
setInterval(update, updateInterval);
document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });

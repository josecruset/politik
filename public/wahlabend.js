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
const xStatus = $('x-status');
let xFrame, xTimeout;
let currentView = 'congreso', manualView = false, newsRequest, latestNews = '', newsStatus = '';

function showResults(name) {
  if (name === currentView) return;
  const [path, title, height] = resultViews[name];
  resultsFrame.title = title;
  resultsFrame.height = height;
  resultsFrame.src = resultsBase + path;
  $('results-direct').href = resultsFrame.src;
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.result === name));
  currentView = name;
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

function setNewsStatus(message) {
  if (message === newsStatus) return;
  $('election-news-status').textContent = message;
  newsStatus = message;
}

function showNews(items) {
  const signature = items.map(({ url, title, time }) => `${url}\t${title}\t${time}`).join('\n');
  if (signature === latestNews) return;
  latestNews = signature;
  const list = $('election-news');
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
  $('news-attribution').hidden = !items.some(item => item.source === 'La Moncloa');
}

async function updateNews() {
  if (document.hidden || newsRequest) return;
  newsRequest = true;
  try {
    const response = await fetch('/api/wahlabend/news', { cache: 'no-store', signal: AbortSignal.timeout(12_000) });
    if (!response.ok) throw new Error('Nachrichtenfeed nicht erreichbar');
    const data = await response.json();
    showNews(data.items);
    const last = data.sources.map(source => source.fetchedAt).filter(Boolean).sort().at(-1);
    const details = [];
    if (!data.items.length) details.push('Zurzeit keine Meldungen im Feed.');
    if (last) details.push(`Letzter Abruf ${new Date(last).toLocaleTimeString('de-DE', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' })} Uhr.`);
    const failed = data.sources.filter(source => source.stale);
    if (failed.length) details.push(`Abruf verzögert bei ${failed.map(source => source.name).join(' und ')}.`);
    setNewsStatus(details.join(' '));
  } catch {
    setNewsStatus('Nachrichtenfeed vorübergehend nicht erreichbar. Die Quellen sind unten verlinkt.');
  } finally {
    newsRequest = false;
  }
}

for (const button of buttons) button.addEventListener('click', () => {
  manualView = true;
  showResults(button.dataset.result);
});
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

function update() { updateElectionPhase(); void updateNews(); }
update();
setInterval(update, updateInterval);
document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });

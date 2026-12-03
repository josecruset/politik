import { t } from './language.js';
const sources = {
  rtve: {
    title: 'RTVE · La gran decisión',
    description: t('Wahlsendung ab 19:30 Uhr (Madrid) auf Spanisch: Einordnung, Interviews und Reaktionen aus den Parteizentralen.'),
    notice: t('Erst beim Starten wird eine Verbindung zu YouTube hergestellt. Bei gesperrter Wiedergabe kannst Du den Stream direkt beim Anbieter öffnen.'),
    url: 'https://www.youtube.com/watch?v=PfENmffC_0Y',
    link: t('RTVE bei YouTube öffnen'),
    embed: 'https://www.youtube-nocookie.com/embed/PfENmffC_0Y?autoplay=1&playsinline=1',
  },
  tv3: {
    title: t('TV3 · Die katalanische Perspektive'),
    description: t('Wahlberichterstattung auf Katalanisch mit Ergebnissen, Reaktionen und Einordnung aus Katalonien.'),
    notice: t('Der Livestream öffnet direkt bei 3Cat in einem neuen Tab.'),
    url: 'https://www.3cat.cat/3cat/directes/tv3/',
    link: t('TV3 bei 3Cat öffnen'),
  },
  official: {
    title: t('Amtliche Pressebriefings'),
    description: t('Informationen zur Wahlbeteiligung und zu vorläufigen Ergebnissen direkt von der Wahlorganisation. Briefings um 10:30, 14:30, 18:30 und etwa 22:30 Uhr (Madrid), auf Spanisch.'),
    notice: t('Die Übertragung öffnet im amtlichen Wahlportal in einem neuen Tab. Zwischen den Terminen läuft dort möglicherweise kein Stream.'),
    url: 'https://resultados.29neleccionesgenerales.es/prensa',
    link: t('Amtliche Pressebriefings öffnen'),
  },
};

const $ = id => document.getElementById(id);
const section = $('livestreams');
const player = $('live-player');
const start = $('live-start');
const stop = $('live-stop');
const status = $('live-status');
const buttons = [...document.querySelectorAll('[data-live-source]')];
let selected = 'rtve';

function closePlayer() {
  player.replaceChildren();
  player.hidden = true;
  stop.hidden = true;
  start.hidden = !sources[selected].embed;
  status.textContent = '';
}

function selectSource(name) {
  if (!sources[name]) return;
  selected = name;
  closePlayer();
  const source = sources[name];
  $('live-title').textContent = source.title;
  $('live-description').textContent = source.description;
  $('live-notice').textContent = source.notice;
  $('live-direct').href = source.url;
  $('live-direct').textContent = source.link;
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.liveSource === name));
}

for (const button of buttons) button.addEventListener('click', () => selectSource(button.dataset.liveSource));
start.addEventListener('click', () => {
  const source = sources[selected];
  if (!source.embed || player.childElementCount) return;
  const frame = document.createElement('iframe');
  frame.title = source.title;
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.src = source.embed;
  player.replaceChildren(frame);
  player.hidden = false;
  start.hidden = true;
  stop.hidden = false;
  status.textContent = t('RTVE-Player geladen. Falls die Wiedergabe nicht startet, öffne den Stream direkt bei YouTube.');
  stop.focus();
});
stop.addEventListener('click', () => {
  closePlayer();
  start.focus();
});
section.addEventListener('toggle', () => {
  if (!section.open) closePlayer();
});
document.querySelector('a[href="#livestreams"]').addEventListener('click', () => { section.open = true; });
document.querySelector('[data-live-briefings]').addEventListener('click', () => {
  selectSource('official');
  section.open = true;
});
if (location.hash === '#livestreams') section.open = true;

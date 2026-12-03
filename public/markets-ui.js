import { locale, msg, t } from './language.js';
const $ = id => document.getElementById(id);
const time = value => new Date(value).toLocaleString(locale, { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' });
let visible = false, archived = false, controller;
const apResults = 'https://www.ap.org/the-definitive-source/behind-the-news/calling-control-of-congress-in-the-2026-midterm-elections/';
function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function renderMarket(event) {
  const card = node('article', undefined, 'market-card');
  card.dataset.market = event.id;
  card.append(node('h3', msg`Mehrheit · ${t(event.label)}`));
  card.append(node('p', event.resolved ? t('Marktabrechnung') : event.closed ? t('Markt geschlossen · Abrechnung ausstehend') : event.stale ? t('Veralteter Kursstand') : t('Markt aktiv'), 'market-state'));
  if (!event.outcomes.length) card.append(node('p', t('Kurse derzeit nicht verfügbar. Erneuter Abruf in einer Minute.'), 'context-note'));
  for (const outcome of event.outcomes) {
    const row = node('div', undefined, 'market-row'), name = node('span', t(outcome.label));
    const swatch = node('i', undefined, 'swatch'); swatch.style.background = outcome.color; name.prepend(swatch);
    const value = event.resolved ? outcome.probability === 100 ? t('Ja') : t('Nein') : `${outcome.probability.toLocaleString(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 })} %`;
    row.append(name, node('strong', value));
    const bar = node('div', undefined, 'market-bar'), fill = node('span');
    bar.setAttribute('aria-hidden', 'true'); fill.style.width = `${outcome.probability}%`; fill.style.background = outcome.color; bar.append(fill);
    card.append(row);
    if (!event.resolved) card.append(bar);
  }
  if (event.outcomes.length) {
    const oldest = Math.min(...event.outcomes.map(o => Date.parse(o.updatedAt)));
    card.append(node('p', msg`${event.resolved ? t('Marktdatenstand') : t('Kursstand')} ${time(oldest)} · Abruf ${time(event.fetchedAt)} (Madrid)`, 'context-note'));
  }
  const link = node('a', t('Markt und Auflösungsregeln auf Polymarket ↗'));
  link.href = event.sourceUrl; link.target = '_blank'; link.rel = 'noopener noreferrer';
  card.append(link);
  return card;
}
async function loadMarkets() {
  if (!visible || archived || document.hidden) return;
  controller?.abort(); const current = new AbortController(); controller = current;
  try {
    const response = await fetch('/api/markets?country=us', { signal: AbortSignal.any([current.signal, AbortSignal.timeout(55_000)]) });
    if (!response.ok) throw new Error(t('Polymarket derzeit nicht erreichbar'));
    const data = await response.json();
    if (current.signal.aborted || !visible) return;
    $('market-cards').replaceChildren(...data.events.map(renderMarket));
    archived = data.archived;
    if (archived) {
      $('markets-title').textContent = t('Kongresswahl 2026 – Archiv');
      $('market-method').textContent = t('Polymarket-Abrechnung für die Mehrheit in Repräsentantenhaus und Senat.');
      const evidence = node('a', t('Auszählungsstand von Associated Press ↗'));
      evidence.href = apResults; evidence.target = '_blank'; evidence.rel = 'noopener noreferrer';
      $('market-status').replaceChildren(t('Associated Press meldete eine demokratische Mehrheit in beiden Kammern. '), evidence);
    } else $('market-status').textContent = data.events.some(e => e.stale) ? t('Mindestens ein Markt zeigt einen älteren Stand.') : t('Öffentliche Polymarket-Kurse · Aktualisierung jede Minute');
  } catch {
    if (!current.signal.aborted && visible) {
      $('market-status').textContent = t('Aktualisierung fehlgeschlagen · vorhandene Kurse sind möglicherweise veraltet. Erneuter Abruf in einer Minute.');
      for (const state of $('market-cards').querySelectorAll('.market-state')) state.textContent = t('Veralteter Stand · Abruf fehlgeschlagen');
    }
  } finally {
    if (controller === current) controller = null;
  }
}
export function showMarkets(country) {
  controller?.abort(); controller = null; visible = country === 'us';
  $('markets').hidden = !visible;
  $('markets-link').hidden = !visible;
  for (const section of document.querySelectorAll('[data-country-context]')) section.hidden = visible;
  if (visible && !archived) {
    $('market-cards').replaceChildren(); $('market-status').textContent = t('Polymarket-Kurse werden geladen …');
    void loadMarkets();
  }
}
setInterval(() => void loadMarkets(), 60_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !controller) void loadMarkets(); });

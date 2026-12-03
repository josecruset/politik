import { SPAIN_2026_RESULTS_URL } from './spain.js';

export const HOME_ELECTION_SWITCH = Date.parse('2026-11-30T08:00:00+01:00');

const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

function newestResult(feed, provider) {
  if (!feed) return provider;
  if (!provider || feed.status === 'final' || provider.status !== 'final' && provider.time <= feed.time) return feed;
  return provider;
}

export function homeElectionCard(feed, provider, language = 'de') {
  const es = language === 'es';
  const locale = es ? 'es-ES' : 'de-DE';
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const madridTime = new Intl.DateTimeFormat(locale, {
    timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short',
  });
  const result = newestResult(feed, provider);
  const isFinal = result?.status === 'final';
  const status = es
    ? isFinal ? 'Resultado oficial definitivo' : result ? 'Resultado oficial provisional' : 'Resultados aún sin publicar'
    : isFinal ? 'Amtliches Endergebnis' : result ? 'Vorläufiges amtliches Ergebnis' : 'Ergebnis noch nicht verfügbar';
  const stamp = result ? `${es ? 'Actualizado: ' : 'Stand: '}${madridTime.format(new Date(result.time))}${es ? ' (hora peninsular)' : ' Uhr (Madrid)'}` : '';
  const counted = Number.isFinite(result?.counted) ? ` · ${number.format(result.counted)} % ${es ? 'escrutado' : 'ausgezählt'}` : '';
  const leaders = result?.leaders ?? result?.seats?.slice(0, 5) ?? [];
  const rows = leaders.map(({ label, pct, seats }) => {
    const share = Number.isFinite(pct) ? `${number.format(pct)} %` : '';
    const mandates = Number.isInteger(seats) ? `${number.format(seats)} ${es ? seats === 1 ? 'escaño' : 'escaños' : 'Sitze'}` : '';
    const figures = [share, mandates].filter(Boolean).join(' · ');
    return `<div><dt>${escapeHtml(label)}</dt><dd>${figures}</dd></div>`;
  }).join('');
  const details = result
    ? `<p class="home-election-note">${stamp}${counted}</p>${rows ? `<dl class="home-election-parties" aria-label="Führende Listen">${rows}</dl>` : ''}`
    : '<p class="home-election-note">Sobald geprüfte Zahlen vorliegen, erscheint hier der aktuelle Ergebnisstand.</p>';
  const source = result?.sourceUrl ?? SPAIN_2026_RESULTS_URL;

  return `<section class="home-election-card" aria-labelledby="home-election-title" data-final="${isFinal}">
    <p class="eyebrow">NEUESTES WAHLERGEBNIS · 29. NOVEMBER 2026</p>
    <h2 id="home-election-title">Spanien · Parlamentswahl (Congreso)</h2>
    <p class="home-election-status">${status}</p>
    ${details}
    <div class="home-election-links">
      <a href="/wahlabend#ergebnisse">Ergebnisse im Detail</a>
      <a href="${escapeHtml(source)}">Amtliche Quelle</a>
    </div>
  </section>`;
}

export function renderHomeElection(html, feed, provider, now = Date.now(), language = 'de') {
  const page = html.replace('HOME_ELECTION_DELAY', String(Math.max(0, HOME_ELECTION_SWITCH - now)));
  if (now < HOME_ELECTION_SWITCH) return page;
  return page.replace(/<!-- HOME_ELECTION_START -->[\s\S]*?<!-- HOME_ELECTION_END -->/, () => homeElectionCard(feed, provider, language))
    .replace(/<!-- HOME_ELECTION_SOCIAL_START -->[\s\S]*?<!-- HOME_ELECTION_SOCIAL_END -->/,
      '<meta property="og:title" content="POLITIK. · Wahlergebnisse und Umfragetrends">\n' +
      '  <meta property="og:description" content="Spaniens Parlamentswahlergebnis und Umfragetrends aus Deutschland, Spanien und den USA.">');
}

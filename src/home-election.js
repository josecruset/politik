import { SPAIN_2026_RESULTS_URL } from './spain.js';
import { sharesWithNonVoters } from '../public/election-shares.js';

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
  const rows = parties => parties.map(({ label, pct, seats }) => {
    const share = Number.isFinite(pct) ? `${number.format(pct)} %` : '';
    const mandates = Number.isInteger(seats) ? `${number.format(seats)} ${es ? seats === 1 ? 'escaño' : 'escaños' : 'Sitze'}` : '';
    const figures = [share, mandates].filter(Boolean).join(' · ');
    return `<div><dt>${escapeHtml(label)}</dt><dd>${figures}</dd></div>`;
  }).join('');
  const note = result ? stamp + counted : 'Sobald geprüfte Zahlen vorliegen, erscheint hier der aktuelle Ergebnisstand.';
  const source = result?.sourceUrl ?? SPAIN_2026_RESULTS_URL;

  return `<section class="home-election-card" aria-labelledby="home-election-title" data-final="${isFinal}">
    <div class="home-election-header">
      <div>
        <p class="eyebrow">NEUESTES WAHLERGEBNIS · 29. NOVEMBER 2026</p>
        <h2 id="home-election-title">Spanien · Parlamentswahl (Congreso)</h2>
        <p class="home-election-status">${status}</p>
        <p class="home-election-note">${note}</p>
      </div>
      <a class="home-election-cta" href="/wahlabend#ergebnisse">
        <span class="home-election-29n" aria-hidden="true">29<span>N</span></span>
        <span>Ergebnisse im Detail</span>
        <span class="home-election-arrow" aria-hidden="true">→</span>
      </a>
    </div>
    ${result?.electorate ? `<label class="election-basis">Wahlergebnisse bezogen auf
      <select id="home-election-basis"><option value="valid">Gültige Stimmen</option><option value="electorate">Alle Wahlberechtigten</option></select>
    </label>` : ''}
    ${leaders.length ? `<dl class="home-election-parties" data-home-votes="valid" aria-label="Führende Listen">${rows(leaders)}</dl>` : ''}
    ${result?.electorate ? `<div data-home-votes="electorate" hidden>
      <dl class="home-election-parties" aria-label="Anteile an allen Wahlberechtigten">${rows(sharesWithNonVoters(leaders, result.electorate, es ? 'Abstención' : 'Nichtwähler'))}</dl>
      ${result.electorate.partial ? '<p class="home-election-note">Bezugsgröße sind die ausgewerteten Wahlbezirke.</p>' : ''}
    </div>` : ''}
    <div class="home-election-links">
      <a href="${escapeHtml(source)}">Amtliche Quelle</a>
    </div>
  </section>`;
}

export function renderHomeElection(html, feed, provider, now = Date.now(), language = 'de') {
  const page = html.replace('HOME_ELECTION_DELAY', String(Math.max(0, HOME_ELECTION_SWITCH - now)));
  if (now < HOME_ELECTION_SWITCH) return page;
  return page.replace(/<!-- HOME_ELECTION_START -->[\s\S]*?<!-- HOME_ELECTION_END -->/, () => homeElectionCard(feed, provider, language));
}

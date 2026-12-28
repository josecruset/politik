import { programs } from './content/programs.js';
import { topics } from './context.js';

import { usView } from './us-programs.js';
import { spanishView } from './spanish-programs.js';

export const programPaths = { de: ['/parteiprogramme', '/themenvergleich', '/parteienkompass'], es: ['/programas', '/comparador'], en: ['/us/platforms', '/us/issues'] };
const parties = Object.entries(programs);
const issues = topics.series.find(s => s.id === 'fgw').topics;
const profile = id => '/parteiprogramme?partei=' + id;
const compare = issue => '/themenvergleich?thema=' + encodeURIComponent(issue);
const logo = id => `<img src="/polling-banner/${id}.svg" alt="${programs[id].label}" width="88" height="40">`;
const notes = {
  'AfD/Rechte': 'Die Bezeichnung stammt aus der Umfrage. Hier geht es um Vorschläge zum Umgang mit der AfD oder mit Rechtsextremismus. Das sind unterschiedliche Fragen.',
  Politikverdruss: 'Die Umfrage nennt keine Ursachen. Die Auswahl zeigt Vorschläge zu Beteiligung oder Verwaltung. Ob sie das Vertrauen in die Politik stärken, ist offen.',
};
const proposal = (party, issue) => party.positions[issue] ?? '<em>Im ausgewerteten Programm ist dazu keine direkt vergleichbare Maßnahme belegt.</em>';

function partyView(id) {
  const party = programs[id];
  return `<nav class="program-logos" aria-label="Partei auswählen">
    ${parties.map(([key]) => `<a href="${profile(key)}" ${id === key ? 'aria-current="page"' : ''}>${logo(key)}</a>`).join('')}
  </nav>
  <article>
    <h2>${party.name}</h2>
    <strong class="values">${party.values}</strong>
    <p>${party.vision}</p>
    <div class="priorities">
      <section><h3>Was soll sich ändern?</h3><p>${party.priorities}</p></section>
      <section><h3>Wie soll das finanziert werden?</h3><p>${party.finance}</p></section>
    </div>
    <div class="sources">
      <a href="${party.source}">${party.review === 'cdu' ? 'Gemeinsames Wahlprogramm von CDU und CSU' : 'Wahlprogramm'} (PDF) ↗</a>
      ${party.extra ? `<a href="${party.extra}">Bayern-Agenda (PDF) ↗</a>` : ''}
      <a href="https://www.bundestagswahl-bw.de/wahlprogramm-${party.review}">Einordnung der Landeszentrale für politische Bildung BW ↗</a>
    </div>
    <h3>Vorschläge zu den Umfragethemen</h3>
    <p class="muted">Über die Themen gelangst Du zum Parteienvergleich.${party.review === 'cdu' ? ' Die folgenden Vorschläge stammen aus dem gemeinsamen Bundesprogramm.' : ''}</p>
    ${issues.map(issue => `<div class="policy"><a href="${compare(issue)}">${issue} →</a><p>${proposal(party, issue)}</p></div>`).join('')}
  </article>`;
}

function issueView(issue) {
  return `<div class="comparison">
    <nav aria-label="Thema auswählen">${issues.map(key =>
      `<a href="${compare(key)}" ${key === issue ? 'aria-current="page"' : ''}>${key}</a>`).join('')}</nav>
    <article><h2>${issue}</h2>
      <p class="muted">${notes[issue] || 'Die Themen stammen aus dem Politbarometer. CDU und CSU treten mit einem gemeinsamen Bundesprogramm an.'}</p>
      ${parties.filter(([id]) => id !== 'csu').map(([id, party]) =>
        `<div class="policy"><div class="marks"><a href="${profile(id)}">${logo(id)}</a>${id === 'cdu' ? `<a href="${profile('csu')}">${logo('csu')}</a>` : ''}</div>
          <div><p>${proposal(party, issue)}</p><a class="source" href="${party.source}">Programm ${id === 'cdu' ? 'CDU/CSU' : party.label} (PDF) ↗</a></div>
        </div>`).join('')}
    </article>
  </div>`;
}

function germanView(url) {
  if (url.pathname === '/parteienkompass') return {
    lang: 'de', title: 'Parteienkompass · Deutschland',
    canonical: 'https://politik.cruset.com/parteienkompass',
    body: `<nav class="sections" aria-label="Deutschland">
      <a href="/?country=de&amp;region=bundestag#themen">← Politbarometer</a>
      <a href="/parteiprogramme">Parteiprogramme</a>
      <a href="/themenvergleich">Themenvergleich</a>
      <a href="/parteienkompass" aria-current="page">Parteienkompass</a>
    </nav>
    <div id="kompass"><h1>Parteienkompass</h1><p>Für den Vergleich im Browser benötigst Du JavaScript.</p></div>
    <script type="module" src="/kompass.js"></script>`,
  };
  const byParty = url.pathname === '/parteiprogramme';
  const id = url.searchParams.get('partei');
  const issue = url.searchParams.get('thema');
  // Only render known editorial data, never raw query text.
  const key = byParty ? (Object.hasOwn(programs, id) ? id : 'cdu') : (issues.includes(issue) ? issue : 'Wirtschaftslage');
  const title = byParty ? 'Parteiprogramme' : 'Parteien im Themenvergleich';
  const canonical = byParty ? profile(key) : compare(key);
  return {
    lang: 'de', title: `${byParty ? programs[key].label : key} · ${title} 2025 | Politik`,
    canonical: 'https://politik.cruset.com' + canonical,
    body: `  <nav class="sections" aria-label="Deutschland">
    <a href="/?country=de&amp;region=bundestag#themen">← Politbarometer</a>
    <a href="/parteiprogramme" ${byParty ? 'aria-current="page"' : ''}>Parteiprogramme</a>
    <a href="/themenvergleich" ${byParty ? '' : 'aria-current="page"'}>Themenvergleich</a>
    <a href="/parteienkompass">Parteienkompass</a>
  </nav>
  <p class="eyebrow">Deutschland · Bundestagswahl 2025</p>
  <h1>${title}</h1>
  <p class="muted">Redaktionelle Zusammenfassungen der Wahlprogramme zur Wahl am 23. Februar 2025. Die Vorschläge zeigen den damaligen Stand unabhängig von späteren Beschlüssen und Umfragen.</p>
  ${byParty ? partyView(key) : issueView(key)}
  <footer>Die Auswahl orientiert sich an den acht Parteien auf der Startseite. Die Finanzierungsangaben geben die Ansätze der Parteien wieder. Eine vollständige Gegenrechnung der Kosten und Einnahmen liegt diesem Vergleich nicht zugrunde.</footer>`,
  };
}

export function renderPrograms(url) {
  const { lang, title, canonical, body } = programPaths.en.includes(url.pathname) ? usView(url)
    : programPaths.es.includes(url.pathname) ? spanishView(url) : germanView(url);
  return `<!doctype html>
<html lang="${lang}"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="canonical" href="${canonical}">
  <script src="/theme.js"></script><link rel="icon" href="/favicon.svg">
  <link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/programs.css">
${url.pathname === '/parteienkompass' ? '<link rel="stylesheet" href="/kompass.css">' : ''}
</head><body><main class="programs">
  <header class="page-header"><a class="brand" href="/"><span class="brand-icon" aria-hidden="true">▥</span> ${lang === 'es' ? 'POLÍTICA' : 'POLITIK'}<span class="brand-dot">.</span></a>
    <button id="theme-toggle" class="theme-toggle" type="button" aria-label="${lang === 'es' ? 'Modo oscuro' : 'Dark Mode'}" aria-pressed="false"><span class="theme-moon">☾</span><span class="theme-sun">☀</span></button>
  </header>
${body}
</main></body></html>`;
}

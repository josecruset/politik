import { usPrograms, usIssues, pollSource, pollMethod } from './content/programs-us.js';

const parties = Object.entries(usPrograms);
const issues = Object.entries(usIssues);
const profile = id => '/us/platforms?party=' + id;
const compare = issue => '/us/issues?topic=' + issue;
const home = '/?country=us&amp;region=generic-ballot';
const mark = id => `<span aria-hidden="true" class="us-mark ${id}">${usPrograms[id].mark}</span>`;
const pollLinks = (es = false) => `<a href="${pollSource}">Pew Research Center ↗</a> · <a href="${pollMethod}">${es ? 'Metodología' : 'Methodology'} ↗</a>`;

export function usBanner(language) {
  const es = language === 'es';
  return `<section class="polling-banner us-banner" data-us-only hidden aria-labelledby="us-banner-title">
    <div class="polling-banner-copy">
      <h2 id="us-banner-title">${es ? 'Estados Unidos en las encuestas' : 'USA im Umfragevergleich'}</h2>
      <p>${es ? 'Programas nacionales de 2024 y prioridades electorales de 2026. Contenido en inglés.' : 'Parteiprogramme 2024 und Wahlthemen 2026. Die Programme und der Vergleich sind auf Englisch.'}</p>
      <a class="polling-banner-cta" href="#umfragen">${es ? 'Ver encuestas' : 'Umfragen ansehen'} ↓</a>
      <nav class="program-links"><a href="/us/platforms" hreflang="en">${es ? 'Programas electorales' : 'Parteiprogramme'}</a><a href="/us/issues" hreflang="en">${es ? 'Comparar propuestas' : 'Themenvergleich'}</a></nav>
    </div>
    <div class="us-parties" lang="en">${parties.map(([id, party]) => `<a href="${profile(id)}">${mark(id)}${party.name}</a>`).join('')}</div>
  </section>`;
}

export function usRanking(language) {
  const es = language === 'es';
  return `<section class="dashboard context-section" id="us-topics" data-us-only hidden aria-labelledby="us-topics-title">
    <h2 id="us-topics-title">${es ? '¿Qué temas importaron más a los votantes de EE. UU.?' : 'Welche Themen waren US-Wählern besonders wichtig?'}</h2>
    <p class="context-note">${es ? 'Pew Research Center · 28 de septiembre a 4 de octubre de 2026. Porcentaje de votantes registrados que consideraban cada tema muy importante para su voto al Congreso. Podían valorar así varios temas. Elige un tema para comparar los programas de 2024 en inglés.' : 'Pew Research Center · 28. September bis 4. Oktober 2026. Anteil der registrierten Wähler, die das jeweilige Thema für ihre Stimmabgabe bei der Kongresswahl als sehr wichtig einstuften. Mehrere Themen konnten diese Bewertung erhalten. Die Links führen zum englischen Vergleich der Programme von 2024.'}</p>
    <ol class="us-ranking">${issues.map(([key, data]) => `<li><a href="${compare(key)}" hreflang="en"><span>${data[es ? 3 : 2]}</span><strong>${data[0]} %</strong></a></li>`).join('')}</ol>
    <div class="context-sources"><a href="${pollSource}">${es ? 'Resultados originales' : 'Originalergebnisse'} ↗</a><a href="${pollMethod}">${es ? 'Metodología' : 'Methodik'} ↗</a></div>
  </section>`;
}

function citations(party, pages) {
  return pages.map(n => `<a class="source" href="${party.source}#page=${n}">PDF p. ${n} ↗</a>`).join(' · ');
}

function position(party, key) {
  const entry = party.positions[key];
  if (!entry) return `<p><em>The 2024 platform predates this administration. It offers no directly comparable proposal on the investigations in Pew’s 2026 question.</em></p><a class="source" href="${party.source}">Full platform (PDF) ↗</a>`;
  const [page, text, ...more] = entry;
  return `<p>${text}</p>${citations(party, [page, ...more])}`;
}

function partyView(id) {
  const party = usPrograms[id];
  return `<nav class="us-parties" aria-label="Choose a party">${parties.map(([k, p]) =>
    `<a href="${profile(k)}" ${id === k ? 'aria-current="page"' : ''}>${mark(k)}${p.name}</a>`).join('')}</nav>
  <article>
    <h2>${party.name}</h2><strong class="values">${party.values}</strong>
    <p>${party.vision}</p>
    <div class="priorities">
      <section><h3>What would change?</h3><p>${party.priorities}</p></section>
      <section><h3>How would they pay for it?</h3><p>${party.finance}</p>${citations(party, party.fundingPages)}</section>
    </div>
    <div class="sources"><a href="${party.source}">Read the full 2024 platform (PDF) ↗</a></div>
    <h3>Proposals by issue</h3><p class="muted">Select an issue to compare both parties. Percentages show how many registered voters rated it very important in 2026.</p>
    ${issues.map(([key, [share, label]]) => `<div class="policy"><a href="${compare(key)}">${label} · ${share}% →</a><div>${position(party, key)}</div></div>`).join('')}
  </article>`;
}

function issueView(key) {
  const [share, label] = usIssues[key];
  return `<div class="comparison us-comparison">
    <nav aria-label="Choose an issue">${issues.map(([k, [percent, name]]) =>
      `<a href="${compare(k)}" ${key === k ? 'aria-current="page"' : ''}><span>${name}</span><b>${percent}%</b></a>`).join('')}</nav>
    <article><h2>${label}</h2>
      <p class="muted"><strong>${share}%</strong> of registered voters rated this issue very important to their 2026 congressional vote. Voters could give that rating to multiple issues.</p>
      ${parties.map(([id, p]) => `<section class="us-position"><h3><a href="${profile(id)}">${mark(id)}${p.name}</a></h3>${position(p, key)}</section>`).join('')}
      <p class="muted">Survey fieldwork ran from September 28 to October 4, 2026. ${pollLinks()}</p>
    </article>
  </div>`;
}

export function usView(url) {
  const byParty = url.pathname === '/us/platforms';
  const id = url.searchParams.get('party');
  const issue = url.searchParams.get('topic');
  const key = byParty ? (Object.hasOwn(usPrograms, id) ? id : 'democrats') : (Object.hasOwn(usIssues, issue) ? issue : 'economy');
  const title = byParty ? 'U.S. party platforms' : 'Compare U.S. proposals';
  return {
    lang: 'en', title: `${byParty ? usPrograms[key].name : usIssues[key][1]} · ${title} | Politik`,
    canonical: 'https://politik.cruset.com' + (byParty ? profile(key) : compare(key)),
    body: `<nav class="sections" aria-label="United States">
      <a href="${home}#us-topics">← U.S. polling</a>
      <a href="/us/platforms" ${byParty ? 'aria-current="page"' : ''}>Party platforms</a>
      <a href="/us/issues" ${byParty ? '' : 'aria-current="page"'}>Compare issues</a>
    </nav>
    <p class="eyebrow">United States · 2024 national platforms</p>
    <h1>${title}</h1>
    <p class="muted">The two parties in our U.S. congressional polls adopted these platforms in 2024. We compare their proposals using <a href="${pollSource}">Pew’s 2026 midterm survey</a>. Individual candidates and policies adopted since 2024 may differ.</p>
    ${byParty ? partyView(key) : issueView(key)}
    <footer><div>These editorial summaries describe the parties’ funding proposals without independently estimating the budget impact. Page links use the PDF viewer’s numbering. ${pollLinks()}</div></footer>`,
  };
}

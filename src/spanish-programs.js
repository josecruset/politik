import { spanishPrograms as programs, spanishIssues as issues } from './content/programs-es.js';

const parties = Object.entries(programs);
const topics = Object.entries(issues);
const profile = id => '/programas?partido=' + id;
const compare = key => '/comparador?tema=' + key;
const pdf = id => 'https://datos.generales29n.com/media/29n/programas/programa-29n-' + (id === 'sumar' ? 'frente-amplio' : id) + '.pdf';
const logo = id => `<img src="/polling-banner/${id}.svg" alt="${id === 'sumar' ? 'Sumar' : programs[id].label}" width="88" height="40">`;
const notes = {
  instituciones: 'El CIS recoge opiniones sobre el Gobierno, los partidos y los problemas políticos en general. Aquí se comparan reformas institucionales y de participación, sin atribuir una causa al descontento.',
  integridad: 'Se muestran medidas de control y transparencia en distintos ámbitos. La mala conducta política y la corrupción son respuestas distintas en el CIS.',
  extremismos: 'El CIS no especifica una ideología. Las medidas se refieren a distintos fenómenos, como radicalización violenta, terrorismo o discriminación. No son equivalentes.',
  fronteras: 'Se incluyen tanto medidas fronterizas como propuestas específicas para las dos ciudades. No todas abordan la relación con Marruecos.',
  desigualdad: 'Se seleccionan medidas de protección social y lucha contra la pobreza. No abarcan todos los problemas sociales que pueden tener en mente las personas encuestadas.',
};

function position(id, key) {
  const entry = programs[id].positions[key];
  if (!entry) return `<p><em>No se ha identificado una medida directamente comparable en este programa.</em></p><a class="source" href="${pdf(id)}">Programa completo (PDF) ↗</a>`;
  const [page, text] = entry;
  return `<p>${text}</p><a class="source" href="${pdf(id)}#page=${page}">${programs[id].label} · pág. ${page} del PDF ↗</a>`;
}

function partyView(id) {
  const party = programs[id];
  return `<nav class="program-logos" aria-label="Elegir partido">
    ${parties.map(([key, item]) => `<a href="${profile(key)}" aria-label="${item.label}" ${key === id ? 'aria-current="page"' : ''}>${logo(key)}${key === 'sumar' ? '<small>Frente Amplio</small>' : ''}</a>`).join('')}
  </nav>
  <article>
    <h2>${party.name}</h2>
    <strong class="values">${party.values}</strong>
    <p>${party.vision}</p>
    <div class="priorities">
      <section><h3>¿Qué quiere cambiar?</h3><p>${party.priorities}</p></section>
      <section><h3>¿Cómo propone financiarlo?</h3><p>${party.finance}</p></section>
    </div>
    <div class="sources"><a href="${pdf(id)}">Programa electoral del 29N (PDF${['erc','junts'].includes(id) ? ' en catalán' : ''}) ↗</a></div>
    <h3>Propuestas por tema</h3>
    <p class="muted">Elige un tema para comparar las siete candidaturas.</p>
    ${topics.map(([key, [label]]) => `<div class="policy"><a href="${compare(key)}">${label} →</a><div>${position(id, key)}</div></div>`).join('')}
  </article>`;
}

function issueView(key) {
  return `<div class="comparison">
    <nav aria-label="Elegir tema">${topics.map(([k, [title]]) =>
      `<a href="${compare(k)}" ${key === k ? 'aria-current="page"' : ''}>${title}</a>`).join('')}</nav>
    <article><h2>${issues[key][0]}</h2>
      <p class="muted">${notes[key] || 'Las propuestas corresponden a las elecciones generales. Algunas se refieren específicamente a Cataluña.'}</p>
      ${parties.map(([id, party]) => `<div class="policy">
        <div class="marks"><a href="${profile(id)}" aria-label="Programa de ${party.label}">${logo(id)}</a></div>
        <div>${position(id, key)}</div></div>`).join('')}
    </article>
  </div>`;
}

export function spanishView(url) {
  const byParty = url.pathname === '/programas';
  const id = url.searchParams.get('partido');
  const issue = url.searchParams.get('tema');
  const key = byParty ? (Object.hasOwn(programs, id) ? id : 'pp') : (Object.hasOwn(issues, issue) ? issue : 'vivienda');
  const title = byParty ? 'Programas electorales' : 'Propuestas por tema';
  return {
    lang: 'es', title: `${byParty ? programs[key].label : issues[key][0]} · ${title} 2026 | Política`,
    canonical: 'https://politica.cruset.com' + (byParty ? profile(key) : compare(key)),
    body: `<nav class="sections" aria-label="España">
      <a href="/?country=es&amp;region=congreso#themen">← Barómetro del CIS</a>
      <a href="/programas" ${byParty ? 'aria-current="page"' : ''}>Programas electorales</a>
      <a href="/comparador" ${byParty ? '' : 'aria-current="page"'}>Comparar propuestas</a>
    </nav>
    <p class="eyebrow">España · Elecciones generales del 29 de noviembre de 2026</p>
    <h1>${title}</h1>
    <p class="muted">Resumen de los programas del 29N de las siete formaciones de portada. Para Sumar se muestra el programa de <a href="https://efe.com/espana/2026-11-18/frente-amplio-candidatura-elecciones-generales-29n/">Frente Amplio</a>. Las propuestas electorales pueden diferir de las medidas aprobadas después.</p>
    ${byParty ? partyView(key) : issueView(key)}
    <footer><div>Selección editorial basada en los principales problemas del <a href="/?country=es&amp;region=congreso#themen">barómetro nacional del CIS</a>. Agrupamos respuestas afines sin sumar porcentajes. Los enlaces indican la página del visor del PDF, que puede diferir de la numeración impresa. Los planes de financiación reflejan lo que propone cada candidatura y no constituyen una evaluación independiente de sus costes.</div></footer>`,
  };
}

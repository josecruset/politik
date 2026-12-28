const assetPath = '/polling-banner/';
const banners = {
  de: {
    title: 'Deutschland im Umfragevergleich',
    description: 'Parteien und politische Stimmung im Zeitverlauf.',
    cta: 'Umfragen ansehen',
    query: 'country=de&amp;region=bundestag',
    flag: 'flag-de.svg',
    logoLabel: 'Logos deutscher Parteien',
    parties: [
      ['cdu', 'CDU'], ['csu', 'CSU'], ['afd', 'AfD'], ['spd', 'SPD'],
      ['gruene', 'Bündnis 90/Die Grünen'], ['linke', 'Die Linke'], ['bsw', 'BSW'], ['fdp', 'FDP'],
    ],
  },
  es: {
    title: 'España en las encuestas',
    description: 'La intención de voto y su evolución en el tiempo.',
    cta: 'Ver encuestas',
    query: 'country=es&amp;region=congreso',
    flag: 'flag-es.png',
    logoLabel: 'Logotipos de partidos españoles',
    parties: [
      ['pp', 'PP'], ['psoe', 'PSOE'], ['vox', 'Vox'], ['sumar', 'Sumar'],
      ['podemos', 'Podemos'], ['erc', 'ERC'], ['junts', 'Junts'],
    ],
  },
};

export const pollingBannerFiles = Object.fromEntries(
  Object.values(banners).flatMap(({ flag, parties }) => [
    flag,
    ...parties.map(([id]) => `${id}.svg`),
  ]).map(file => [
    assetPath + file,
    [`polling-banner/${file}`, file.endsWith('.png') ? 'image/png' : 'image/svg+xml'],
  ]),
);

export function renderPollingBanner(language, onLanguageHost) {
  const { title, description, cta, query, flag, logoLabel, parties } = banners[language === 'es' ? 'es' : 'de'];
  const localeQuery = language === 'es' && !onLanguageHost ? 'lang=es&amp;' : '';
  const href = `/?${localeQuery}${query}#umfragen`;
  const logos = parties.map(([id, name]) => {
    const image = `<img src="${assetPath}${id}.svg" alt="${name}" width="88" height="36">`;
    return language === 'es' ? `<li><a href="/programas?partido=${id}" aria-label="Programa 2026 de ${id === 'sumar' ? 'Frente Amplio (Sumar)' : name}">${image}</a></li>`
      : `<li><a href="/parteiprogramme?partei=${id}" aria-label="Wahlprogramm 2025 – ${name}">${image}</a></li>`;
  }).join('\n        ');

  return `<section class="polling-banner" aria-labelledby="polling-banner-title">
    <div class="polling-banner-copy">
      <h2 id="polling-banner-title">${title}</h2>
      <p>${description}</p>
      <a class="polling-banner-cta" href="${href}">${cta}<span aria-hidden="true">↓</span></a>
      ${language === 'es' ? `<nav class="program-links" aria-label="Elecciones generales 2026"><a href="/programas">Programas electorales</a><a href="/comparador">Comparar propuestas</a></nav>` : `<nav class="program-links" aria-label="Bundestagswahl 2025"><a href="/parteiprogramme">Parteiprogramme</a><a href="/themenvergleich">Themenvergleich</a></nav>`}
    </div>
    <div class="polling-banner-art">
      <img class="polling-banner-flag" src="${assetPath}${flag}" alt="" width="72" height="48">
      <ul class="polling-banner-logos" aria-label="${logoLabel}" role="list">
        ${logos}
      </ul>
    </div>
  </section>`;
}

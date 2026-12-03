const previews = {
  de: {
    locale: 'de_DE',
    home: {
      title: 'Deutschland im Umfragevergleich · POLITIK.',
      description: 'Umfragen und politische Trends aus Deutschland, Spanien und den USA. Mit den Ergebnissen der spanischen Parlamentswahl vom 29. November 2026.',
      image: 'umfragen-de-v1.png',
      alt: 'Deutschland im Umfragevergleich mit deutscher Flagge und acht Parteilogos.',
    },
    election: {
      title: 'Spaniens Parlamentswahl 29N · Ergebnisse und Sitze',
      description: 'Ergebnisse, Sitzverteilung und Wahlbeteiligung zur spanischen Parlamentswahl vom 29. November 2026. Mit Datenstand und amtlichen Quellen.',
      image: 'wahlabend-29n-de-v1.png',
      alt: 'Spaniens Parlamentswahl am 29. November 2026 mit spanischer Flagge und dem Schriftzug 29N.',
    },
  },
  es: {
    locale: 'es_ES',
    home: {
      title: 'España en las encuestas · POLITIK.',
      description: 'Encuestas y tendencias políticas de España, Alemania y Estados Unidos. Incluye los resultados de las elecciones generales del 29 de noviembre de 2026.',
      image: 'encuestas-es-v1.png',
      alt: 'España en las encuestas con la bandera española y siete logotipos de partidos.',
    },
    election: {
      title: 'Elecciones generales 29N · Resultados y escaños',
      description: 'Resultados, reparto de escaños y participación en las elecciones generales del 29 de noviembre de 2026. Con fecha de actualización y fuentes oficiales.',
      image: 'elecciones-29n-es-v1.png',
      alt: 'Elecciones generales del 29 de noviembre de 2026, con la bandera española y el rótulo 29N.',
    },
  },
};

export const socialPreviewFiles = Object.fromEntries(
  Object.values(previews).flatMap(({ home, election }) => [home.image, election.image])
    .map(file => [`/social/${file}`, [`social/${file}`, 'image/png']]),
);

export function socialPreview(language, path, origin) {
  const { locale, home, election } = previews[language];
  const { title, description, image, alt } = path === '/wahlabend' ? election : home;
  const imageUrl = `${origin}/social/${image}`;
  return [
    ['property', 'og:type', 'website'],
    ['property', 'og:locale', locale],
    ['property', 'og:site_name', 'POLITIK.'],
    ['property', 'og:url', origin + path],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:image', imageUrl],
    ['property', 'og:image:secure_url', imageUrl],
    ['property', 'og:image:type', 'image/png'],
    ['property', 'og:image:width', '1200'],
    ['property', 'og:image:height', '630'],
    ['property', 'og:image:alt', alt],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', description],
    ['name', 'twitter:image', imageUrl],
    ['name', 'twitter:image:alt', alt],
  ];
}

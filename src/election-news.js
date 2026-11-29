const sources = [
  { name: 'RTVE Noticias', url: 'https://api2.rtve.es/rss/temas_noticias.xml', domain: 'rtve.es' },
  { name: 'La Moncloa', url: 'https://www.lamoncloa.gob.es/paginas/rss.aspx?tipo=2', domain: 'lamoncloa.gob.es' },
];
const interval = 60_000;
const electionTerms = /\b(?:29\s?-?\s?n|elecciones\s+generales|comicios\s+generales|(?:jornada|noche|campa[ñn]a|debate|recuento)\s+electoral|escrutinio\s+(?:electoral|del\s+29)|voto\s+(?:por correo|exterior)|mesas\s+electorales)\b/i;
const pollTerms = /\b(?:sondeos?|encuestas?|tracking\s+electoral|intenci[oó]n\s+de\s+voto)\b/i;
const coverageBegins = Date.parse('2026-11-23T00:00:00+01:00');
const votingDayBegins = '2026-11-28T23:00:00.000Z'; // Midnight in Madrid on 29 November.
const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', ndash: '–', mdash: '—' };

const officialTopics = [
  [/constituci[oó]n.*mesas|mesas.*constituid[ao]s/i, 'La Moncloa informiert über die Einrichtung der Wahllokale.'],
  [/(?:segundo|18\s*(?::|\.|h|horas)).*participaci[oó]n|participaci[oó]n.*(?:segundo|18\s*(?::|\.|h|horas))/i, 'La Moncloa meldet den zweiten Zwischenstand der Wahlbeteiligung.'],
  [/(?:primer|14\s*(?::|\.|h|horas)).*participaci[oó]n|participaci[oó]n.*(?:primer|14\s*(?::|\.|h|horas))/i, 'La Moncloa meldet den ersten Zwischenstand der Wahlbeteiligung.'],
  [/voto.*correo/i, 'La Moncloa informiert über die Briefwahl.'],
  [/\b(web|app)\b.*resultados|resultados.*\b(web|app)\b/i, 'Das Innenministerium erläutert, wo die Wahlergebnisse online und in der Wahl-App abrufbar sind.'],
  [/log[ií]stica|dispositivo|cobertura informativa/i, 'La Moncloa informiert über den Ablauf und die Berichterstattung zur Wahl.'],
  [/participaci[oó]n/i, 'La Moncloa informiert über die Wahlbeteiligung.'],
  [/escrutinio|resultados/i, 'La Moncloa berichtet über die Auszählung oder den Ergebnisstand.'],
];

function officialSummary(title) {
  return officialTopics.find(([pattern]) => pattern.test(title))?.[1] || 'Amtliche Mitteilung zur spanischen Parlamentswahl.';
}

function field(item, name) {
  const raw = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, 'i').exec(item)?.[1] || '';
  return raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]*>/g, '').replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (entity, key) => {
    if (!key.startsWith('#')) return entities[key] ?? entity;
    const code = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  }).replace(/\s+/g, ' ').trim();
}

export function parseElectionNews(xml, source, now = Date.now()) {
  if (!/<rss\b/i.test(xml) || !/<channel\b/i.test(xml) || !/<\/rss>/i.test(xml)) throw new Error('RSS-Dokument unvollständig');
  const items = [];
  for (const [, item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const title = field(item, 'title');
    const stamp = Date.parse(field(item, 'pubDate') || field(item, 'dc:date'));
    if (!title || !Number.isFinite(stamp) || stamp < coverageBegins || stamp > now) continue;
    const link = URL.parse(field(item, 'link') || field(item, 'guid'));
    if (!link || !['https:', 'http:'].includes(link.protocol) || link.username || link.password || link.port || (link.hostname !== source.domain && link.hostname !== `www.${source.domain}`)) continue;
    // Keep reporting and forecasts distinct throughout this event feed.
    if (pollTerms.test(title) || !electionTerms.test(`${title} ${link.pathname} ${field(item, 'category')} ${field(item, 'description')}`)) continue;
    link.protocol = 'https:';
    for (const key of [...link.searchParams.keys()]) if (key.startsWith('utm_')) link.searchParams.delete(key);
    link.hash = '';
    items.push({ title, url: link.href, time: new Date(stamp).toISOString(), source: source.name });
  }
  return items;
}

async function readRSS(source, fetchSource) {
  const response = await fetchSource(source.url, {
    signal: AbortSignal.timeout(8_000),
    headers: { Accept: 'application/rss+xml, application/xml, text/xml', 'User-Agent': 'Politik/1.0 (public RSS headlines; github.com/josecruset/politik)' },
  });
  if (!response.ok || !response.body) throw new Error(`RSS: HTTP ${response.status}`);
  const decoder = new TextDecoder();
  let length = 0, xml = '';
  for await (const part of response.body) {
    length += part.byteLength;
    if (length > 2 * 1024 * 1024) throw new Error('RSS-Dokument zu groß');
    xml += decoder.decode(part, { stream: true });
  }
  return parseElectionNews(xml + decoder.decode(), source);
}

export function createElectionNews(fetchSource = fetch) {
  const cache = new Map();
  let lastAttempt = 0, pending;
  function refresh() {
    lastAttempt = Date.now();
    pending = Promise.all(sources.map(async source => {
      try {
        cache.set(source.name, { items: await readRSS(source, fetchSource), fetchedAt: new Date().toISOString(), stale: false });
      } catch (error) {
        cache.set(source.name, { ...cache.get(source.name), stale: true });
        console.error(`Wahlabend RSS ${source.name}:`, error.message);
      }
    })).finally(() => { pending = null; });
  }
  return async function electionNews() {
    if (!pending && Date.now() - lastAttempt >= interval) refresh();
    if (!cache.size) await pending;
    const items = [...cache.values()].flatMap(entry => entry.items || []).sort((a, b) => b.time.localeCompare(a.time));
    const unique = new Map();
    for (const item of items) if (!unique.has(item.url)) unique.set(item.url, item);
    const headlines = [...unique.values()];
    const latest = headlines.find(item => item.source === 'La Moncloa');
    return {
      items: headlines.slice(0, 16),
      latestOfficial: latest ? { ...latest, summary: officialSummary(latest.title) } : null,
      officialItems: headlines.filter(item => item.source === 'La Moncloa' && item.time >= votingDayBegins).slice(0, 8),
      sources: sources.map(({ name }) => ({ name, fetchedAt: cache.get(name)?.fetchedAt || null, stale: cache.get(name)?.stale ?? false })),
    };
  };
}

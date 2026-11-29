import test from 'node:test';
import assert from 'node:assert/strict';
import { createElectionNews, parseElectionNews } from '../src/election-news.js';

const source = { name: 'RTVE Noticias', domain: 'rtve.es' };
const now = Date.parse('2026-11-28T20:00:00Z');
const item = (title, url, time = 'Sat, 28 Nov 2026 12:00:00 GMT', category = '') => `<item><title>${title}</title><link>${url}</link><pubDate>${time}</pubDate><category>${category}</category></item>`;
const rss = (...items) => `<?xml version="1.0"?><rss version="2.0"><channel>${items.join('')}</channel></rss>`;

test('the news feed maps attributed election headlines and excludes unrelated, forecast and unsafe items', () => {
  const entries = parseElectionNews(rss(
    item('<![CDATA[Mesas electorales &amp; participaci&#243;n]]>', 'http://www.rtve.es/noticias/29n.shtml?ref=2026&amp;utm_source=rss'),
    item('Así quedan las encuestas del 29N', 'https://www.rtve.es/noticias/sondeos.shtml'),
    item('No es una noticia electoral', 'https://www.rtve.es/noticias/deportes.shtml'),
    item('Muy antigua · Elecciones generales', 'https://www.rtve.es/noticias/antigua.shtml', 'Wed, 23 Jul 2025 21:00:00 GMT'),
    item('Futura · Elecciones generales', 'https://www.rtve.es/noticias/futura.shtml', 'Sun, 29 Nov 2026 22:00:00 GMT'),
    item('Resultados del 29N', 'https://rtve.es.example.com/29n'),
    item('Resultados del 29N', 'javascript:alert(1)'),
  ), source, now);
  assert.deepEqual(entries, [{ title: 'Mesas electorales & participación', url: 'https://www.rtve.es/noticias/29n.shtml?ref=2026', time: '2026-11-28T12:00:00.000Z', source: 'RTVE Noticias' }]);
  assert.throws(() => parseElectionNews('<html>temporary error</html>', source, now), /RSS/);
});

test('one malformed feed leaves the other available and concurrent callers share the refresh', async t => {
  t.mock.method(console, 'error', () => {});
  t.mock.method(Date, 'now', () => now);
  const urls = [];
  const fetchNews = createElectionNews(async url => {
    urls.push(url);
    if (url.includes('lamoncloa')) return new Response('<html>unavailable</html>');
    return new Response(rss(item('Elecciones generales: se constituyen las mesas', 'https://www.rtve.es/mesas'), item('Elecciones generales: se constituyen las mesas', 'https://www.rtve.es/mesas?utm_medium=rss')));
  });
  const [first, concurrent] = await Promise.all([fetchNews(), fetchNews()]);
  assert.equal(urls.length, 2);
  assert.deepEqual(concurrent, first);
  assert.equal(first.items.length, 1);
  assert.equal(first.sources.find(s => s.name === 'La Moncloa').stale, true);
  assert.equal(first.sources.find(s => s.name === 'RTVE Noticias').stale, false);
});

test('the official timeline keeps election-day announcements even outside the latest headlines', async t => {
  t.mock.method(Date, 'now', () => Date.parse('2026-11-29T20:00:00Z'));
  const official = 'https://www.lamoncloa.gob.es/29n/mesas';
  const fetchNews = createElectionNews(async url => new Response(url.includes('lamoncloa')
    ? rss(item('Elecciones generales: constitución de mesas', official, 'Sun, 29 Nov 2026 09:30:00 GMT'),
      item('Elecciones generales: guía', 'https://www.lamoncloa.gob.es/29n/guia', 'Sat, 28 Nov 2026 22:59:59 GMT'))
    : rss(...Array.from({ length: 16 }, (_, index) => item('Elecciones generales: jornada electoral', `https://www.rtve.es/29n/${index}`, 'Sun, 29 Nov 2026 11:00:00 GMT')))));
  const data = await fetchNews();
  assert.equal(data.items.length, 16);
  assert.ok(data.items.every(item => item.source === 'RTVE Noticias'));
  assert.deepEqual(data.officialItems.map(item => item.url), [official]);
  assert.equal(data.latestOfficial.url, official);
  assert.match(data.latestOfficial.summary, /Einrichtung der Wahllokale/);
});

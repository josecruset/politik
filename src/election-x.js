import { timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const hosts = new Set(['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com']);
const epoch = 1288834974657n;
const day = 24 * 60 * 60 * 1000;
const officialAccounts = new Set(['interiorgob', 'desdelamoncloa']);
const electionTerms = /\b(?:eleccion(?:es)?|eleccio(?:ns)?|escrutini(?:o)?|recuento|recompte|votaci(?:on(?:es)?|o(?:ns)?)|votos?|vots?|sufragio|participaci(?:on|o) electoral|urnas?|urnes|colegios? electorales?|col[· ]legis? electorals?)\b/;
const electionScope = /\b(?:29n|29 de noviembre|29 de novembre|espana|espanya|congreso de los diputados|congres dels diputats|castelldefels|sant just desvern|cornella de llobregat)\b/;
const relativeAgePrefix = /^\s*(?:hace\s+\d+[.,]?\d*\s+(?:segundos?|minutos?|horas?|d[ií]as?)|ayer|hoy)\s*[·•]\s*/i;
const maxItems = 30;
// Python's default JSON encoder can use 12 bytes per Unicode code point.
const maxBody = 160 * 1024;

function isElectionPost(title, account) {
  const text = title.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return electionTerms.test(text) && (officialAccounts.has(account.toLowerCase()) || electionScope.test(text));
}

function normalizePosts(items, now) {
  const posts = new Map();
  for (const item of items) {
    if (typeof item?.url !== 'string' || typeof item.title !== 'string') continue;
    const url = URL.parse(item.url);
    if (!url || url.protocol !== 'https:' || url.username || url.password || url.port || !hosts.has(url.hostname)) continue;
    const match = /^\/([a-zA-Z0-9_]{1,15})\/status\/([1-9]\d{0,19})\/?$/.exec(url.pathname);
    if (!match) continue;
    const [, account, id] = match;
    const timestamp = Number((BigInt(id) >> 22n) + epoch);
    if (timestamp < now - day || timestamp > now) continue;
    const snippet = item.title.replace(relativeAgePrefix, '').replace(/\s+/g, ' ').trim();
    const title = [...snippet].slice(0, 400).join('');
    if (!isElectionPost(title, account) || posts.has(id)) continue;
    posts.set(id, { url: `https://x.com/${account}/status/${id}`, title, time: new Date(timestamp).toISOString(), source: `@${account}` });
  }
  return [...posts.values()].sort((a, b) => b.time.localeCompare(a.time)).slice(0, maxItems);
}

async function readUpload(request) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBody) return { status: 413 };
    chunks.push(chunk);
  }
  try {
    const { items } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (Array.isArray(items) && items.length <= maxItems && items.every(item =>
      item !== null && typeof item === 'object' && typeof item.url === 'string' &&
      typeof item.title === 'string' && [...item.title].length <= 400)) return { items };
  } catch {}
  return { status: 400 };
}

export async function createElectionXFeed(cacheDir) {
  const file = join(cacheDir, 'wahlabend-x.json');
  const tokenFile = join(cacheDir, 'wahlabend-x.token');
  let snapshot = { fetchedAt: null, items: [] };
  try {
    const cached = JSON.parse(await readFile(file, 'utf8'));
    if (typeof cached.fetchedAt === 'string' && Array.isArray(cached.items)) snapshot = cached;
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Wahlabend X: Gespeicherter Feed konnte nicht geladen werden.');
  }
  let pending = Promise.resolve();

  return async function electionXFeed(request, response) {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (request.method === 'HEAD') return response.end();
    if (request.method === 'GET') {
      return response.end(JSON.stringify({ fetchedAt: snapshot.fetchedAt, items: normalizePosts(snapshot.items, Date.now()) }));
    }
    if (request.method !== 'POST') {
      response.writeHead(405, { Allow: 'GET, HEAD, POST' });
      return response.end();
    }

    const token = await readFile(tokenFile, 'utf8').then(value => value.trim()).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return '';
    });
    const supplied = Buffer.from(request.headers.authorization || '');
    const expected = Buffer.from(`Bearer ${token}`);
    if (!/^[a-f0-9]{64}$/.test(token) || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      request.resume();
      response.writeHead(401);
      return response.end();
    }
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] || '')) {
      request.resume();
      response.writeHead(415);
      return response.end();
    }
    const upload = await readUpload(request);
    if (upload.status) {
      request.resume();
      response.writeHead(upload.status);
      return response.end();
    }

    const write = pending.then(async () => {
      const now = Date.now();
      const updated = { fetchedAt: new Date(now).toISOString(), items: normalizePosts([...upload.items, ...snapshot.items], now) };
      await mkdir(cacheDir, { recursive: true });
      await writeFile(`${file}.tmp`, JSON.stringify(updated));
      await rename(`${file}.tmp`, file);
      snapshot = updated;
    });
    pending = write.catch(() => {});
    await write;
    response.writeHead(204);
    return response.end();
  };
}

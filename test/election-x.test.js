import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { createElectionXFeed } from '../src/election-x.js';

const token = 'de'.repeat(32);
const auth = { 'content-type': 'application/json', authorization: `Bearer ${token}` };
const snowflake = hoursAgo => ((BigInt(Date.now() - hoursAgo * 3_600_000) - 1288834974657n) << 22n).toString();

async function call(feed, method, headers = {}, body = '') {
  const request = Object.assign(Readable.from([Buffer.from(body)]), { method, headers });
  const response = { status: 200, body: '', headers: {}, setHeader(name, value) { this.headers[name] = value; }, writeHead(status, headers) { this.status = status; Object.assign(this.headers, headers); }, end(text) { this.body = text; } };
  await feed(request, response);
  return response;
}

test('Wahlabend X authenticates uploads, keeps valid direct links and restores the saved feed', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'politik-wahlabend-x-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  await writeFile(join(directory, 'wahlabend-x.token'), `${token}\n`);
  let feed = await createElectionXFeed(directory);
  const id = snowflake(1);
  const otherId = snowflake(2);
  const payload = JSON.stringify({ items: [
    { title: 'Hace 1 hora · Empieza el escrutinio en España', url: `https://twitter.com/Interior/status/${id}?s=20` },
    { title: 'Recuento de votos en España', url: `https://x.com/Interior/status/${id}` },
    { title: 'Elecciones en España', url: `https://x.com.example.org/Interior/status/${otherId}` },
    { title: 'Escrutinio en España', url: 'https://x.com/Interior' },
    { title: 'Elecciones en España', url: `https://x.com/Interior/status/${snowflake(25)}` },
  ] });
  assert.equal((await call(feed, 'POST', {}, payload)).status, 401);
  assert.deepEqual(JSON.parse((await call(feed, 'GET')).body), { fetchedAt: null, items: [] });
  assert.equal((await call(feed, 'POST', auth, '{')).status, 400);
  assert.equal((await call(feed, 'POST', auth, ' '.repeat(161 * 1024))).status, 413);
  assert.equal((await call(feed, 'POST', auth, payload)).status, 204);
  assert.equal((await call(feed, 'POST', auth, '{"items":[]}')).status, 204);
  feed = await createElectionXFeed(directory);
  const { fetchedAt, items } = JSON.parse((await call(feed, 'GET')).body);
  assert.ok(fetchedAt);
  assert.equal(items.length, 1);
  assert.equal(items[0].url, `https://x.com/Interior/status/${id}`);
  assert.equal(items[0].source, '@Interior');
  assert.equal(items[0].title, 'Empieza el escrutinio en España');
  assert.equal((await call(feed, 'HEAD')).body, undefined);
});

async function fixture(t, configuredToken = token) {
  const directory = await mkdtemp(join(tmpdir(), 'politik-wahlabend-x-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  if (configuredToken !== null) await writeFile(join(directory, 'wahlabend-x.token'), `${configuredToken}\n`, { mode: 0o600 });
  return { directory, feed: await createElectionXFeed(directory) };
}

test('Wahlabend X rejects missing, incorrect and malformed tokens without changing public reads', async t => {
  for (const configuredToken of [null, 'A'.repeat(64), 'a'.repeat(63), 'g'.repeat(64), token]) {
    const { feed } = await fixture(t, configuredToken);
    for (const authorization of [undefined, 'Bearer wrong', `Basic ${token}`, `Bearer ${token}extra`]) {
      const result = await call(feed, 'POST', { ...auth, authorization }, '{"items":[]}');
      assert.equal(result.status, 401);
      assert.ok(!String(result.body || '').includes(token));
    }
    if (configuredToken !== token) assert.equal((await call(feed, 'POST', auth, '{"items":[]}')).status, 401);
    const read = await call(feed, 'GET');
    assert.equal(read.status, 200);
    assert.equal(read.headers['Cache-Control'], 'no-store');
    assert.deepEqual(JSON.parse(read.body), { fetchedAt: null, items: [] });
    assert.equal((await call(feed, 'HEAD')).status, 200);
    const unsupported = await call(feed, 'PUT');
    assert.equal(unsupported.status, 405);
    assert.equal(unsupported.headers.Allow, 'GET, HEAD, POST');
  }
});

test('Wahlabend X validates the worker envelope and JSON content type before writing', async t => {
  const { directory, feed } = await fixture(t);
  const item = { url: `https://x.com/Interior/status/${snowflake(1)}`, title: 'Meldung' };
  for (const body of ['{', 'null', '{}', '{"items":{}}', JSON.stringify({ items: Array(31).fill(item) }),
    JSON.stringify({ items: [null] }), JSON.stringify({ items: [{ url: item.url }] }),
    JSON.stringify({ items: [{ ...item, title: 123 }] }), JSON.stringify({ items: [{ ...item, title: 'x'.repeat(401) }] })]) {
    assert.equal((await call(feed, 'POST', auth, body)).status, 400);
  }
  for (const contentType of [undefined, 'text/plain', 'application/jsonp']) {
    assert.equal((await call(feed, 'POST', { ...auth, 'content-type': contentType }, '{"items":[]}')).status, 415);
  }
  assert.equal((await call(feed, 'POST', auth, ' '.repeat(161 * 1024))).status, 413);
  await assert.rejects(readFile(join(directory, 'wahlabend-x.json')), { code: 'ENOENT' });
  assert.equal((await call(feed, 'POST', { ...auth, 'content-type': 'application/json; charset=utf-8' }, '{"items":[]}')).status, 204);
});

test('Wahlabend X accepts 30 posts and 400 Unicode characters, merges IDs and bounds the saved feed', async t => {
  const { directory, feed } = await fixture(t);
  const titleStart = 'Escrutinio en España ';
  const title = titleStart + '🗳'.repeat(400 - titleStart.length);
  const items = Array.from({ length: 30 }, (_, i) => ({ url: `https://x.com/Interior/status/${snowflake((i+2)/2)}`, title }));
  // Match Python json.dumps with its default ASCII escaping for supplementary characters.
  const workerBody = JSON.stringify({ items }).replaceAll('🗳', '\\ud83d\\uddf3');
  assert.equal((await call(feed, 'POST', auth, workerBody)).status, 204);
  const newest = { url: `https://x.com/Interior/status/${snowflake(0.5)}`, title: 'Últimos votos en España' };
  assert.equal((await call(feed, 'POST', auth, JSON.stringify({ items: [newest, { ...items[0], title: 'Nuevo escrutinio en España' }] }))).status, 204);
  const stored = JSON.parse(await readFile(join(directory, 'wahlabend-x.json'), 'utf8'));
  assert.equal(stored.items.length, 30);
  assert.equal(stored.items[0].title, 'Últimos votos en España');
  assert.equal(stored.items[1].title, 'Nuevo escrutinio en España');
  assert.equal([...stored.items[2].title].length, 400);
  assert.equal((await call(feed, 'POST', auth, '{"items":[]}')).status, 204);
  const restarted = await createElectionXFeed(directory);
  assert.deepEqual(JSON.parse((await call(restarted, 'GET')).body).items, stored.items);
});

test('Wahlabend X serializes parallel updates and recovers after an unsuccessful disk write', async t => {
  const { directory, feed } = await fixture(t);
  await mkdir(join(directory, 'wahlabend-x.json.tmp'));
  await assert.rejects(call(feed, 'POST', auth, '{"items":[]}'));
  assert.deepEqual(JSON.parse((await call(feed, 'GET')).body), { fetchedAt: null, items: [] });
  await rm(join(directory, 'wahlabend-x.json.tmp'), { recursive: true });
  const updates = Array.from({ length: 5 }, (_, i) => ({ url: `https://x.com/Interior/status/${snowflake(i + 1)}`, title: `Escrutinio en España ${i}` }));
  const results = await Promise.all(updates.map(item => call(feed, 'POST', auth, JSON.stringify({ items: [item] }))));
  assert.ok(results.every(result => result.status === 204));
  assert.equal(JSON.parse((await call(feed, 'GET')).body).items.length, 5);
  await writeFile(join(directory, 'wahlabend-x.token'), `${'ab'.repeat(32)}\n`);
  assert.equal((await call(feed, 'POST', auth, '{"items":[]}')).status, 401);
  assert.equal((await call(feed, 'POST', { ...auth, authorization: `Bearer ${'ab'.repeat(32)}` }, '{"items":[]}')).status, 204);
});

test('Wahlabend X excludes misplaced and day-old hits already present in the saved feed', async t => {
  const { directory } = await fixture(t);
  const samples = [
    ['NickHarrisFWST', 1, 'Cowboys inactives vs. Eagles'],
    ['AntiburocraciaC', 2, 'Testimoni del judici del procés a Sant Just Desvern'],
    ['otro', 3, 'Elecciones generales en Perú'],
    ['interiorgob', 4, 'Apertura de colegios electorales y participación'],
    ['vecino', 5, 'Votació a Cornellà de Llobregat'],
    ['politica', 25, 'Escrutinio de las elecciones en España'],
  ];
  const items = samples.map(([account, age, title]) => ({ url: `https://x.com/${account}/status/${snowflake(age)}`, title }));
  await writeFile(join(directory, 'wahlabend-x.json'), JSON.stringify({ fetchedAt: new Date().toISOString(), items }));
  const feed = await createElectionXFeed(directory);
  assert.deepEqual(JSON.parse((await call(feed, 'GET')).body).items.map(item => item.source), ['@interiorgob', '@vecino']);
  assert.equal((await call(feed, 'POST', auth, JSON.stringify({ items }))).status, 204);
  const saved = JSON.parse(await readFile(join(directory, 'wahlabend-x.json'), 'utf8'));
  assert.deepEqual(saved.items.map(item => item.source), ['@interiorgob', '@vecino']);
});

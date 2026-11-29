import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('Wahlabend X HTTP route accepts the worker POST while preserving reads and other method restrictions', { timeout: 15000 }, async t => {
  const directory = await mkdtemp(join(tmpdir(), 'politik-x-http-'));
  const token = randomBytes(32).toString('hex'); // Independent test secret, never logged or passed on the command line.
  await writeFile(join(directory, 'wahlabend-x.token'), `${token}\n`, { mode: 0o600 });
  const entry = new URL('../src/server.js', import.meta.url).href;
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    globalThis.fetch = async () => { throw new Error('Offline HTTP integration test'); };
    await import(${JSON.stringify(entry)});
  `], { env: { ...process.env, PORT: '0', DATA_DIR: directory }, stdio: ['ignore', 'pipe', 'pipe'] });
  const closed = once(child, 'close');
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
    await closed;
    await rm(directory, { recursive: true, force: true });
  });
  let stderr = '';
  child.stderr.on('data', chunk => { stderr += chunk; });
  const port = await new Promise((resolve, reject) => {
    let stdout = '';
    child.stdout.on('data', chunk => {
      stdout += chunk;
      const match = /Politik läuft auf Port (\d+)/.exec(stdout);
      if (match) resolve(Number(match[1]));
    });
    child.once('error', reject);
    child.once('exit', code => reject(new Error(`HTTP test server exited (${code}): ${stderr}`)));
  });
  const base = `http://127.0.0.1:${port}`;
  const endpoint = `${base}/api/wahlabend/x`;
  const read = await fetch(endpoint);
  assert.equal(read.status, 200);
  assert.equal(read.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await read.json(), { fetchedAt: null, items: [] });
  const head = await fetch(endpoint, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  const anonymous = await fetch(endpoint, { method: 'POST', body: '{"items":[]}', headers: { 'Content-Type': 'application/json' } });
  assert.equal(anonymous.status, 401);
  await anonymous.arrayBuffer();
  const id = ((BigInt(Date.now() - 3600000) - 1288834974657n) << 22n).toString();
  const item = { url: `https://x.com/Interior/status/${id}`, title: 'Elecciones en España' };
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  for (const items of [[item], []]) {
    const uploaded = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify({ items }) });
    assert.equal(uploaded.status, 204);
    assert.equal(await uploaded.text(), '');
  }
  const uploadedRead = await fetch(endpoint);
  const saved = await uploadedRead.json();
  assert.ok(saved.fetchedAt);
  assert.equal(saved.items[0].url, item.url);
  assert.equal(saved.items[0].title, item.title);
  const otherPost = await fetch(`${base}/healthz`, { method: 'POST' });
  assert.equal(otherPost.status, 405);
  assert.equal(otherPost.headers.get('allow'), 'GET, HEAD');
  await otherPost.arrayBuffer();
  const unsupported = await fetch(endpoint, { method: 'DELETE' });
  assert.equal(unsupported.status, 405);
  assert.equal(unsupported.headers.get('allow'), 'GET, HEAD, POST');
  await unsupported.arrayBuffer();
});

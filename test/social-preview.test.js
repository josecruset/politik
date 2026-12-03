import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('social crawlers receive share metadata and a public full-size PNG without JavaScript', { timeout: 15000 }, async t => {
  const directory = await mkdtemp(join(tmpdir(), 'politik-social-'));
  const entry = new URL('../src/server.js', import.meta.url).href;
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    Date.now = () => Date.parse('2026-11-29T18:00:00Z');
    globalThis.fetch = async () => { throw new Error('Offline social preview test'); };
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
    child.once('exit', code => reject(new Error(`HTTP server exited (${code}): ${stderr}`)));
  });
  const base = `http://127.0.0.1:${port}`;
  const headers = { 'User-Agent': 'facebookexternalhit/1.1' };
  for (const path of ['/', '/wahlabend', '/wahlabend/']) {
    const response = await fetch(base + path, { headers });
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
    assert.match(html, /<meta property="og:image:width" content="1200">/);
    assert.match(html, /<meta property="og:image:height" content="630">/);
    const image = new URL(/<meta property="og:image" content="([^"]+)">/.exec(html)[1]);
    assert.equal(image.origin, 'https://politik.cruset.com');
    const asset = await fetch(base + image.pathname, { headers });
    assert.equal(asset.status, 200);
    assert.equal(asset.headers.get('content-type'), 'image/png');
    const bytes = Buffer.from(await asset.arrayBuffer());
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(bytes.readUInt32BE(16), 1200);
    assert.equal(bytes.readUInt32BE(20), 630);
    assert.ok(bytes.length < 300_000);
    if (path !== '/') {
      assert.equal((html.match(/<h1\b/g) || []).length, 1);
      assert.match(html, /id="election-phase"/);
      assert.match(html, /id="livestreams"/);
      assert.match(html, /id="wahlbeteiligung"/);
    }
  }
  for (const [path, total] of [['/', 9], ['/?lang=es', 8]]) {
    const html = await (await fetch(base + path)).text();
    const images = [...html.matchAll(/src="(\/polling-banner\/[^"]+)"/g)].map(([, image]) => image);
    assert.equal(images.length, total);
    await Promise.all(images.map(async image => {
      const asset = await fetch(base + image, { method: 'HEAD' });
      assert.equal(asset.status, 200, image);
      assert.match(asset.headers.get('content-type'), image.endsWith('.png') ? /^image\/png/ : /^image\/svg\+xml/);
    }));
  }
  const head = await fetch(base + '/wahlabend-social-20261129.png', { method: 'HEAD', headers });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-type'), 'image/png');
  assert.equal((await head.arrayBuffer()).byteLength, 0);
});

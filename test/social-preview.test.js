import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { request } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('social crawlers receive share metadata and a public full-size PNG without JavaScript', { timeout: 15000 }, async t => {
  const directory = await mkdtemp(join(tmpdir(), 'politik-social-'));
  const entry = new URL('../src/server.js', import.meta.url).href;
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    Date.now = () => Date.parse('2026-12-03T10:00:00Z');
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
  const requestAs = (host, path, method = 'GET', extraHeaders = {}) => new Promise((resolve, reject) => {
    const req = request(base + path, { method, headers: { ...extraHeaders, Host: host } }, response => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', chunk => { body += chunk; });
      response.on('end', () => resolve({ status: response.statusCode, headers: response.headers, body }));
      response.on('error', reject);
    });
    req.on('error', reject);
    req.end();
  });
  const germanHost = 'politik.cruset.com';
  const spanishHost = 'politica.cruset.com';
  const previews = [
    [germanHost, '/', 'de_DE', 'Deutschland im Umfragevergleich', 'umfragen-de-v1.png'],
    [spanishHost, '/', 'es_ES', 'España en las encuestas', 'encuestas-es-v1.png'],
    [germanHost, '/wahlabend', 'de_DE', 'Spaniens Parlamentswahl 29N', 'wahlabend-29n-de-v1.png'],
    [spanishHost, '/wahlabend/', 'es_ES', 'Elecciones generales 29N', 'elecciones-29n-es-v1.png'],
  ];
  for (const [host, path, locale, title, filename] of previews) {
    const { status, body: html } = await requestAs(host, path, 'GET', headers);
    assert.equal(status, 200);
    const meta = key => new RegExp(`(?:property|name)="${key}" content="([^"]+)"`).exec(html)?.[1];
    const image = new URL(meta('og:image'));
    assert.equal(image.href, `https://${host}/social/${filename}`);
    assert.equal(meta('og:locale'), locale);
    assert.equal(meta('og:url'), `https://${host}${path === '/' ? '/' : '/wahlabend'}`);
    assert.match(meta('og:title'), new RegExp(title));
    assert.ok(meta('og:description'));
    assert.ok(meta('og:image:alt'));
    assert.equal(meta('og:image:width'), '1200');
    assert.equal(meta('og:image:height'), '630');
    assert.equal(meta('twitter:card'), 'summary_large_image');
    assert.equal(meta('twitter:title'), meta('og:title'));
    assert.equal(meta('twitter:description'), meta('og:description'));
    assert.equal(meta('twitter:image'), image.href);
    const asset = await fetch(base + image.pathname, { headers });
    assert.equal(asset.status, 200);
    assert.equal(asset.headers.get('content-type'), 'image/png');
    const bytes = Buffer.from(await asset.arrayBuffer());
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(bytes.readUInt32BE(16), 1200);
    assert.equal(bytes.readUInt32BE(20), 630);
    assert.ok(bytes.length < 300_000);
    if (path === '/') {
      assert.match(html, /home-election-cta/);
    } else {
      assert.equal((html.match(/<h1\b/g) || []).length, 1);
      assert.match(html, /id="election-phase"/);
      assert.match(html, /id="livestreams"/);
      assert.match(html, /id="wahlbeteiligung"/);
    }
  }
  for (const [path, heading] of [
    ['/parteiprogramme?partei=csu', 'Christlich-Soziale Union in Bayern'],
    ['/themenvergleich?thema=Kosten%2FL%C3%B6hne%2FPreise', 'Kosten/Löhne/Preise'],
  ]) {
    const page = await requestAs(germanHost, path);
    assert.equal(page.status, 200);
    assert.equal(page.headers['content-language'], 'de');
    assert.ok(page.body.includes(`<h2>${heading}</h2>`));
    assert.equal((await requestAs(germanHost, path, 'HEAD')).body, '');
  }
  assert.match((await requestAs(germanHost, '/programs.css')).headers['content-type'], /^text\/css/);
  for (const [path, title] of [
    ['/programas?partido=sumar', 'Frente Amplio · coalición de Sumar'],
    ['/comparador?tema=vivienda', 'Vivienda'],
  ]) {
    const page = await requestAs(spanishHost, path);
    assert.equal(page.status, 200);
    assert.equal(page.headers['content-language'], 'es');
    assert.ok(page.body.includes(`<h2>${title}</h2>`));
    assert.ok(page.body.includes(`href="https://${spanishHost}${path}"`));
  }
  for (const [path, title] of [
    ['/us/platforms?party=republicans', 'Republican Party'],
    ['/us/issues?topic=healthcare', 'Health care'],
  ]) {
    const page = await requestAs(germanHost, path);
    assert.equal(page.status, 200);
    assert.equal(page.headers['content-language'], 'en');
    assert.ok(page.body.includes(`<h2>${title}</h2>`));
    assert.ok(page.body.includes(`href="https://${germanHost}${path}"`));
  }
  const views = [
    { host: germanHost, language: 'de', other: spanishHost, target: 'Español', title: 'Deutschland im Umfragevergleich' },
    { host: spanishHost, language: 'es', other: germanHost, target: 'Deutsch', title: 'España en las encuestas' },
  ];
  for (const { host, language, other, target, title } of views) {
    const response = await requestAs(host, '/?country=es&region=congreso&months=3');
    assert.equal(response.status, 200);
    assert.equal(response.headers['content-language'], language);
    assert.equal(response.headers['x-robots-tag'], undefined);
    const html = response.body;
    assert.doesNotMatch(html, /<meta name="robots"[^>]*noindex/i);
    assert.ok(html.includes(`<html lang="${language}">`));
    assert.ok(html.includes(`<link rel="canonical" href="https://${host}/">`));
    assert.ok(html.includes(`<link rel="alternate" hreflang="${language}" href="https://${host}/">`));
    assert.ok(html.includes(`href="https://${other}/?country=es&amp;region=congreso&amp;months=3"`));
    assert.ok(html.includes(`>${target}</a>`));
    assert.ok(html.includes(`id="polling-banner-title">${title}</h2>`));
    assert.doesNotMatch(html, /href="\/[^"]*lang=/);
    const election = await requestAs(host, '/wahlabend/');
    assert.equal(election.headers['content-language'], language);
    assert.ok(election.body.includes(`<link rel="canonical" href="https://${host}/wahlabend">`));
    assert.equal(election.headers['x-robots-tag'], undefined);

    const robots = await requestAs(host, '/robots.txt');
    assert.equal(robots.status, 200);
    assert.equal(robots.body, `User-agent: *\nAllow: /\n\nSitemap: https://${host}/sitemap.xml\n`);
    const sitemap = await requestAs(host, '/sitemap.xml');
    assert.equal(sitemap.status, 200);
    assert.match(sitemap.headers['content-type'], /^application\/xml/);
    const locations = [...sitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, location]) => location);
    assert.deepEqual(locations, [`https://${host}/`, `https://${host}/wahlabend`,
      ...(language === 'de' ? [`https://${host}/parteiprogramme`, `https://${host}/themenvergleich`, `https://${host}/parteienkompass`, `https://${host}/us/platforms`, `https://${host}/us/issues`] : [`https://${host}/programas`, `https://${host}/comparador`])]);
    const llms = await requestAs(host, '/llms.txt');
    assert.equal(llms.status, 200);
    assert.match(llms.headers['content-type'], /^text\/plain/);
    assert.equal(llms.headers['content-language'], language);
    assert.match(llms.body, /^# POLITIK\.\n\n> /);
    assert.match(llms.body, language === 'de' ? /## Startpunkte/ : /## Páginas principales/);
    assert.ok(llms.body.includes(`https://${host}/wahlabend`));
    const llmsHead = await requestAs(host, '/llms.txt', 'HEAD');
    assert.equal(llmsHead.headers['content-language'], language);
    assert.equal(llmsHead.body, '');
  }
  for (const method of ['GET', 'HEAD']) {
    const response = await requestAs(germanHost, '/wahlabend?lang=es&gemeinde=08019', method);
    assert.equal(response.status, 301);
    assert.equal(response.headers.location, `https://${spanishHost}/wahlabend?gemeinde=08019`);
  }
  const redirect = await requestAs(spanishHost, '/?lang=de&country=us&region=generic-ballot');
  assert.equal(redirect.status, 301);
  assert.equal(redirect.headers.location, `https://${germanHost}/?country=us&region=generic-ballot`);
  const context = await requestAs(spanishHost, '/api/context?country=es&region=congreso&lang=es');
  assert.equal(context.status, 200);
  assert.match(context.headers['x-robots-tag'], /noindex/);
  const localPreview = await fetch(base);
  assert.match(localPreview.headers.get('x-robots-tag'), /noindex/);
  const head = await fetch(base + '/wahlabend-social-20261129.png', { method: 'HEAD', headers });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-type'), 'image/png');
  assert.equal((await head.arrayBuffer()).byteLength, 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { localizePage } from '../src/site-language.js';
import { renderPrograms } from '../src/programs.js';
import { usPrograms, usIssues, pollSource } from '../src/content/programs-us.js';

const page = path => renderPrograms(new URL(path, 'https://politik.cruset.com'));

test('both dashboard languages show the same ranked US links and survey source', async () => {
  const template = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  for (const language of ['de', 'es']) {
    const html = localizePage(template, language, new URL('https://politik.cruset.com/?country=us'));
    assert.equal((html.match(/href="\/us\/issues\?topic=/g) || []).length, 16);
    assert.ok(html.includes(pollSource));
    for (const id of Object.keys(usPrograms)) assert.ok(html.includes('/us/platforms?party=' + id));
    for (const [key, row] of Object.entries(usIssues)) {
      assert.ok(html.includes('/us/issues?topic=' + key));
      assert.ok(html.includes(row[language === 'es' ? 3 : 2]));
    }
  }
});

test('US platforms and issue views agree on proposals, source pages and coverage gaps', () => {
  assert.deepEqual(Object.values(usIssues).map(([share]) => share), [84,73,68,62,59,57,54,52,46,45,44,43,41,36,36,23]);
  for (const [id, party] of Object.entries(usPrograms)) {
    const path = '/us/platforms?party=' + id;
    const profile = page(path);
    for (const value of [party.name, party.vision, party.values, party.priorities, party.finance, party.source]) assert.ok(profile.includes(value));
    assert.deepEqual(Object.keys(party.positions), Object.keys(usIssues));
    for (const [key, entry] of Object.entries(party.positions)) {
      const issue = '/us/issues?topic=' + key;
      const html = page(issue);
      assert.ok(html.includes(path) && profile.includes(issue));
      assert.ok(html.includes(`<h2>${usIssues[key][1]}</h2>`));
      assert.equal((html.match(/class="us-position"/g) || []).length, 2);
      if (!entry) {
        assert.equal(key, 'investigations');
        assert.match(html, /predates this administration/);
        continue;
      }
      const [first, text, ...extra] = entry;
      assert.ok(html.includes(text) && profile.includes(text));
      for (const n of [first, ...extra]) {
        assert.ok(n > 0 && n <= (id === 'democrats' ? 92 : 28));
        assert.ok(html.includes(party.source + '#page=' + n));
      }
    }
  }
  assert.equal(page('/us/platforms?party=constructor'), page('/us/platforms'));
  assert.equal(page('/us/issues?topic=%3Cscript%3E'), page('/us/issues'));
});

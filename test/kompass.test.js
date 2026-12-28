import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPrograms } from '../src/programs.js';
import { questions, parties, democracy, dimensions } from '../public/kompass-data.js';
import { ranking, profile } from '../public/kompass-model.js';
import { topics } from '../src/context.js';

test('German navigation, all FGW themes and ten additional democracy theses', () => {
  const page = path => renderPrograms(new URL(path, 'https://politik.cruset.com'));
  assert.match(page('/themenvergleich'), /href="\/parteienkompass"/);
  assert.match(page('/parteienkompass'), /src="\/kompass.js"/);
  assert.equal(questions.length, 50);
  assert.equal(new Set(questions.map(q => q.text)).size, 50);
  assert.equal(questions.filter(q => q.topic === democracy).length, 10);
  for (const topic of topics.series.find(s => s.id === 'fgw').topics) assert.ok(questions.some(q => q.topic === topic));
  assert.equal(parties.length, 7);
  for (const q of questions) {
    assert.equal(q.positions.length, parties.length);
    if (q.topic === democracy) assert.ok(dimensions[q.dimension]);
    else assert.ok(q.positions.some(Boolean));
    for (const p of q.positions.filter(Boolean)) assert.ok(p.note && p.link.startsWith('https://') && Math.abs(p.value) === 2);
  }
});
test('neutral, missing positions, skipped answers, zero and full match', () => {
  for (const x of [-2,-1,0,1,2]) {
    const rows = ranking([x], new Set(), 1);
    assert.equal(rows.find(r=>r.name==='SPD').score, 50+25*x);
    assert.equal(rows.find(r=>r.name==='AfD').score, 50-25*x);
  }
  assert.ok(ranking([], new Set(), 1).every(r=>!r.count && r.score===null));
  assert.equal(ranking([null,2], new Set(), 1).find(r=>r.name==='SPD').score,null);
});
test('star and block multiply, profile uses all answered democracy questions regardless of coverage', () => {
  const a = [2];
  a[40]=2; a[45]=-2;
  const score = f => ranking(a,new Set([40]),f).find(r=>r.name==='AfD').score;
  assert.equal(score(0),0);
  assert.equal(score(1),67);
  assert.equal(score(2),80);
  assert.deepEqual(profile(a),{count:2,score:50});
  assert.equal(profile(a,2).score,0);
  assert.equal(profile(a,3).score,null);
  assert.equal(ranking(a,new Set(),1,democracy).find(r=>r.name==='AfD').score,100);
});

test('all theses have a sourced explanation including the three requested benchmarks', () => {
  for (const q of questions) {
    assert.ok(q.background.length > 80, q.text);
    assert.equal(new URL(q.source).protocol, 'https:');
  }
  assert.equal(new Set(questions.map(q => q.background)).size, questions.length);
  const info = term => questions.find(q => q.text.includes(term)).background;
  assert.match(info('Mindestlohn'), /13,90.*14,60/);
  assert.match(info('Mietpreisbremse'), /Ende 2029/);
  assert.match(info('Stromsteuer'), /2,05 Cent.*0,1 Cent/);
});

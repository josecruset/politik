import test from 'node:test';
import assert from 'node:assert/strict';
import { feedStatus, pollWindow } from '../src/feed-status.js';

const now = Date.parse('2026-11-28T09:00:00Z');

test('source coverage and transport status use different dates and publication cadences', () => {
  const entry = { data: { latestPollDate: '2026-10-09', fetchedAt: new Date(now).toISOString() } };
  assert.equal(feedStatus({ id: 'congreso', country: 'es' }, entry, now).coverageDelayed, true);
  assert.equal(feedStatus({ id: 'congreso', country: 'es' }, entry, now).refreshStatus, 'ok');
  entry.data.latestPollDate = '2026-06-05';
  entry.lastError = 'offline';
  assert.equal(feedStatus({ id: 'barcelona', country: 'es' }, entry, now).coverageDelayed, false);
  assert.equal(feedStatus({ id: 'barcelona', country: 'es' }, entry, now).refreshStatus, 'failed');
  assert.equal(feedStatus({ id: 'barcelona', country: 'es' }, { ...entry, pending: true }, now).refreshStatus, 'refreshing');
});

test('period requests omit older observations but keep the current point and the election date separately', () => {
  const points = [{ date: '1977-05-09', values: {} }, { date: '2026-11-23', values: {} }];
  const data = { points, elections: [{ date: '1977-05-03' }, { date: '2026-11-29' }], approval: [], observationDates: points.map(p => p.date) };
  const latest = pollWindow(data, 3);
  assert.deepEqual(latest.window, { from: '2026-09-01', to: '2026-11-30', firstDate: '1977-05-03', lastDate: '2026-11-29', latestFrom: '2026-09-01' });
  assert.deepEqual(latest.points, [points[1]]);
  assert.deepEqual(latest.observationDates, ['2026-11-23']);
  const history = pollWindow(data, 3, '1970-05-27');
  assert.equal(history.window.from, '1977-05-01');
  assert.deepEqual(history.points, [points[0]]);
  assert.deepEqual(history.elections, [data.elections[0]]);
  assert.equal(history.currentPoint, points[1]);
});

import { DAY } from './data.js';

export const REFRESH_INTERVAL = 15 * 60_000;

export function feedStatus(region, entry, now = Date.now()) {
  const { data, pending, lastError, lastAttempt } = entry;
  const latestPollDate = data?.latestPollDate || null;
  const fetchedAt = data?.fetchedAt || null;
  const published = Date.parse(latestPollDate);
  const cycleClosed = region.country === 'us' && published >= Date.UTC(2026, 9, 27) && now >= Date.UTC(2026, 10, 4)
    || region.id === 'congreso' && published >= Date.UTC(2026, 10, 20) && published <= Date.UTC(2026, 10, 29) && now >= Date.UTC(2026, 10, 29);
  const maxDays = region.id === 'barcelona' ? 220 : region.id === 'katalonien' ? 70 : region.id === 'bundestag' ? 14 : region.id === 'congreso' ? 21 : 120;
  const coverageDelayed = !cycleClosed && Boolean(data && Number.isFinite(published) && now - published > maxDays * DAY);
  const refreshStatus = pending ? 'refreshing' : lastError ? 'failed' : !data ? 'unavailable'
    : !Number.isFinite(Date.parse(fetchedAt)) || now - Date.parse(fetchedAt) > REFRESH_INTERVAL * 2 ? 'overdue' : 'ok';
  return { refreshStatus, coverageDelayed, cycleClosed, latestPollDate, fetchedAt, lastAttemptAt: lastAttempt ? new Date(lastAttempt).toISOString() : null };
}

export function pollWindow(data, months, from) {
  const { points, elections, approval, observationDates } = data;
  const currentPoint = points.at(-1);
  const firstDate = [points[0].date, ...elections.map(e => e.date), ...approval.filter(series => series.points.length).map(series => series.points[0].date)].sort()[0];
  const lastDate = [currentPoint.date, ...elections.map(e => e.date), ...approval.filter(series => series.points.length).map(series => series.points.at(-1).date)].sort().at(-1);
  const latest = new Date(lastDate);
  latest.setUTCDate(1);
  latest.setUTCMonth(latest.getUTCMonth() - months + 1);
  const latestFrom = latest.toISOString().slice(0, 10);
  const start = from && from < latestFrom ? new Date(from) : latest;
  start.setUTCDate(1);
  const earliest = new Date(firstDate);
  earliest.setUTCDate(1);
  const safeStart = new Date(Math.max(start.getTime(), earliest.getTime()));
  const end = new Date(safeStart);
  end.setUTCMonth(end.getUTCMonth() + months);
  end.setUTCDate(0);
  const window = { from: safeStart.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10), firstDate, lastDate, latestFrom };
  const contains = date => date >= window.from && date <= window.to;
  return {
    ...data, window, currentPoint, points: points.filter(p => contains(p.date)), elections: elections.filter(e => contains(e.date)),
    approval: approval.map(series => ({ ...series, points: series.points.filter(p => contains(p.date)) })),
    ...(data.stateObservations ? { stateObservations: data.stateObservations.filter(p => contains(p.date)) } : {}),
    ...(observationDates ? { observationDates: observationDates.filter(contains) } : {}),
  };
}

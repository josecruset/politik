import { readFile } from 'node:fs/promises';

const { elections, sources } = JSON.parse(await readFile(new URL('./content/election-electorates.json', import.meta.url), 'utf8'));

// For cumulative ballots, use valid ballots where available. Bavaria reports
// valid and total votes across both votes, so weight turnout by their ratio.
export function electionElectorate(eligible, voted, valid, totalVotes = voted) {
  if (![eligible, voted, valid, totalVotes].every(Number.isSafeInteger) ||
      eligible <= 0 || voted < 0 || voted > eligible ||
      totalVotes < voted || valid < 0 || valid > totalVotes) return null;
  return {
    validShare: totalVotes > 0 ? voted / eligible * (valid / totalVotes) : 0,
    nonVoterShare: (eligible - voted) / eligible,
  };
}

export function officialElectorate(region, date) {
  const counts = elections[region]?.[date];
  if (!counts) return null;
  const electorate = electionElectorate(...counts);
  if (!electorate) return null;
  const source = region === 'bayern' && date === '1946-12-01' ? 'bayern-1946'
    : region === 'berlin' && date === '2021-09-26' ? 'berlin-2021'
    : region === 'bundestag' && date === '2021-09-26' ? 'bundestag-2021'
    : sources[region] ? region : 'landtage';
  return { ...electorate, sourceUrl: sources[source] };
}

export function congresoElectorate(data) {
  const { turnout, totals } = data;
  if (!Number.isSafeInteger(totals?.valid) || !Number.isSafeInteger(totals.null)) return null;
  const voted = totals.valid + totals.null;
  // Match the census to the same ballots used for the party percentages.
  if (turnout?.voters === voted) {
    const electorate = electionElectorate(turnout.census, voted, totals.valid);
    if (electorate) return electorate;
  }
  if (turnout?.provisional?.voters === voted) {
    const electorate = electionElectorate(turnout.provisional.census_counted, voted, totals.valid);
    if (electorate) return { ...electorate, partial: true };
  }
  return null;
}

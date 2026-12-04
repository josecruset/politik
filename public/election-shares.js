export const nonVoterParty = { id: 'election-non-voters', label: 'Nichtwähler', color: '#808990' };

export const shareOfElectorate = (percent, electorate) =>
  Number.isFinite(percent) ? percent * electorate.validShare : percent;

export function sharesWithNonVoters(rows, electorate, label = nonVoterParty.label) {
  if (!electorate) return rows;
  return [
    { label, pct: electorate.nonVoterShare * 100 },
    ...rows.map(row => ({ ...row, pct: shareOfElectorate(row.pct, electorate) })),
  ].sort((a, b) => b.pct - a.pct);
}

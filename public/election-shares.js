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

export function congresoVoteBreakdown(partyResults, electorate) {
  // The feed divides candidate votes by all valid votes, including blank ballots.
  const blank = 100 - partyResults.reduce((sum, party) => sum + party.pct, 0);
  const rows = [...partyResults, { kind: 'blank', label: 'Leere Stimmzettel', pct: blank }];
  const shares = electorate ? rows.map(row => ({ ...row, pct: shareOfElectorate(row.pct, electorate) })) : rows;
  if (electorate) {
    shares.push(
      { kind: 'non-voters', label: nonVoterParty.label, pct: electorate.nonVoterShare * 100 },
      { kind: 'invalid', label: 'Ungültige Stimmen', pct: (1 - electorate.validShare - electorate.nonVoterShare) * 100 },
    );
  }
  return shares.filter(row => row.pct > 1e-8).sort((a, b) => b.pct - a.pct);
}

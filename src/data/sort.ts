import type { LeaderboardCharacter } from "~/server/results";

export function getPercentage({ wins, losses }: LeaderboardCharacter) {
  const total = wins + losses;
  return total ? (wins / total) * 100 : 0;
}

function compareWins(a: LeaderboardCharacter, b: LeaderboardCharacter) {
  return b.wins - a.wins || a.id - b.id;
}

export function sortByVotes(waifus: LeaderboardCharacter[]) {
  return [...waifus].sort(compareWins);
}

export function sortByPerc(waifus: LeaderboardCharacter[]) {
  return [...waifus].sort(
    (a, b) => getPercentage(b) - getPercentage(a) || compareWins(a, b),
  );
}

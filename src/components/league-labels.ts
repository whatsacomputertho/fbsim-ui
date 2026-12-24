import type { PlayoffStatus } from '@whatsacomputertho/fbsim-core/web';

/**
 * How the UI names a conference or division in a heading: "East Conference", "North Division".
 * fbsim-core's names are bare ("East"; "Default" for the conference and division it creates when
 * a season is scheduled without any), so the UI adds the word unless the name already ends
 * with it.
 */
export function conferenceLabel(name: string): string {
  return withWord(name, 'Conference');
}

export function divisionLabel(name: string): string {
  return withWord(name, 'Division');
}

function withWord(name: string, word: string): string {
  const trimmed = name.trim();
  return trimmed.toLowerCase().endsWith(word.toLowerCase()) ? trimmed : `${trimmed} ${word}`;
}

/** The seed a playoff status holds, or null for teams out of position. */
export function seedOf(status: PlayoffStatus): number | null {
  if (status === 'ClinchedTopSeed') return 1;
  if (typeof status === 'object' && 'ClinchedPlayoffs' in status) {
    return status.ClinchedPlayoffs.current_seed;
  }
  if (typeof status === 'object' && 'InPlayoffPosition' in status) {
    return status.InPlayoffPosition.current_seed;
  }
  return null;
}

/** A playoff status in a word or two, for a stat card: "Seed #1", "In the hunt", "Eliminated". */
export function playoffStatusShort(status: PlayoffStatus): string {
  const seed = seedOf(status);
  if (seed !== null) return `Seed #${seed}`;
  return status === 'Eliminated' ? 'Eliminated' : 'In the hunt';
}

/** The rounds a single-elimination bracket of `teams` teams needs (byes fill the first). */
export function bracketRounds(teams: number): number {
  return teams > 1 ? Math.ceil(Math.log2(teams)) : 0;
}

/** A round's name, counted back from the last: Championship, Semifinals, Quarterfinals. */
export function roundName(round: number, total: number): string {
  const fromEnd = total - 1 - round;
  if (fromEnd === 0) return 'Championship';
  if (fromEnd === 1) return 'Semifinals';
  if (fromEnd === 2) return 'Quarterfinals';
  return `Round ${round + 1}`;
}

/** 1 → "1st", 2 → "2nd", 11 → "11th": a place in a division or table. */
export function ordinal(place: number): string {
  const tens = place % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][place % 10] ?? 'th');
  return `${place}${suffix}`;
}

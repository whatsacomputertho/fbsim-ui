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

import type { LeagueTeamRecord } from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type { TeamListGroup, TeamListTeam } from '../components/wact-team-list.js';
import { conferenceLabel, divisionLabel } from '../components/league-labels.js';
import { scheduleIssue } from '../components/core-stand-ins.js';
import type { SeasonTeam } from './season-view.js';

/** `LeagueSeason.standings`: `[teamId, record]` pairs in fbsim-core's order. */
export type Standings = readonly (readonly [number, LeagueTeamRecord])[];

/**
 * The group the teams show in before the season has conferences: fbsim-core creates a
 * "Default" conference with one division when it schedules a season without any.
 */
export const DEFAULT_GROUP_ID = 'default';
export const DEFAULT_CONFERENCE_LABEL = conferenceLabel('Default');

/** Teams outside every division, possible in a league file built with the CLI. */
export const UNASSIGNED_GROUP_ID = 'unassigned';

/** Where a team sits: its conference and division, by index in `LeagueSeason.conferences`. */
export interface Placement {
  conference: number;
  division: number;
}

export function placementOf(
  conferences: readonly ConferenceData[],
  teamId: number,
): Placement | null {
  for (const [conference, data] of conferences.entries()) {
    const division = data.divisions.findIndex((d) => d.teams.includes(teamId));
    if (division !== -1) return { conference, division };
  }
  return null;
}

/** "East Conference · North Division" for a placement. */
export function placementText(conferences: readonly ConferenceData[], at: Placement): string {
  const conference = conferences[at.conference];
  const division = conference?.divisions[at.division];
  return [conference && conferenceLabel(conference.name), division && divisionLabel(division.name)]
    .filter(Boolean)
    .join(' · ');
}

/**
 * The team's place in its division, counting in the standings' order (fbsim-core's division
 * standings are its standings filtered to the division), or null outside every division.
 */
export function divisionPlace(
  conferences: readonly ConferenceData[],
  standings: Standings,
  teamId: number,
): number | null {
  const at = placementOf(conferences, teamId);
  if (!at) return null;
  const members = new Set(conferences[at.conference].divisions[at.division].teams);
  const order = standings.map(([id]) => id).filter((id) => members.has(id));
  const index = order.indexOf(teamId);
  return index === -1 ? null : index + 1;
}

/**
 * The season's teams as `wact-team-list` groups, one per conference, each in the standings'
 * order (so a rank is the place in the conference). Before there are conferences, every team is
 * in the Default Conference; teams outside every division come last, under "Unassigned".
 */
export function conferenceGroups(
  conferences: readonly ConferenceData[],
  standings: Standings,
  teams: ReadonlyMap<number, SeasonTeam>,
): TeamListGroup[] {
  const { order, entry } = listEntries(standings, teams);
  if (conferences.length === 0) {
    return [{ id: DEFAULT_GROUP_ID, label: DEFAULT_CONFERENCE_LABEL, teams: order.map(entry) }];
  }
  const groups: TeamListGroup[] = conferences.map((conference, index) => {
    const members = new Set(conference.divisions.flatMap((d) => d.teams));
    return {
      id: String(index),
      label: conferenceLabel(conference.name),
      teams: order.filter((id) => members.has(id)).map(entry),
    };
  });
  const unassigned = order.filter((id) => placementOf(conferences, id) === null);
  if (unassigned.length > 0) {
    groups.push({
      id: UNASSIGNED_GROUP_ID,
      label: 'Unassigned',
      teams: unassigned.map(entry),
      actions: false,
      hint: 'Open a team to place it',
    });
  }
  return groups;
}

/**
 * The season's teams in the standings' order, then any team the standings do not list yet (by
 * id), and the `wact-team-list` entry for each: team, record and mark.
 */
export function listEntries(
  standings: Standings,
  teams: ReadonlyMap<number, SeasonTeam>,
): { order: number[]; entry: (id: number) => TeamListTeam } {
  const records = new Map(standings.map(([id, record]) => [id, record]));
  const order = [
    ...standings.map(([id]) => id).filter((id) => teams.has(id)),
    ...[...teams.keys()].filter((id) => !records.has(id)).sort((a, b) => a - b),
  ];
  const entry = (id: number): TeamListTeam => {
    const team = teams.get(id) ?? null;
    return {
      id,
      team,
      record: records.get(id) ?? null,
      mark: team ? { logo: team.logo, color: team.color } : null,
    };
  };
  return { order, entry };
}

/**
 * Whether the UI names a conference's divisions: only with two or more. A conference saved
 * without divisions has one, because fbsim-core places teams only in divisions.
 */
export function showsDivisions(conference: ConferenceData): boolean {
  return conference.divisions.length > 1;
}

/**
 * Where a division is, as a heading: "East Conference · South Division", or "East Conference"
 * for the one division of a conference that does not name its divisions.
 */
export function divisionPlaceText(conference: ConferenceData, division: number): string {
  const name = conference.divisions[division]?.name;
  return showsDivisions(conference) && name !== undefined
    ? `${conferenceLabel(conference.name)} · ${divisionLabel(name)}`
    : conferenceLabel(conference.name);
}

/** What the UI calls a division: "North Division", or the conference for its one division. */
export function divisionName(conference: ConferenceData, division: number): string {
  const name = conference.divisions[division]?.name;
  return showsDivisions(conference) && name !== undefined
    ? divisionLabel(name)
    : conferenceLabel(conference.name);
}

/** `wact-league-intent` from the season team views: add a team, or move one. */
export type SeasonTeamIntent =
  | {
      type: 'season-team-add';
      year: number;
      /** The league team to add, or null for a new league team (`newLeagueTeam`). */
      teamId: number | null;
      newLeagueTeam: boolean;
      /** The team as the form has it: fbsim-core's team with its logo and color. */
      team: SeasonTeam;
      /** The conference it joins, by index; null before the season has conferences. */
      conference: number | null;
    }
  | {
      type: 'season-team-assign';
      year: number;
      teamId: number;
      conference: number;
      division: number;
    };

/**
 * Where a team sits, in a few words for a card: "East · North", the conference alone when it
 * shows no divisions ("West Conference"), the Default Conference before there are conferences,
 * or "Unassigned".
 */
export function shortPlacementText(conferences: readonly ConferenceData[], teamId: number): string {
  if (conferences.length === 0) return DEFAULT_CONFERENCE_LABEL;
  const at = placementOf(conferences, teamId);
  if (!at) return 'Unassigned';
  const conference = conferences[at.conference];
  return showsDivisions(conference)
    ? `${conference.name} · ${conference.divisions[at.division].name}`
    : conferenceLabel(conference.name);
}

/** The teams outside every division once the season has conferences, by id. */
export function unplacedTeams(
  teams: ReadonlyMap<number, unknown>,
  conferences: readonly ConferenceData[],
): number[] {
  if (conferences.length === 0) return [];
  return [...teams.keys()].filter((id) => placementOf(conferences, id) === null);
}

/** "Lions", "Lions and Packers", "Lions, Packers and Bears". */
function nameList(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/**
 * Why the season cannot be scheduled yet, or null: fbsim-core's own checks, then the UI's rule
 * that every team is placed once the season has conferences (the core would leave a team in no
 * division out of the schedule).
 */
export function scheduleBlock(
  teams: ReadonlyMap<number, SeasonTeam>,
  conferences: readonly ConferenceData[],
): string | null {
  const issue = scheduleIssue(teams.size, conferences);
  if (issue) return issue;
  const unplaced = unplacedTeams(teams, conferences);
  if (unplaced.length === 0) return null;
  const names = unplaced.map((id) => teams.get(id)?.name ?? `Team ${id}`);
  return `${nameList(names)} ${names.length === 1 ? 'needs' : 'need'} a conference first.`;
}

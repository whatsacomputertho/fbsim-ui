import '../register.js';
import {
  FootballTeam,
  League,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
  Rng,
} from '@whatsacomputertho/fbsim-core/web';
import type { LeagueTeamRecord } from '@whatsacomputertho/fbsim-core/web';
import {
  WACTTeamList,
  type TeamListGroup,
  type TeamListGroupDetail,
  type TeamListTeam,
  type TeamListTeamOpenDetail,
} from '../components/wact-team-list.js';
import { conferenceLabel, divisionLabel } from '../components/league-labels.js';
import { initFbsimCore } from '../services/fbsim-core.js';
import { markOf } from './shared.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTTeamList.tagName)]);

// Casts: these bindings return `any` (doc/fbsim-core-requests.md, request 3).
type Teams = Map<number, FootballTeam>;
type Standings = [number, LeagueTeamRecord][];
type Conferences = { name: string; divisions: { name: string; teams: number[] }[] }[];

const NAMES = ['Bears', 'Lions', 'Packers', 'Vikings', 'Steelers', 'Ravens', 'Browns', 'Bengals'];
const LAYOUT: [string, [string, number[]][]][] = [
  [
    'East',
    [
      ['North', [0, 3]],
      ['South', [1, 2]],
    ],
  ],
  [
    'West',
    [
      ['North', [4, 7]],
      ['South', [5, 6]],
    ],
  ],
];
const SCHEDULE = {
  weeks: 3,
  shift: undefined,
  permute: undefined,
  division_games: undefined,
  conference_games: undefined,
  cross_conference_games: undefined,
};
const team = (name: string, id: number): FootballTeam =>
  FootballTeam.fromOveralls(name, name.slice(0, 3), 50 + id * 5, 60);

const rng = Rng.fromSeed(21n);

// A league of four teams with one season played: the league teams and their championships.
const league = new League();
for (let id = 0; id < 4; id++) league.addTeam();
league.addSeason();
NAMES.slice(0, 4).forEach((name, id) => league.addSeasonTeam(id, team(name, id)));
league.generateSchedule(SCHEDULE, rng);
league.sim(rng);
const leagueTeams = (league.currentSeason as { teams: Teams }).teams;
const leagueEntries: TeamListTeam[] = [0, 1, 2, 3].map((id) => {
  const wins = league.teamChampionshipWins(id);
  return {
    id,
    team: leagueTeams.get(id),
    supporting: `${wins} ${wins === 1 ? 'championship' : 'championships'}`,
    mark: markOf(id),
  };
});
league.free();

// A season of eight teams in East and West, each split into North and South.
const season = new LeagueSeason();
NAMES.forEach((name, id) => season.addTeam(id, team(name, id)));
for (const [conferenceName, divisions] of LAYOUT) {
  const conference = LeagueConference.withName(conferenceName);
  for (const [divisionName, teams] of divisions) {
    const division = LeagueDivision.withName(divisionName);
    teams.forEach((id) => division.addTeam(id));
    conference.addDivision(division);
  }
  season.addConference(conference);
}
season.generateSchedule(SCHEDULE, rng);
const teams = season.teams as Teams;
const conferences = season.conferences as Conferences;
const preSeason = new Map(season.standings as Standings);
for (let week = 0; week < 3; week++) season.simWeek(week, rng);
const standings = season.standings as Standings;
season.free();
rng.free();

const entry = (id: number, record?: LeagueTeamRecord): TeamListTeam => ({
  id,
  team: teams.get(id),
  record: record ?? preSeason.get(id),
  mark: markOf(id),
});

/** The view's job: a group per conference, its teams in fbsim-core's standings order. */
const conferenceGroups = (records: Standings): TeamListGroup[] =>
  conferences.map((conference, index) => {
    const ids = new Set(conference.divisions.flatMap((d) => d.teams));
    return {
      id: `conference:${index}`,
      label: conferenceLabel(conference.name),
      teams: records.filter(([id]) => ids.has(id)).map(([id, record]) => entry(id, record)),
    };
  });

const list = (id: string): WACTTeamList => document.getElementById(id) as WACTTeamList;

list('flat').teams = leagueEntries;
list('grid').teams = leagueEntries.map((e) => ({
  ...e,
  record: standings.find(([id]) => id === e.id)?.[1],
}));

// Pre-season: fbsim-core's "Default" conference before any exists, then East.
list('editing').groups = [
  { id: 'conference:0', label: conferenceLabel('Default'), teams: [entry(1), entry(2)] },
  { id: 'conference:1', label: conferenceLabel('East'), teams: [entry(0), entry(3)] },
];
list('empty-group').groups = [
  { id: 'conference:0', label: conferenceLabel('Default'), teams: [entry(0)] },
  { id: 'conference:1', label: conferenceLabel('East'), teams: [] },
];
list('unassigned').groups = [
  { id: 'conference:0', label: conferenceLabel('East'), teams: [entry(0), entry(3)] },
  {
    id: 'unassigned',
    label: 'Unassigned',
    teams: [entry(1), entry(2)],
    actions: false,
    hint: 'Tap a team to place it',
  },
];
list('ranked').groups = conferenceGroups(standings);
list('divisions').groups = conferences[0].divisions.map((division, index) => ({
  id: `division:0:${index}`,
  label: divisionLabel(division.name),
  teams: division.teams.map((id) => entry(id)),
}));
list('none').teams = [];

const log = document.getElementById('event-log') as HTMLElement;
const from = (e: Event): string => `from #${(e.target as HTMLElement).id}`;
document.addEventListener('team-open', (e) => {
  const { id } = (e as CustomEvent<TeamListTeamOpenDetail>).detail;
  log.textContent = `team-open { id: ${id} } (${NAMES[id]}) ${from(e)}`;
});
for (const type of ['group-action', 'group-edit']) {
  document.addEventListener(type, (e) => {
    const { groupId } = (e as CustomEvent<TeamListGroupDetail>).detail;
    log.textContent = `${type} { groupId: "${groupId}" } ${from(e)}`;
  });
}
document.addEventListener('footer-action', (e) => {
  log.textContent = `footer-action ${from(e)}`;
});

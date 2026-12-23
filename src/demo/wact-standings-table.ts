import '../register.js';
import {
  FootballTeam,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
  Rng,
} from '@whatsacomputertho/fbsim-core/web';
import {
  WACTStandingsTable,
  type StandingsTeamMark,
  type StandingsTeamOpenDetail,
} from '../components/wact-standings-table.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTStandingsTable.tagName)]);

// Casts: these bindings return `any` (doc/fbsim-core-requests.md, request 3).
type Table = WACTStandingsTable;
type Standings = Table['standings'];
type Teams = Table['teams'];
type Conferences = Table['conferences'];

const NAMES = ['Bears', 'Lions', 'Packers', 'Vikings', 'Steelers', 'Ravens', 'Browns', 'Bengals'];

/** Each conference's divisions and their team ids. */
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

/** Eight teams, in East and West when asked, with a schedule from fbsim-core. */
function newSeason(withConferences: boolean, rng: Rng): LeagueSeason {
  const season = new LeagueSeason();
  NAMES.forEach((name, id) =>
    season.addTeam(id, FootballTeam.fromOveralls(name, name.slice(0, 3), 50 + id * 5, 60)),
  );
  if (withConferences) {
    for (const [conferenceName, divisions] of LAYOUT) {
      const conference = LeagueConference.withName(conferenceName);
      for (const [divisionName, teams] of divisions) {
        const division = LeagueDivision.withName(divisionName);
        teams.forEach((id) => division.addTeam(id));
        conference.addDivision(division);
      }
      season.addConference(conference);
    }
  }
  season.generateSchedule(
    {
      weeks: 7,
      shift: undefined,
      permute: undefined,
      division_games: undefined,
      conference_games: undefined,
      cross_conference_games: undefined,
    },
    rng,
  );
  return season;
}

const rng = Rng.fromSeed(21n);

// The season before any game is played, then three weeks in.
const season = newSeason(true, rng);
const teams = season.teams as Teams;
const conferences = season.conferences as Conferences;
const weekOne = season.standings as Standings;
for (let week = 0; week < 3; week++) season.simWeek(week, rng);
const standings = season.standings as Standings;
season.free();

// Scheduled without conferences: fbsim-core adds a "Default" conference and division.
const flat = newSeason(false, rng);
for (let week = 0; week < 3; week++) flat.simWeek(week, rng);
const flatStandings = flat.standings as Standings;
const defaultConferences = flat.conferences as Conferences;
flat.free();
rng.free();

/** A plain shield logo in two colors, as an inline SVG, so the demo needs no image files. */
const shield = (fill: string, stripe: string): string =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">` +
      `<path d="M8 1 14 3v5c0 3.5-2.6 6-6 7-3.4-1-6-3.5-6-7V3z" fill="${fill}"/>` +
      `<path d="M7 2.4h2v11.8l-1 .5-1-.5z" fill="${stripe}"/></svg>`,
  );

/**
 * Each team's logo and color by team id; fbsim-core's team has neither yet
 * (doc/fbsim-core-requests.md, request 4). Some teams have a logo, some only a color, one a logo
 * URL that fails (so it shows its color) and one neither (an empty ring).
 */
const marks = new Map<number, StandingsTeamMark>([
  [0, { logo: shield('#1f4e79', '#f2c14e'), color: '#1f4e79' }],
  [1, { logo: shield('#7a1f3d', '#e8e8e8'), color: '#7a1f3d' }],
  [2, { color: '#2e6b30' }],
  [3, { logo: '/does-not-exist.png', color: '#b45309' }],
  [4, { logo: shield('#4b3b8f', '#9ad1d4'), color: '#4b3b8f' }],
  [5, { color: '#0f766e' }],
  [6, { color: '#c2410c' }],
]);

for (const table of document.querySelectorAll<Table>('wact-standings-table')) {
  table.teams = teams;
  table.marks = marks;
  if (table.id === 'week-one') {
    table.conferences = conferences;
    table.standings = weekOne;
  } else if (table.id === 'default') {
    table.conferences = defaultConferences;
    table.standings = flatStandings;
  } else {
    table.conferences = conferences;
    table.standings = standings;
  }
}

const log = document.getElementById('event-log') as HTMLElement;
document.addEventListener('team-open', (e) => {
  const { id } = (e as CustomEvent<StandingsTeamOpenDetail>).detail;
  log.textContent = `team-open { id: ${id} } (${NAMES[id]}) from #${(e.target as HTMLElement).id}`;
});

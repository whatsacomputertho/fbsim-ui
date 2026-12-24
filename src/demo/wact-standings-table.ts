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
  type StandingsTeamOpenDetail,
} from '../components/wact-standings-table.js';
import { initFbsimCore } from '../services/fbsim-core.js';
import { DEMO_MARKS } from './shared.js';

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

for (const table of document.querySelectorAll<Table>('wact-standings-table')) {
  table.teams = teams;
  table.marks = DEMO_MARKS;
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

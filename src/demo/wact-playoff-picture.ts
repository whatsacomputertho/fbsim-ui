import '../register.js';
import {
  FootballTeam,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
  Rng,
} from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonPlayoffs, PlayoffPicture } from '@whatsacomputertho/fbsim-core/web';
import {
  WACTPlayoffPicture,
  type PlayoffPictureTeamMark,
  type PlayoffPictureTeamOpenDetail,
} from '../components/wact-playoff-picture.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTPlayoffPicture.tagName)]);

type Conferences = WACTPlayoffPicture['conferences'];

const NAMES = ['Bears', 'Lions', 'Packers', 'Vikings', 'Steelers', 'Ravens', 'Browns', 'Bengals'];

/** Eight teams, in East and West when asked, with a schedule from fbsim-core. */
function newSeason(withConferences: boolean, rng: Rng): LeagueSeason {
  const season = new LeagueSeason();
  NAMES.forEach((name, id) =>
    season.addTeam(id, FootballTeam.fromOveralls(name, name.slice(0, 3), 50 + id * 5, 60)),
  );
  if (withConferences) {
    ['East', 'West'].forEach((name, index) => {
      const conference = LeagueConference.withName(name);
      const division = LeagueDivision.withName(name);
      for (let id = index * 4; id < index * 4 + 4; id++) division.addTeam(id);
      conference.addDivision(division);
      season.addConference(conference);
    });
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
// Casts: these bindings return `any` (doc/fbsim-core-requests.md, request 3).

// The race four weeks in, league-wide (no conferences).
const flat = newSeason(false, rng);
for (let week = 0; week < 4; week++) flat.simWeek(week, rng);
const race = flat.playoffPicture(4) as PlayoffPicture;
flat.free();

// The race three weeks in with conferences: fbsim-core builds the picture by conference.
const confSeason = newSeason(true, rng);
for (let week = 0; week < 3; week++) confSeason.simWeek(week, rng);
const confRace = confSeason.playoffPicture(2) as PlayoffPicture;
const conferences = confSeason.conferences as Conferences;
confSeason.free();

// A finished season without conferences, a four-team bracket and its semifinals played.
const done = newSeason(false, rng);
done.simRegularSeason(rng);
const final = done.playoffPicture(4) as PlayoffPicture;
const playoffOptions = {
  num_playoff_teams: 4,
  use_conference_brackets: false,
  playoff_teams_per_conference: 2,
  division_winners_guaranteed: false,
};
done.generatePlayoffs(playoffOptions, rng);
done.simPlayoffRound(0, rng);
const semisPlayed = done.playoffs as LeagueSeasonPlayoffs;
done.free();

// A finished season with conferences: seeds by conference, and one combined bracket.
const confDone = newSeason(true, rng);
confDone.simRegularSeason(rng);
const confFinal = confDone.playoffPicture(2) as PlayoffPicture;
confDone.generatePlayoffs(playoffOptions, rng);
const combined = confDone.playoffs as LeagueSeasonPlayoffs;
confDone.free();
rng.free();

const picture = (id: string): WACTPlayoffPicture =>
  document.getElementById(id) as WACTPlayoffPicture;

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
const marks = new Map<number, PlayoffPictureTeamMark>([
  [0, { logo: shield('#1f4e79', '#f2c14e'), color: '#1f4e79' }],
  [1, { logo: shield('#7a1f3d', '#e8e8e8'), color: '#7a1f3d' }],
  [2, { color: '#2e6b30' }],
  [3, { logo: '/does-not-exist.png', color: '#b45309' }],
  [4, { logo: shield('#4b3b8f', '#9ad1d4'), color: '#4b3b8f' }],
  [5, { color: '#0f766e' }],
  [6, { color: '#c2410c' }],
]);
for (const el of document.querySelectorAll<WACTPlayoffPicture>('wact-playoff-picture')) {
  el.marks = marks;
}

picture('race').picture = race;
picture('race-compact').picture = race;
for (const id of ['race-conference', 'race-split']) {
  picture(id).conferences = conferences;
  picture(id).picture = confRace;
}
picture('seeding').picture = final;
picture('seeding-split').conferences = conferences;
picture('seeding-split').picture = confFinal;
picture('playoffs').picture = final;
picture('playoffs').playoffs = semisPlayed;
picture('playoffs-combined').conferences = conferences;
picture('playoffs-combined').picture = confFinal;
picture('playoffs-combined').playoffs = combined;

const log = document.getElementById('event-log') as HTMLElement;
document.addEventListener('team-open', (e) => {
  const { id: teamId } = (e as CustomEvent<PlayoffPictureTeamOpenDetail>).detail;
  log.textContent = `team-open { teamId: ${teamId} } (${NAMES[teamId]}) from #${(e.target as HTMLElement).id}`;
});

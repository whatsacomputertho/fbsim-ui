import '../register.js';
import { FootballTeam, LeagueSeason, Rng } from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonMatchup, LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import { WACTBracketMatchup } from '../components/wact-bracket-matchup.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTBracketMatchup.tagName)]);

// One seeded season, scheduled and simulated by fbsim-core: weeks 1-3 played, a game part-way
// through in week 4, week 5 not started, then the rest played and a four-team playoff drawn.
const rng = Rng.fromSeed(7n);
const league = new LeagueSeason();
league.addTeam(0, FootballTeam.fromOveralls('Bears', 'CHI', 62, 70));
league.addTeam(1, FootballTeam.fromOveralls('Vikings', 'MIN', 68, 60));
league.addTeam(2, FootballTeam.fromOveralls('Packers', 'GB', 70, 58));
league.addTeam(3, FootballTeam.fromOveralls('Lions', 'DET', 66, 64));
league.addTeam(4, FootballTeam.fromOveralls('Rams', 'LAR', 58, 66));
league.addTeam(5, FootballTeam.fromOveralls('Seahawks', 'SEA', 60, 62));
league.generateSchedule(
  {
    weeks: 5,
    shift: undefined,
    permute: undefined,
    division_games: undefined,
    conference_games: undefined,
    cross_conference_games: undefined,
  },
  rng,
);
for (const week of [0, 1, 2]) league.simWeek(week, rng);
for (let play = 0; play < 12; play++) league.simPlay(3, 0, rng);
const weeks = league.weeks as LeagueSeasonWeek[];
const season = {
  teams: league.teams as Map<number, FootballTeam>,
  pending: weeks[4].matchups[0],
  live: weeks[3].matchups[0],
  finals: weeks.slice(0, 3).flatMap((week) => week.matchups),
};

league.simRegularSeason(rng);
league.generatePlayoffs(
  {
    num_playoff_teams: 4,
    use_conference_brackets: false,
    playoff_teams_per_conference: 4,
    division_winners_guaranteed: false,
  },
  rng,
);
const firstRound = (league.playoffs.conference_brackets.get(0) as LeagueSeasonWeek[])[0];
league.simPlayoffRound(0, rng);
const seeds = new Map<number, number>();
for (const conference of league.playoffs.teams.teams.values()) {
  for (const [id, team] of conference) seeds.set(id, team.seed);
}
const playoffs = {
  teams: season.teams,
  seeds,
  firstRound,
  firstRoundFinal: (league.playoffs.conference_brackets.get(0) as LeagueSeasonWeek[])[0],
};
league.free();
rng.free();
const topSeed = [...playoffs.seeds].find(([, seed]) => seed === 1)?.[0] ?? 0;

const box = (id: string): WACTBracketMatchup => document.getElementById(id) as WACTBracketMatchup;

/** A plain shield logo in two colors, as an inline SVG, so the demo needs no image files. */
const shield = (fill: string, stripe: string): string =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">` +
      `<path d="M8 1 14 3v5c0 3.5-2.6 6-6 7-3.4-1-6-3.5-6-7V3z" fill="${fill}"/>` +
      `<path d="M7 2.4h2v11.8l-1 .5-1-.5z" fill="${stripe}"/></svg>`,
  );

/**
 * Display extras per team id; fbsim-core's team has no logo or color yet
 * (doc/fbsim-core-requests.md, request 4). Some teams have a logo, some only a color, and one
 * has a logo URL that fails, so the box falls back to its color.
 */
const LOOKS: Record<number, { logo?: string; color: string }> = {
  0: { logo: shield('#1f4e79', '#f2c14e'), color: '#1f4e79' },
  1: { logo: shield('#7a1f3d', '#e8e8e8'), color: '#7a1f3d' },
  2: { color: '#2e6b30' },
  3: { logo: '/does-not-exist.png', color: '#b45309' },
  4: { logo: shield('#4b3b8f', '#9ad1d4'), color: '#4b3b8f' },
  5: { color: '#0f766e' },
};

/** Sets a side's logo and color attributes from LOOKS. */
function look(el: WACTBracketMatchup, side: 'away' | 'home', id: number): void {
  const { logo, color } = LOOKS[id] ?? {};
  if (logo) el.setAttribute(`${side}-logo`, logo);
  if (color) el.setAttribute(`${side}-color`, color);
}

/** Puts a core matchup and its two teams in a box, with seeds in a playoff game. */
function show(
  id: string,
  matchup: LeagueSeasonMatchup,
  teams: Map<number, FootballTeam>,
  seeded = false,
): void {
  const el = box(id);
  el.matchup = matchup;
  el.awayTeam = teams.get(matchup.away_team) ?? null;
  el.homeTeam = teams.get(matchup.home_team) ?? null;
  look(el, 'away', matchup.away_team);
  look(el, 'home', matchup.home_team);
  if (!seeded) return;
  el.setAttribute('away-seed', String(playoffs.seeds.get(matchup.away_team)));
  el.setAttribute('home-seed', String(playoffs.seeds.get(matchup.home_team)));
}

show('pending', playoffs.firstRound.matchups[0], playoffs.teams, true);
show('in-progress', season.live, season.teams);
show('final', playoffs.firstRoundFinal.matchups[0], playoffs.teams, true);
show('conferences', playoffs.firstRoundFinal.matchups[0], playoffs.teams, true);
show('preview', playoffs.firstRound.matchups[0], playoffs.teams, true);

// Later rounds: no league game yet, and only the top seed is known.
box('one-tbd').awayTeam = playoffs.teams.get(topSeed) ?? null;
box('one-tbd').setAttribute('away-seed', '1');
look(box('one-tbd'), 'away', topSeed);
box('one-source').awayTeam = playoffs.teams.get(topSeed) ?? null;
look(box('one-source'), 'away', topSeed);

show('long', playoffs.firstRoundFinal.matchups[1], playoffs.teams, true);
const long = box('long');
const away = long.awayTeam;
// Cast: fbsim-core's FootballTeam type also claims its WASM class's methods, which a plain
// copy lacks (doc/fbsim-core-requests.md, request 1).
if (away)
  long.awayTeam = { ...away, name: `The Extraordinarily Long ${away.name}` } as FootballTeam;

const log = document.getElementById('event-log');
document.addEventListener('matchup-open', (event) => {
  const target = event.target as WACTBracketMatchup;
  if (log) log.textContent = `matchup-open from #${target.id} (${target.label})`;
});

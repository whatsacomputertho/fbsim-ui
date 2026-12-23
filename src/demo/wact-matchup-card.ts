import '../register.js';
import { FootballTeam, LeagueSeason, Rng } from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonMatchup, LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import { WACTMatchupCard } from '../components/wact-matchup-card.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTMatchupCard.tagName)]);

// One seeded season, scheduled and simulated by fbsim-core: weeks 1-3 played, week 4 part-way
// through, week 5 not started, then the rest played and a four-team playoff drawn and played.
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
league.simMatchup(3, 1, rng);
for (let play = 0; play < 40; play++) league.simPlay(3, 0, rng);
const weeks = league.weeks as LeagueSeasonWeek[];
const teams = league.teams as Map<number, FootballTeam>;
const season = {
  pending: weeks[4].matchups[0],
  week: weeks[3].matchups,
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
const preview = firstRound.matchups[0];
league.simPlayoffRound(0, rng);
const semifinals = (league.playoffs.conference_brackets.get(0) as LeagueSeasonWeek[])[0];
const seeds = new Map<number, number>();
for (const conference of league.playoffs.teams.teams.values()) {
  for (const [id, team] of conference) seeds.set(id, team.seed);
}
league.free();
rng.free();
const topSeed = [...seeds].find(([, seed]) => seed === 1)?.[0] ?? 0;

const card = (id: string): WACTMatchupCard => document.getElementById(id) as WACTMatchupCard;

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
 * has a logo URL that fails, so the card falls back to its color.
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
function look(el: WACTMatchupCard, side: 'away' | 'home', id: number): void {
  const { logo, color } = LOOKS[id] ?? {};
  if (logo) el.setAttribute(`${side}-logo`, logo);
  if (color) el.setAttribute(`${side}-color`, color);
}

/** Puts a core matchup and its two teams in a card, with seeds in a playoff game. */
function show(el: WACTMatchupCard, matchup: LeagueSeasonMatchup, seeded = false): void {
  el.matchup = matchup;
  el.awayTeam = teams.get(matchup.away_team) ?? null;
  el.homeTeam = teams.get(matchup.home_team) ?? null;
  look(el, 'away', matchup.away_team);
  look(el, 'home', matchup.home_team);
  if (!seeded) return;
  el.setAttribute('away-seed', String(seeds.get(matchup.away_team)));
  el.setAttribute('home-seed', String(seeds.get(matchup.home_team)));
}

const wonBy = (side: 'home' | 'away'): LeagueSeasonMatchup =>
  season.finals.find(({ context }) =>
    side === 'home'
      ? context.home_score > context.away_score
      : context.away_score > context.home_score,
  ) ?? season.finals[0];

show(card('pending'), season.pending);
show(card('in-progress'), season.week[0]);
show(card('final-home'), wonBy('home'));
show(card('final-away'), wonBy('away'));
show(card('seeds'), semifinals.matchups[0], true);
show(card('conferences'), semifinals.matchups[1], true);
show(card('preview'), preview, true);
show(card('narrow'), wonBy('home'));

// The Winners Bracket game: no league game yet, and only the East champion is known.
card('waiting').homeTeam = teams.get(topSeed) ?? null;
look(card('waiting'), 'home', topSeed);

// Week 4 as a list: one game live, one final, one not started.
const week = document.getElementById('week');
for (const matchup of season.week) {
  const el = document.createElement('wact-matchup-card') as WACTMatchupCard;
  week?.append(el);
  show(el, matchup);
}

const long = card('long');
show(long, wonBy('away'));
const away = long.awayTeam;
// Cast: fbsim-core's FootballTeam type also claims its WASM class's methods, which a plain
// copy lacks (doc/fbsim-core-requests.md, request 1).
if (away)
  long.awayTeam = { ...away, name: `The Extraordinarily Long ${away.name}` } as FootballTeam;

const log = document.getElementById('event-log');
document.addEventListener('matchup-open', (event) => {
  const target = event.target as WACTMatchupCard;
  if (log) log.textContent = `matchup-open: ${target.label}`;
});

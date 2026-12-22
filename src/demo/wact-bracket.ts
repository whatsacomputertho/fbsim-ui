import '../register.js';
import {
  FootballTeam,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
  Rng,
} from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonMatchup, LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import { WACTBracket } from '../components/wact-bracket.js';
import type { WACTBracketMatchup } from '../components/wact-bracket-matchup.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTBracket.tagName)]);

// Every game below is scheduled and simulated by fbsim-core. This script only arranges the
// games in bracket order, as the playoff bracket view will.

/** Name, short name, offense and defense overall, by team id. */
const TEAMS: readonly [string, string, number, number][] = [
  ['Bears', 'CHI', 62, 70],
  ['Vikings', 'MIN', 68, 60],
  ['Packers', 'GB', 70, 58],
  ['Lions', 'DET', 66, 64],
  ['Rams', 'LAR', 58, 66],
  ['Seahawks', 'SEA', 60, 62],
  ['Saints', 'NO', 64, 61],
  ['Falcons', 'ATL', 59, 63],
];

/** A display color per team id; fbsim-core's team has no color yet (request 4). */
const COLORS = [
  '#1f4e79',
  '#7a1f3d',
  '#2e6b30',
  '#b45309',
  '#4b3b8f',
  '#0f766e',
  '#8a6d1f',
  '#5b5b5b',
];

/** A season of `count` teams with its regular season played; with conferences, East then West. */
function playedSeason(count: number, conferences = false): { season: LeagueSeason; rng: Rng } {
  const rng = Rng.fromSeed(11n);
  const season = new LeagueSeason();
  TEAMS.slice(0, count).forEach(([name, short, offense, defense], id) => {
    season.addTeam(id, FootballTeam.fromOveralls(name, short, offense, defense));
  });
  if (conferences) {
    ['East', 'West'].forEach((name, index) => {
      const conference = LeagueConference.withName(name);
      const division = LeagueDivision.withName(name);
      for (let id = (index * count) / 2; id < ((index + 1) * count) / 2; id++) division.addTeam(id);
      conference.addDivision(division);
      season.addConference(conference);
    });
  }
  season.generateSchedule(
    {
      weeks: count - 1,
      shift: undefined,
      permute: undefined,
      division_games: undefined,
      conference_games: undefined,
      cross_conference_games: undefined,
    },
    rng,
  );
  season.simRegularSeason(rng);
  return { season, rng };
}

/** What a bracket needs from the season at one moment: teams, seeds and the rounds so far. */
interface Playoffs {
  teams: Map<number, FootballTeam>;
  /** Seeds by team id, per conference bracket (0 for a combined bracket). */
  seeds: Map<number, Map<number, number>>;
  brackets: Map<number, LeagueSeasonWeek[]>;
  winners: LeagueSeasonWeek[];
}

function snapshot(season: LeagueSeason): Playoffs {
  const playoffs = season.playoffs;
  const seeds = new Map<number, Map<number, number>>();
  for (const [conference, entries] of playoffs.teams.teams) {
    seeds.set(
      conference,
      new Map([...entries].map(([id, team]: [number, { seed: number }]) => [id, team.seed])),
    );
  }
  return {
    teams: season.teams as Map<number, FootballTeam>,
    seeds,
    brackets: playoffs.conference_brackets as Map<number, LeagueSeasonWeek[]>,
    winners: (playoffs.winners_bracket ?? []) as LeagueSeasonWeek[],
  };
}

/** Seeds in bracket order for `size` first-round slots: 1, 8, 4, 5, 2, 7, 3, 6 for eight. */
function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const slots = order.length * 2;
    order = order.flatMap((seed) => [seed, slots + 1 - seed]);
  }
  return order;
}

interface SideExtras {
  seeds?: Map<number, number>;
  /** A conference tag per team, for a combined bracket. */
  tag?: (id: number) => string | undefined;
}

/** Shows a team on one side of a box: the core team, its seed, color and tag. */
function setSide(
  box: WACTBracketMatchup,
  side: 'away' | 'home',
  id: number | null,
  playoffs: Playoffs,
  extras: SideExtras,
): void {
  const team = id === null ? null : (playoffs.teams.get(id) ?? null);
  if (side === 'away') box.awayTeam = team;
  else box.homeTeam = team;
  if (id === null) return;
  const seed = extras.seeds?.get(id);
  if (seed !== undefined) box.setAttribute(`${side}-seed`, String(seed));
  box.setAttribute(`${side}-color`, COLORS[id]);
  const tag = extras.tag?.(id);
  if (tag) box.setAttribute(`${side}-conference`, tag);
}

/** The id of the team that won the game in a box, from the box's own (fbsim-core) result. */
function winnerId(box: WACTBracketMatchup, playoffs: Playoffs): number | null {
  const winner = box.winner;
  if (!winner) return null;
  return [...playoffs.teams].find(([, team]) => team.name === winner.name)?.[0] ?? null;
}

/**
 * Builds a bracket from the rounds fbsim-core has generated so far. Games come from the core;
 * a round it has not generated yet shows the teams known to have advanced, or TBD.
 */
function buildBracket(
  playoffs: Playoffs,
  rounds: LeagueSeasonWeek[],
  labels: string[],
  extras: SideExtras,
): WACTBracket {
  const bracket = document.createElement('wact-bracket') as WACTBracket;
  const size = 2 ** labels.length;
  const order = seedOrder(size);
  const bySeed = new Map([...(extras.seeds ?? [])].map(([id, seed]) => [seed, id]));
  let advancing: (number | null)[] = [];

  labels.forEach((label, index) => {
    const round = document.createElement('wact-bracket-round');
    round.setAttribute('label', label);
    const next: (number | null)[] = [];
    for (let slot = 0; slot < size / 2 ** (index + 1); slot++) {
      const box = document.createElement('wact-bracket-matchup') as WACTBracketMatchup;
      round.append(box);
      const sides =
        index === 0
          ? [bySeed.get(order[2 * slot]) ?? null, bySeed.get(order[2 * slot + 1]) ?? null]
          : [advancing[2 * slot], advancing[2 * slot + 1]];

      // A first-round slot with one team is a bye: that team starts in the next round.
      if (index === 0 && (sides[0] === null || sides[1] === null)) {
        box.setAttribute('bye', '');
        next.push(sides[0] ?? sides[1]);
        continue;
      }

      const game = rounds[index]?.matchups.find(
        (m: LeagueSeasonMatchup) => sides.includes(m.away_team) || sides.includes(m.home_team),
      );
      if (game) {
        box.matchup = game;
        setSide(box, 'away', game.away_team, playoffs, extras);
        setSide(box, 'home', game.home_team, playoffs, extras);
      } else {
        setSide(box, 'away', sides[0], playoffs, extras);
        setSide(box, 'home', sides[1], playoffs, extras);
      }
      next.push(winnerId(box, playoffs));
    }
    advancing = next;
    bracket.append(round);
  });
  return bracket;
}

function mount(id: string, bracket: WACTBracket): void {
  document.getElementById(id)?.append(bracket);
}

// Four teams, at four moments.
{
  const { season, rng } = playedSeason(4);
  season.generatePlayoffs(
    {
      num_playoff_teams: 4,
      use_conference_brackets: false,
      playoff_teams_per_conference: 4,
      division_winners_guaranteed: false,
    },
    rng,
  );
  const labels = ['Semifinals', 'Championship'];
  const show = (id: string, playoffs: Playoffs): void => {
    const bracket = buildBracket(playoffs, playoffs.brackets.get(0) ?? [], labels, {
      seeds: playoffs.seeds.get(0),
    });
    bracket.championLabel = 'Champion';
    mount(id, bracket);
  };

  show('four-pending', snapshot(season));

  // The top seed's semifinal first.
  const before = snapshot(season);
  const topSeed = [...(before.seeds.get(0) ?? [])].find(([, seed]) => seed === 1)?.[0];
  const first = (before.brackets.get(0)?.[0].matchups ?? []).findIndex(
    (m: LeagueSeasonMatchup) => m.away_team === topSeed || m.home_team === topSeed,
  );
  season.simPlayoffMatchup(0, 0, first, rng);
  show('four-one-semi', snapshot(season));
  show('focus', snapshot(season));

  season.simPlayoffMatchup(0, 0, 1 - first, rng);
  season.generateNextPlayoffRound(rng);
  show('four-semis', snapshot(season));

  season.simPlayoffRound(1, rng);
  show('four-complete', snapshot(season));
  show('narrow', snapshot(season));
  season.free();
  rng.free();
}

// Eight teams, and six teams with byes for the top two seeds.
for (const [count, id, labels] of [
  [8, 'eight-pending', ['Quarterfinals', 'Semifinals', 'Championship']],
  [6, 'six-byes', ['Wild Card', 'Semifinals', 'Championship']],
] as const) {
  const { season, rng } = playedSeason(count);
  season.generatePlayoffs(
    {
      num_playoff_teams: count,
      use_conference_brackets: false,
      playoff_teams_per_conference: count,
      division_winners_guaranteed: false,
    },
    rng,
  );
  const playoffs = snapshot(season);
  const bracket = buildBracket(playoffs, playoffs.brackets.get(0) ?? [], [...labels], {
    seeds: playoffs.seeds.get(0),
  });
  bracket.championLabel = 'Champion';
  mount(id, bracket);
  season.free();
  rng.free();
}

// Two conference brackets feeding the Winners Bracket; the East final is played.
{
  const { season, rng } = playedSeason(8, true);
  season.generatePlayoffs(
    {
      num_playoff_teams: 4,
      use_conference_brackets: true,
      playoff_teams_per_conference: 2,
      division_winners_guaranteed: false,
    },
    rng,
  );
  season.simPlayoffConferenceRound(0, 0, rng);
  const playoffs = snapshot(season);

  const outer = document.createElement('wact-bracket') as WACTBracket;
  const names = ['East', 'West'];
  const champions = names.map((name, conference) => {
    const nested = buildBracket(
      playoffs,
      playoffs.brackets.get(conference) ?? [],
      ['Conference Final'],
      { seeds: playoffs.seeds.get(conference) },
    );
    nested.label = `${name} Conference`;
    outer.append(nested);
    const final = nested.final;
    return final ? winnerId(final, playoffs) : null;
  });

  const round = document.createElement('wact-bracket-round');
  round.setAttribute('label', 'Winners Bracket');
  const box = document.createElement('wact-bracket-matchup') as WACTBracketMatchup;
  const game = playoffs.winners[0]?.matchups[0];
  const tag = (id: number): string => names[id < 4 ? 0 : 1];
  if (game) box.matchup = game;
  setSide(box, 'away', game?.away_team ?? champions[0], playoffs, { tag });
  setSide(box, 'home', game?.home_team ?? champions[1], playoffs, { tag });
  if (!game && champions[0] === null) box.setAttribute('away-placeholder', 'East champion');
  if (!game && champions[1] === null) box.setAttribute('home-placeholder', 'West champion');
  round.append(box);
  outer.append(round);
  mount('conferences', outer);
  season.free();
  rng.free();
}

// One bracket seeded across conferences, tagging each team with its conference.
{
  const { season, rng } = playedSeason(8, true);
  season.generatePlayoffs(
    {
      num_playoff_teams: 4,
      use_conference_brackets: false,
      playoff_teams_per_conference: 4,
      division_winners_guaranteed: false,
    },
    rng,
  );
  const playoffs = snapshot(season);
  const bracket = buildBracket(
    playoffs,
    playoffs.brackets.get(0) ?? [],
    ['Semifinals', 'Championship'],
    { seeds: playoffs.seeds.get(0), tag: (id) => (id < 4 ? 'E' : 'W') },
  );
  bracket.championLabel = 'Champion';
  mount('combined', bracket);
  season.free();
  rng.free();
}

const log = document.getElementById('event-log');
document.addEventListener('matchup-open', (event) => {
  const target = event.target as WACTBracketMatchup;
  if (log) log.textContent = `matchup-open: ${target.label}`;
});

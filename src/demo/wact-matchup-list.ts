import '../register.js';
import { FootballTeam, LeagueSeason, Rng } from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonMatchup, LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import type { WACTMatchupCard } from '../components/wact-matchup-card.js';
import { WACTMatchupList } from '../components/wact-matchup-list.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTMatchupList.tagName)]);

// One seeded season, scheduled and simulated by fbsim-core: weeks 1-3 played, week 4 part-way
// (one game final, one live, one not started), then the rest played and a playoff drawn.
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
const teams = league.teams as Map<number, FootballTeam>;
const week = (league.weeks as LeagueSeasonWeek[])[3].matchups;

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
const semifinals = (league.playoffs.conference_brackets.get(0) as LeagueSeasonWeek[])[0];
const seeds = new Map<number, number>();
for (const conference of league.playoffs.teams.teams.values()) {
  for (const [id, team] of conference) seeds.set(id, team.seed);
}
league.free();
rng.free();

/** Team colors by id; fbsim-core's team has no color yet (doc/fbsim-core-requests.md, 4). */
const COLORS: Record<number, string> = {
  0: '#1f4e79',
  1: '#7a1f3d',
  2: '#2e6b30',
  3: '#b45309',
  4: '#4b3b8f',
  5: '#0f766e',
};

const list = (id: string): WACTMatchupList => document.getElementById(id) as WACTMatchupList;

/** Adds a card for a core matchup and its two teams, with seeds in a playoff game. */
function addCard(to: WACTMatchupList, matchup: LeagueSeasonMatchup, seeded = false): void {
  const card = document.createElement('wact-matchup-card') as WACTMatchupCard;
  card.matchup = matchup;
  card.awayTeam = teams.get(matchup.away_team) ?? null;
  card.homeTeam = teams.get(matchup.home_team) ?? null;
  card.setAttribute('away-color', COLORS[matchup.away_team] ?? '');
  card.setAttribute('home-color', COLORS[matchup.home_team] ?? '');
  if (seeded) {
    card.setAttribute('away-seed', String(seeds.get(matchup.away_team)));
    card.setAttribute('home-seed', String(seeds.get(matchup.home_team)));
  }
  to.append(card);
}

/** "1 of 3 final", counted from the cards' own status. */
function finalMeta(of: WACTMatchupList): string {
  const finals = of.cards.filter((card) => card.status === 'final').length;
  return `${finals} of ${of.cards.length} final`;
}

for (const id of ['week', 'grid']) {
  for (const matchup of week) addCard(list(id), matchup);
  list(id).meta = finalMeta(list(id));
}
for (const matchup of semifinals.matchups) addCard(list('previews'), matchup, true);

const log = document.getElementById('event-log');
document.addEventListener('matchup-open', (event) => {
  const card = event.target as WACTMatchupCard;
  if (log) log.textContent = `matchup-open: ${card.label}`;
});
document.addEventListener('section-action', (event) => {
  const from = event.target as WACTMatchupList;
  if (log) log.textContent = `section-action: ${from.actionLabel} (${from.label})`;
});

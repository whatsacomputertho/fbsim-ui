import '../register.js';
import {
  FootballTeam,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
  Rng,
} from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonMatchup, LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import type { WACTMatchupCard } from '../components/wact-matchup-card.js';
import type { WACTMatchupList } from '../components/wact-matchup-list.js';
import { WACTMatchupGroups } from '../components/wact-matchup-groups.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTMatchupGroups.tagName)]);

// An eight-team season in two conferences, played by fbsim-core, with a conference-bracket
// playoff: the top two of each conference meet in its conference final.
const rng = Rng.fromSeed(11n);
const league = new LeagueSeason();
['Bears', 'Lions', 'Packers', 'Vikings', 'Rams', 'Saints', 'Falcons', 'Seahawks'].forEach(
  (name, id) => league.addTeam(id, FootballTeam.fromOveralls(name, name.slice(0, 3), 60 + id, 62)),
);
['East', 'West'].forEach((name, index) => {
  const conference = LeagueConference.withName(name);
  const division = LeagueDivision.withName(name);
  for (let id = index * 4; id < index * 4 + 4; id++) division.addTeam(id);
  conference.addDivision(division);
  league.addConference(conference);
});
league.generateSchedule(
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
league.simRegularSeason(rng);
league.generatePlayoffs(
  {
    num_playoff_teams: 4,
    use_conference_brackets: true,
    playoff_teams_per_conference: 2,
    division_winners_guaranteed: false,
  },
  rng,
);

// Cast: the conference list's type is `any` (doc/fbsim-core-requests.md, request 3).
const conferences = (league.conferences as { name: string }[]).map(({ name }) => name);
const teams = league.teams as Map<number, FootballTeam>;
const finalsOf = (): LeagueSeasonMatchup[][] =>
  conferences.map(
    (_, index) =>
      (league.playoffs.conference_brackets as Map<number, LeagueSeasonWeek[]>).get(index)?.[0]
        .matchups ?? [],
  );
const seeds = new Map<number, number>();
for (const entries of league.playoffs.teams.teams.values()) {
  for (const [id, team] of entries) seeds.set(id, team.seed);
}

const pending = finalsOf();
// The East final is played; the West final is still to come.
league.simPlayoffConferenceRound(0, 0, rng);
const finals = finalsOf();
league.free();
rng.free();

/** Team colors by id; fbsim-core's team has no color yet (doc/fbsim-core-requests.md, 4). */
const COLORS = [
  '#1f4e79',
  '#b45309',
  '#2e6b30',
  '#7a1f3d',
  '#4b3b8f',
  '#0f766e',
  '#8a4b08',
  '#334155',
];

function cardFor(matchup: LeagueSeasonMatchup): WACTMatchupCard {
  const card = document.createElement('wact-matchup-card') as WACTMatchupCard;
  card.matchup = matchup;
  card.awayTeam = teams.get(matchup.away_team) ?? null;
  card.homeTeam = teams.get(matchup.home_team) ?? null;
  card.setAttribute('away-seed', String(seeds.get(matchup.away_team)));
  card.setAttribute('home-seed', String(seeds.get(matchup.home_team)));
  card.setAttribute('away-color', COLORS[matchup.away_team] ?? '');
  card.setAttribute('home-color', COLORS[matchup.home_team] ?? '');
  return card;
}

/** One list per conference, labelled with its name from fbsim-core, holding its games. */
function fill(
  id: string,
  rounds: LeagueSeasonMatchup[][],
  setup: (list: WACTMatchupList) => void = () => {},
): WACTMatchupGroups {
  const groups = document.getElementById(id) as WACTMatchupGroups;
  rounds.forEach((matchups, index) => {
    const list = document.createElement('wact-matchup-list') as WACTMatchupList;
    list.label = `${conferences[index]} Conference`;
    list.append(...matchups.map(cardFor));
    // A list one per row spans the full width, so it stacks its cards too.
    list.stacked = groups.stacked;
    setup(list);
    groups.append(list);
  });
  return groups;
}

/** "1 of 2 final", counted from the cards' own status. */
function finalMeta(groups: WACTMatchupGroups): string {
  const cards = groups.lists.flatMap((list) => list.cards);
  const done = cards.filter((card) => card.status === 'final').length;
  return `${done} of ${cards.length} final`;
}

for (const id of ['grouped', 'action', 'expanded']) {
  const groups = fill(id, finals);
  if (id !== 'action') groups.meta = finalMeta(groups);
}

const previews = fill('previews', pending, (list) => (list.preview = true));
previews.meta = `${pending.flat().length} games`;

// A round in which one conference has no game: its list keeps its empty state.
fill('bye', [pending[0], []], (list) => {
  list.emptyMessage = 'No game this round: both teams have byes';
});

const log = document.getElementById('event-log');
document.addEventListener('matchup-open', (event) => {
  const card = event.target as WACTMatchupCard;
  if (log) log.textContent = `matchup-open: ${card.label}`;
});
document.addEventListener('section-action', (event) => {
  const from = event.target as WACTMatchupGroups;
  if (log) log.textContent = `section-action: ${from.actionLabel} (${from.label})`;
});

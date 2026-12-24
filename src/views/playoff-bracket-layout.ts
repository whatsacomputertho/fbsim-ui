import type {
  LeagueSeasonMatchup,
  LeagueSeasonPlayoffs,
  LeagueSeasonWeek,
} from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type { WACTBracketMatchup } from '../components/wact-bracket-matchup.js';
import type { WACTMatchupCard } from '../components/wact-matchup-card.js';
import { matchupWinner, weekComplete, weekStarted } from '../components/core-stand-ins.js';
import { bracketRounds, roundName } from '../components/league-labels.js';
import { setOrRemove } from '../components/shared.js';
import type { SeasonTeam } from './season-view.js';

/*
 * The playoff bracket's layout, which is the UI's job by decision (doc/fbsim-core-requests.md,
 * "What stays in fbsim-ui"): fbsim-core lists only the games it has generated, so this places
 * them in bracket order, adds the empty bye slots of the first round and the to-be-decided
 * boxes of the rounds still to come. Teams, seeds, games and winners all come from the core.
 */

/** One box of a round: a game the core has, or the teams known to meet in it so far. */
export interface BracketSlot {
  /** The core's game, or null while the round is not generated. */
  matchup: LeagueSeasonMatchup | null;
  /** Where the game sits in its core round (`matchups[index]`), or null without a game. */
  index: number | null;
  away: number | null;
  home: number | null;
  /** A first-round slot with one team: the team starts in the next round. */
  bye: boolean;
  /** What a side not known yet shows ("East champion"); null for TBD. */
  awayPlaceholder: string | null;
  homePlaceholder: string | null;
}

export interface BracketRound {
  label: string;
  slots: BracketSlot[];
  /** The core's round, or null while it is not generated. */
  week: LeagueSeasonWeek | null;
}

export interface BracketLayout {
  /** The conference bracket's key in `conference_brackets` (0 for a combined bracket). */
  key: number;
  /** The conference's name, for a conference bracket. */
  conference: string | null;
  rounds: BracketRound[];
  /** Seeds by team id. */
  seeds: Map<number, number>;
}

export interface PlayoffsLayout {
  /** One combined bracket, or one per conference. */
  brackets: BracketLayout[];
  /** The winners bracket the conference champions play in; empty for a combined bracket. */
  winners: BracketRound[];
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

/** A conference bracket's round, counted back from its final. */
function conferenceRoundName(round: number, total: number): string {
  const fromEnd = total - 1 - round;
  if (fromEnd === 0) return 'Conference Final';
  if (fromEnd === 1) return 'Conference Semifinals';
  return `Conference Round ${round + 1}`;
}

/** A winners bracket round: one round is the Winners Bracket itself. */
function winnersRoundName(round: number, total: number): string {
  if (total === 1) return 'Winners Bracket';
  return round === total - 1 ? 'Winners Bracket Final' : `Winners Bracket Round ${round + 1}`;
}

function slotWith(away: number | null, home: number | null): BracketSlot {
  return {
    matchup: null,
    index: null,
    away,
    home,
    bye: false,
    awayPlaceholder: null,
    homePlaceholder: null,
  };
}

/**
 * Places a round's games: each slot takes the core game holding one of the teams expected in
 * it, with the core's own sides; a slot no game holds yet keeps the expected teams.
 */
function placeGames(slots: BracketSlot[], week: LeagueSeasonWeek | null): void {
  if (!week) return;
  for (const slot of slots) {
    if (slot.bye) continue;
    const sides = [slot.away, slot.home].filter((id): id is number => id !== null);
    const index = week.matchups.findIndex(
      (game) => sides.includes(game.away_team) || sides.includes(game.home_team),
    );
    if (index === -1) continue;
    const game = week.matchups[index];
    slot.matchup = game;
    slot.index = index;
    slot.away = game.away_team;
    slot.home = game.home_team;
    slot.awayPlaceholder = null;
    slot.homePlaceholder = null;
  }
}

/** Who goes on from a slot: its game's winner, or the team with the bye. */
function advancing(slot: BracketSlot): number | null {
  if (slot.bye) return slot.away ?? slot.home;
  return slot.matchup ? matchupWinner(slot.matchup) : null;
}

function bracketLayout(
  playoffs: LeagueSeasonPlayoffs,
  key: number,
  conference: string | null,
): BracketLayout {
  const seeds = new Map(
    [...(playoffs.teams.teams.get(key) ?? [])].map(([id, team]) => [id, team.seed]),
  );
  const weeks = playoffs.conference_brackets.get(key) ?? [];
  const total = bracketRounds(seeds.size);
  const order = seedOrder(2 ** total);
  const bySeed = new Map([...seeds].map(([id, seed]) => [seed, id]));
  const name = (round: number): string =>
    conference === null ? roundName(round, total) : conferenceRoundName(round, total);

  const rounds: BracketRound[] = [];
  let next: (number | null)[] = [];
  for (let round = 0; round < total; round++) {
    const count = 2 ** (total - round - 1);
    const slots: BracketSlot[] = [];
    for (let s = 0; s < count; s++) {
      if (round === 0) {
        const away = bySeed.get(order[2 * s]) ?? null;
        const home = bySeed.get(order[2 * s + 1]) ?? null;
        const slot = slotWith(away, home);
        slot.bye = away === null || home === null;
        slots.push(slot);
      } else {
        slots.push(slotWith(next[2 * s], next[2 * s + 1]));
      }
    }
    const week = weeks[round] ?? null;
    placeGames(slots, week);
    rounds.push({ label: name(round), slots, week });
    next = slots.map(advancing);
  }
  return { key, conference, rounds, seeds };
}

/**
 * The playoffs as brackets: one combined bracket, or with conference brackets one per
 * conference (in `conferences` order) and the winners bracket their champions meet in.
 */
export function playoffsLayout(
  playoffs: LeagueSeasonPlayoffs,
  conferences: readonly ConferenceData[],
): PlayoffsLayout {
  const keys = [...playoffs.teams.teams.keys()].sort((a, b) => a - b);
  if (keys.length <= 1) {
    return { brackets: [bracketLayout(playoffs, keys[0] ?? 0, null)], winners: [] };
  }
  const brackets = keys.map((key) =>
    bracketLayout(playoffs, key, conferences[key]?.name ?? `Conference ${key + 1}`),
  );

  const weeks = playoffs.winners_bracket ?? [];
  const total = bracketRounds(brackets.length);
  const winners: BracketRound[] = [];
  let next: (number | null)[] = brackets.map((bracket) => {
    const final = bracket.rounds.at(-1)?.slots[0];
    return final ? advancing(final) : null;
  });
  let placeholders: (string | null)[] = brackets.map((bracket) =>
    bracket.conference ? `${bracket.conference} champion` : null,
  );
  for (let round = 0; round < total; round++) {
    const slots: BracketSlot[] = [];
    for (let s = 0; s < 2 ** (total - round - 1); s++) {
      const slot = slotWith(next[2 * s] ?? null, next[2 * s + 1] ?? null);
      if (slot.away === null) slot.awayPlaceholder = placeholders[2 * s] ?? null;
      if (slot.home === null) slot.homePlaceholder = placeholders[2 * s + 1] ?? null;
      slots.push(slot);
    }
    const week = weeks[round] ?? null;
    placeGames(slots, week);
    winners.push({ label: winnersRoundName(round, total), slots, week });
    next = slots.map(advancing);
    placeholders = slots.map(() => null);
  }
  return { brackets, winners };
}

/** The index of the latest round fbsim-core has generated, or -1 before any. */
export function latestRound(rounds: readonly BracketRound[]): number {
  return rounds.reduce((last, round, index) => (round.week ? index : last), -1);
}

/** "Semifinals — In Progress": the latest round fbsim-core has generated, and how it stands. */
export function playoffsStageText(layout: PlayoffsLayout): string {
  let label: string;
  let weeks: LeagueSeasonWeek[];
  const winners = latestRound(layout.winners);
  if (winners !== -1) {
    label = layout.winners[winners].label;
    weeks = [layout.winners[winners].week as LeagueSeasonWeek];
  } else {
    const index = Math.max(-1, ...layout.brackets.map((bracket) => latestRound(bracket.rounds)));
    if (index === -1) return 'Not Started';
    label = layout.brackets[0].rounds[index].label;
    // Every conference plays the same round at once: "Conference Finals".
    if (layout.brackets.length > 1 && label.endsWith('Final')) label += 's';
    weeks = layout.brackets
      .map((bracket) => bracket.rounds[index]?.week)
      .filter((week): week is LeagueSeasonWeek => !!week);
  }
  const status = weeks.every(weekComplete)
    ? 'Complete'
    : weeks.some(weekStarted)
      ? 'In Progress'
      : 'Not Started';
  return `${label} — ${status}`;
}

/**
 * Fills a bracket box or a matchup card with a slot: its game, the teams with their marks and
 * seeds, what an unknown side shows, and a conference tag (`tagOf`, "" for none). Without a
 * `route` the game cannot be opened yet, so it is a preview.
 */
export function fillSlot(
  element: WACTBracketMatchup | WACTMatchupCard,
  slot: BracketSlot,
  seeds: ReadonlyMap<number, number>,
  teams: ReadonlyMap<number, SeasonTeam>,
  tagOf: (id: number) => string,
  route: string | null,
): void {
  element.matchup = slot.matchup;
  for (const side of ['away', 'home'] as const) {
    const id = side === 'away' ? slot.away : slot.home;
    const team = id === null ? null : (teams.get(id) ?? null);
    const mark = team ? { logo: team.logo, color: team.color } : null;
    if (side === 'away') {
      element.awayTeam = team;
      element.awayMark = mark;
    } else {
      element.homeTeam = team;
      element.homeMark = mark;
    }
    setOrRemove(element, `${side}-seed`, id === null ? null : (seeds.get(id) ?? null));
    setOrRemove(
      element,
      `${side}-placeholder`,
      side === 'away' ? slot.awayPlaceholder : slot.homePlaceholder,
    );
    setOrRemove(element, `${side}-conference`, (id === null ? '' : tagOf(id)) || null);
  }
  element.toggleAttribute('preview', route === null);
  if (route) element.dataset.route = route;
  else delete element.dataset.route;
}

/** The conference a team plays in, by `conferences` index, or null. */
export function conferenceIndexOf(
  conferences: readonly ConferenceData[],
  teamId: number,
): number | null {
  const index = conferences.findIndex((conference) =>
    conference.divisions.some((division) => division.teams.includes(teamId)),
  );
  return index === -1 ? null : index;
}

/** The conference name a combined bracket tags a team with, or "" when it has none. */
export function conferenceTag(conferences: readonly ConferenceData[], teamId: number): string {
  const index = conferenceIndexOf(conferences, teamId);
  return index === null ? '' : conferences[index].name;
}

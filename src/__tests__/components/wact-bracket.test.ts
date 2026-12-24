import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { FootballTeam, LeagueSeason, Rng } from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonMatchup, LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import { WACTBracket } from '../../components/wact-bracket.js';
import { WACTBracketRound } from '../../components/wact-bracket-round.js';
import { WACTBracketMatchup } from '../../components/wact-bracket-matchup.js';

// A four-team playoff, scheduled and simulated by fbsim-core, for its championship game
// before and after it is played.
const rng = Rng.fromSeed(7n);
const league = new LeagueSeason();
league.addTeam(0, FootballTeam.fromOveralls('Bears', 'CHI', 62, 70));
league.addTeam(1, FootballTeam.fromOveralls('Vikings', 'MIN', 68, 60));
league.addTeam(2, FootballTeam.fromOveralls('Packers', 'GB', 70, 58));
league.addTeam(3, FootballTeam.fromOveralls('Lions', 'DET', 66, 64));
league.generateSchedule(
  {
    weeks: 3,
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
    use_conference_brackets: false,
    playoff_teams_per_conference: 4,
    division_winners_guaranteed: false,
  },
  rng,
);
const rounds = (): LeagueSeasonWeek[] =>
  league.playoffs.conference_brackets.get(0) as LeagueSeasonWeek[];
league.simPlayoffRound(0, rng);
league.generateNextPlayoffRound(rng);
const championship = rounds()[1].matchups[0];
league.simPlayoffRound(1, rng);
const championshipFinal = rounds()[1].matchups[0];
const teams = league.teams as Map<number, FootballTeam>;
league.free();
rng.free();

const winnerName = (matchup: LeagueSeasonMatchup): string => {
  const { home_score, away_score } = matchup.context;
  return teams.get(home_score > away_score ? matchup.home_team : matchup.away_team)!.name;
};

/** Lets slot changes, mutation observers and the bracket's layout pass run. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const games = (n: number): string => '<wact-bracket-matchup></wact-bracket-matchup>'.repeat(n);
const bye = '<wact-bracket-matchup bye></wact-bracket-matchup>';
const round = (label: string, inner: string): string =>
  `<wact-bracket-round label="${label}">${inner}</wact-bracket-round>`;

/** Semifinals and a championship. */
const FOUR_TEAMS = round('Semifinals', games(2)) + round('Championship', games(1));

describe('WACTBracket', () => {
  let el: WACTBracket;

  const create = async (
    markup: string,
    attrs: Record<string, string> = {},
  ): Promise<WACTBracket> => {
    el = document.createElement('wact-bracket') as WACTBracket;
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    el.innerHTML = markup;
    document.body.appendChild(el);
    await el.whenReady();
    await settle();
    return el;
  };

  const shadow = (id: string, of: WACTBracket = el): HTMLElement =>
    of.root.getElementById(id) as HTMLElement;
  const paths = (of: WACTBracket = el): SVGPathElement[] =>
    Array.from(shadow('lines', of).querySelectorAll('path'));
  const matchups = (): WACTBracketMatchup[] =>
    Array.from(el.querySelectorAll('wact-bracket-matchup'));

  /** Puts a core game and its teams in a box. */
  const show = (box: WACTBracketMatchup, matchup: LeagueSeasonMatchup): void => {
    box.matchup = matchup;
    box.awayTeam = teams.get(matchup.away_team) ?? null;
    box.homeTeam = teams.get(matchup.home_team) ?? null;
  };

  beforeAll(() => {
    for (const Component of [WACTBracketMatchup, WACTBracketRound, WACTBracket]) {
      if (!customElements.get(Component.tagName)) {
        customElements.define(Component.tagName, Component);
      }
    }
  });

  afterEach(() => {
    el?.remove();
  });

  describe('registration', () => {
    it('has the tag name wact-bracket', () => {
      expect(WACTBracket.tagName).toBe('wact-bracket');
    });

    it('resolves whenReady after connecting', async () => {
      await create(FOUR_TEAMS);
      await expect(el.whenReady()).resolves.toBeUndefined();
    });
  });

  describe('structure', () => {
    it('lists its rounds in order', async () => {
      await create(FOUR_TEAMS);
      expect(el.rounds.map((r) => r.label)).toEqual(['Semifinals', 'Championship']);
      expect(el.groups).toHaveLength(0);
    });

    it('takes the first game of the last round as the final', async () => {
      await create(FOUR_TEAMS);
      expect(el.final).toBe(matchups()[2]);
    });

    it('has no final without rounds', async () => {
      await create('');
      expect(el.final).toBeNull();
      expect(el.champion).toBeNull();
    });
  });

  describe('accessibility', () => {
    it('is a group, named by its label when it has one', async () => {
      await create(FOUR_TEAMS, { label: 'Playoffs' });
      expect(el.getAttribute('role')).toBe('group');
      expect(el.getAttribute('aria-label')).toBe('Playoffs');
    });

    it('has no name without a label', async () => {
      await create(FOUR_TEAMS);
      expect(el.hasAttribute('aria-label')).toBe(false);
    });

    it('hides the connectors from assistive technology', async () => {
      await create(FOUR_TEAMS);
      expect(shadow('lines').getAttribute('aria-hidden')).toBe('true');
    });

    it('scrolls sideways when wider than its container', async () => {
      await create(FOUR_TEAMS);
      expect(getComputedStyle(shadow('scroller')).overflowX).toBe('auto');
    });
  });

  describe('champion slot', () => {
    it('is absent without champion-label', async () => {
      await create(FOUR_TEAMS);
      expect(shadow('champion-column').hidden).toBe(true);
    });

    it('shows TBD, dashed, before the final is over', async () => {
      await create(FOUR_TEAMS, { 'champion-label': 'Champion' });
      expect(shadow('champion-column').hidden).toBe(false);
      expect(shadow('champion-label').textContent).toBe('Champion');
      expect(shadow('champion-name').textContent).toBe('TBD');
      expect(shadow('champion').classList.contains('tbd')).toBe(true);
      expect(el.champion).toBeNull();
    });

    it("is a group named by its label, around the final's winner", async () => {
      await create(FOUR_TEAMS, { 'champion-label': 'Champion' });
      expect(shadow('champion-column').getAttribute('role')).toBe('group');
      expect(shadow('champion-column').getAttribute('aria-label')).toBe('Champion');
      expect(shadow('champion-label').getAttribute('aria-hidden')).toBe('true');
    });

    it('stays TBD while the final is pending', async () => {
      await create(FOUR_TEAMS, { 'champion-label': 'Champion' });
      show(matchups()[2], championship);
      await settle();
      expect(shadow('champion-name').textContent).toBe('TBD');
    });

    it("shows the final's winner from fbsim-core once it is over", async () => {
      await create(FOUR_TEAMS, { 'champion-label': 'Champion' });
      show(matchups()[2], championshipFinal);
      await settle();
      const name = winnerName(championshipFinal);
      expect(el.champion).toBe(name);
      expect(shadow('champion-name').textContent).toBe(name);
      expect(shadow('champion-name').title).toBe(name);
      expect(shadow('champion').classList.contains('tbd')).toBe(false);
    });

    it('follows the final from pending to over', async () => {
      await create(FOUR_TEAMS, { 'champion-label': 'Champion' });
      show(matchups()[2], championship);
      await settle();
      show(matchups()[2], championshipFinal);
      await settle();
      expect(shadow('champion-name').textContent).toBe(winnerName(championshipFinal));
    });

    it('appears and goes when champion-label is set and removed', async () => {
      await create(FOUR_TEAMS);
      el.championLabel = 'Champion';
      await settle();
      expect(shadow('champion-column').hidden).toBe(false);
      el.championLabel = null;
      await settle();
      expect(shadow('champion-column').hidden).toBe(true);
    });
  });

  describe('connectors', () => {
    it('joins each pair of games to the game they feed', async () => {
      await create(FOUR_TEAMS);
      expect(paths()).toHaveLength(2);
    });

    it('adds a connector from the final to the champion slot', async () => {
      await create(FOUR_TEAMS, { 'champion-label': 'Champion' });
      expect(paths()).toHaveLength(3);
    });

    it('joins every round of an eight-team bracket', async () => {
      await create(
        round('Quarterfinals', games(4)) + round('Semifinals', games(2)) + round('Final', games(1)),
      );
      expect(paths()).toHaveLength(6);
    });

    it('draws nothing from a bye', async () => {
      await create(
        round('Wild Card', bye + games(1) + bye + games(1)) +
          round('Semifinals', games(2)) +
          round('Championship', games(1)),
        { 'champion-label': 'Champion' },
      );
      // One connector into each semifinal, two into the championship, one to the champion.
      expect(paths()).toHaveLength(5);
    });

    it('runs from the facing side of one game to the middle of the next', async () => {
      await create(FOUR_TEAMS);
      const rect = (left: number, top: number): DOMRect =>
        ({ left, top, right: left + 160, bottom: top + 48, width: 160, height: 48 }) as DOMRect;
      const [top, bottom, final] = matchups();
      vi.spyOn(shadow('grid'), 'getBoundingClientRect').mockReturnValue(rect(0, 0));
      vi.spyOn(top, 'getBoundingClientRect').mockReturnValue(rect(0, 0));
      vi.spyOn(bottom, 'getBoundingClientRect').mockReturnValue(rect(0, 64));
      vi.spyOn(final, 'getBoundingClientRect').mockReturnValue(rect(200, 32));
      el.setAttribute('label', 'redraw');
      await settle();
      expect(paths().map((p) => p.getAttribute('d'))).toEqual([
        'M 160 24 H 180 V 56 H 200',
        'M 160 88 H 180 V 56 H 200',
      ]);
    });

    it('mirrors when the next round is to the left (right to left)', async () => {
      await create(FOUR_TEAMS);
      const rect = (left: number, top: number): DOMRect =>
        ({ left, top, right: left + 160, bottom: top + 48, width: 160, height: 48 }) as DOMRect;
      const [top, bottom, final] = matchups();
      vi.spyOn(shadow('grid'), 'getBoundingClientRect').mockReturnValue(rect(0, 0));
      vi.spyOn(top, 'getBoundingClientRect').mockReturnValue(rect(200, 0));
      vi.spyOn(bottom, 'getBoundingClientRect').mockReturnValue(rect(200, 64));
      vi.spyOn(final, 'getBoundingClientRect').mockReturnValue(rect(0, 32));
      el.setAttribute('label', 'redraw');
      await settle();
      expect(paths()[0].getAttribute('d')).toBe('M 200 24 H 180 V 56 H 160');
    });

    it('redraws when a game becomes a bye', async () => {
      await create(FOUR_TEAMS);
      matchups()[0].setAttribute('bye', '');
      await settle();
      expect(paths()).toHaveLength(1);
    });

    it('redraws when a round is added', async () => {
      await create(round('Semifinals', games(2)));
      expect(paths()).toHaveLength(0);
      el.insertAdjacentHTML('beforeend', round('Championship', games(1)));
      await settle();
      expect(paths()).toHaveLength(2);
    });
  });

  describe('nested brackets', () => {
    const CONFERENCES =
      '<wact-bracket label="East Conference">' +
      round('Conference Final', games(1)) +
      '</wact-bracket>' +
      '<wact-bracket label="West Conference">' +
      round('Conference Final', games(1)) +
      '</wact-bracket>' +
      round('Winners Bracket', games(1));

    it('lists the nested brackets in order', async () => {
      await create(CONFERENCES);
      expect(el.groups.map((g) => g.label)).toEqual(['East Conference', 'West Conference']);
      expect(el.rounds.map((r) => r.label)).toEqual(['Winners Bracket']);
      expect(el.groups.every((g) => g.nested)).toBe(true);
      expect(el.nested).toBe(false);
    });

    it('stacks them in the first column, under a header row', async () => {
      await create(CONFERENCES);
      const grid = shadow('grid');
      expect(grid.classList.contains('grouped')).toBe(true);
      expect(grid.style.gridTemplateRows).toBe('auto repeat(2, auto)');
    });

    it("heads their column with the first nested bracket's round labels", async () => {
      await create(CONFERENCES);
      const labels = Array.from(shadow('group-labels').children).map((l) => l.textContent);
      expect(labels).toEqual(['Conference Final']);
      expect(shadow('group-labels').getAttribute('aria-hidden')).toBe('true');
    });

    it('shows each nested bracket its own name, and names its group', async () => {
      await create(CONFERENCES);
      const [east] = el.groups;
      expect(shadow('scroller', east).classList.contains('nested')).toBe(true);
      expect(shadow('group-label', east).textContent).toBe('East Conference');
      expect(east.getAttribute('aria-label')).toBe('East Conference');
    });

    it('feeds the first round from each nested final, in order', async () => {
      await create(CONFERENCES, { 'champion-label': 'Champion' });
      // East and West finals into the Winners Bracket game, then the champion.
      expect(paths()).toHaveLength(3);
      expect(paths(el.groups[0])).toHaveLength(0);
    });

    it('gives a nested bracket no champion slot', async () => {
      await create(
        '<wact-bracket label="East" champion-label="Champion">' +
          round('Conference Final', games(1)) +
          '</wact-bracket>' +
          round('Winners Bracket', games(1)),
      );
      expect(shadow('champion-column', el.groups[0]).hidden).toBe(true);
    });

    it('is not grouped without nested brackets', async () => {
      await create(FOUR_TEAMS);
      expect(shadow('grid').classList.contains('grouped')).toBe(false);
      expect(shadow('grid').style.gridTemplateRows).toBe('');
    });
  });

  describe('cleanup', () => {
    it('stops observing when removed', async () => {
      const disconnect = vi.fn();
      const original = globalThis.ResizeObserver;
      globalThis.ResizeObserver = class {
        observe(): void {}
        unobserve(): void {}
        disconnect = disconnect;
      } as unknown as typeof ResizeObserver;
      try {
        await create(FOUR_TEAMS);
        el.remove();
        expect(disconnect).toHaveBeenCalled();
      } finally {
        globalThis.ResizeObserver = original;
      }
    });
  });
});

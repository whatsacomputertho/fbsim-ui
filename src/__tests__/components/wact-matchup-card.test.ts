import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { FootballTeam, LeagueSeason, Rng } from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonMatchup, LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import { WACTMatchupCard } from '../../components/wact-matchup-card.js';
import { WACTCard } from '../../components/wact-card.js';
import { WACTIcon } from '../../components/wact-icon.js';
import { WACTTeamMark } from '../../components/wact-team-mark.js';

// One seeded season, scheduled and simulated by fbsim-core: weeks 1-3 played, a game part-way
// through in week 4, week 5 not started.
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
for (let play = 0; play < 40; play++) league.simPlay(3, 0, rng);
const weeks = league.weeks as LeagueSeasonWeek[];
const season = {
  teams: league.teams as Map<number, FootballTeam>,
  pending: weeks[4].matchups[0],
  live: weeks[3].matchups[0],
  finals: weeks.slice(0, 3).flatMap((week) => week.matchups),
};
league.free();
rng.free();

type Side = 'away' | 'home';

interface Setup {
  matchup?: LeagueSeasonMatchup | null;
  away?: FootballTeam | null;
  home?: FootballTeam | null;
  attrs?: Record<string, string>;
}

const teamOf = (id: number): FootballTeam => {
  const team = season.teams.get(id);
  if (!team) throw new Error(`No team with id ${id}`);
  return team;
};

/** A game with both of its teams looked up in the season. */
const game = (matchup: LeagueSeasonMatchup, attrs: Record<string, string> = {}): Setup => ({
  matchup,
  away: teamOf(matchup.away_team),
  home: teamOf(matchup.home_team),
  attrs,
});

const finalWonBy = (side: Side): LeagueSeasonMatchup => {
  const found = season.finals.find(({ context }) =>
    side === 'home'
      ? context.home_score > context.away_score
      : context.away_score > context.home_score,
  );
  if (!found) throw new Error(`The fixture season has no final won by the ${side} team`);
  return found;
};

describe('WACTMatchupCard', () => {
  let el: WACTMatchupCard;

  const create = async ({
    matchup = null,
    away = null,
    home = null,
    attrs = {},
  }: Setup = {}): Promise<WACTMatchupCard> => {
    el = document.createElement('wact-matchup-card') as WACTMatchupCard;
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    el.matchup = matchup;
    el.awayTeam = away;
    el.homeTeam = home;
    document.body.appendChild(el);
    await el.whenReady();
    return el;
  };

  const card = (): WACTCard => el.root.getElementById('card') as WACTCard;
  /** The element inside wact-card that carries the link role and takes focus. */
  const target = (): HTMLElement => card().root.getElementById('card') as HTMLElement;
  const row = (side: Side): HTMLElement => el.root.getElementById(side) as HTMLElement;
  const cell = (side: Side, name: 'at' | 'seed' | 'name' | 'score' | 'label'): HTMLElement =>
    row(side).querySelector(`.${name}`) as HTMLElement;
  const text = (side: Side, name: 'seed' | 'name' | 'score'): string =>
    cell(side, name).textContent ?? '';
  const status = (): string => el.root.getElementById('status')?.textContent ?? '';
  const summary = (): string => el.root.getElementById('summary')?.textContent ?? '';
  const opened = (): Event[] => {
    const events: Event[] = [];
    el.addEventListener('matchup-open', (e) => events.push(e));
    return events;
  };

  beforeAll(() => {
    for (const C of [WACTIcon, WACTCard, WACTTeamMark, WACTMatchupCard]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  describe('registration', () => {
    it('has the tag name wact-matchup-card', () => {
      expect(WACTMatchupCard.tagName).toBe('wact-matchup-card');
    });

    it('resolves whenReady after connecting', async () => {
      await create(game(season.pending));
      await expect(el.whenReady()).resolves.toBeUndefined();
    });
  });

  describe('built on wact-card', () => {
    it('is one link-type card with a chevron', async () => {
      await create(game(season.pending));
      expect(card().getAttribute('interactive')).toBe('link');
      expect(card().hasAttribute('chevron')).toBe(true);
      expect(target().getAttribute('role')).toBe('link');
      expect(target().getAttribute('tabindex')).toBe('0');
    });

    it('hides the drawn rows from screen readers and names the link with the summary', async () => {
      await create(game(season.pending));
      expect(el.root.getElementById('content')?.getAttribute('aria-hidden')).toBe('true');
      expect(el.root.getElementById('summary')?.parentElement).toBe(card());
    });

    it('holds no buttons or links of its own', async () => {
      await create(game(season.pending));
      expect(el.root.querySelectorAll('button, a, [role="button"], [role="link"]')).toHaveLength(0);
    });
  });

  describe('pending', () => {
    it('draws away above home, home after an "@", with dashes for scores', async () => {
      const setup = game(season.pending);
      await create(setup);
      expect(text('away', 'name')).toBe(setup.away?.name);
      expect(text('home', 'name')).toBe(setup.home?.name);
      expect(cell('away', 'at').hidden).toBe(true);
      expect(cell('home', 'at').hidden).toBe(false);
      expect(cell('home', 'at').textContent).toBe('@');
      for (const side of ['away', 'home'] as const) {
        expect(text(side, 'score')).toBe('—');
        expect(cell(side, 'score').classList.contains('none')).toBe(true);
      }
    });

    it('shows "Pending" and reflects the status', async () => {
      await create(game(season.pending));
      expect(status()).toBe('Pending');
      expect(el.status).toBe('pending');
      expect(el.getAttribute('status')).toBe('pending');
    });

    it('reads as the whole game', async () => {
      const setup = game(season.pending);
      await create(setup);
      const label = `${setup.away?.name} at ${setup.home?.name}, pending`;
      expect(el.label).toBe(label);
      expect(summary()).toBe(label);
    });

    it('is pending with both teams known and no league game yet', async () => {
      const { away, home } = game(season.pending);
      await create({ away, home });
      expect(el.status).toBe('pending');
      expect(status()).toBe('Pending');
    });
  });

  describe('in progress', () => {
    it('shows the live score', async () => {
      await create(game(season.live));
      const { context } = season.live;
      expect(text('away', 'score')).toBe(String(context.away_score));
      expect(text('home', 'score')).toBe(String(context.home_score));
      expect(cell('away', 'score').classList.contains('none')).toBe(false);
    });

    it('shows the period and clock as the status', async () => {
      await create(game(season.live));
      expect(el.status).toBe('in-progress');
      expect(el.getAttribute('status')).toBe('in-progress');
      expect(status()).toMatch(new RegExp(`^Q${season.live.context.quarter} \\d+:\\d\\d$`));
    });

    it('reads the period and clock in words', async () => {
      const setup = game(season.live);
      await create(setup);
      const { context } = season.live;
      const clock = status().split(' ')[1];
      expect(el.label).toBe(
        `${setup.away?.name} ${context.away_score} at ${setup.home?.name} ${context.home_score}, ` +
          `quarter ${context.quarter}, ${clock} left`,
      );
    });

    it('names overtime periods "OT", then "OT2"', async () => {
      // The live game, moved into overtime: only the quarter changes.
      const overtime = structuredClone(season.live);
      overtime.context.quarter = 5;
      await create(game(overtime));
      expect(status()).toMatch(/^OT \d+:\d\d$/);
      expect(el.label).toMatch(/, overtime, \d+:\d\d left$/);
      overtime.context.quarter = 6;
      el.matchup = overtime;
      expect(status()).toMatch(/^OT2 \d+:\d\d$/);
      expect(el.label).toMatch(/, overtime 2, \d+:\d\d left$/);
    });

    it('marks nobody as winner or loser', async () => {
      await create(game(season.live));
      for (const side of ['away', 'home'] as const) {
        expect(row(side).classList.contains('winner')).toBe(false);
        expect(row(side).classList.contains('loser')).toBe(false);
      }
    });
  });

  describe('final', () => {
    it.each(['home', 'away'] as const)('emphasizes the %s winner', async (side) => {
      const setup = game(finalWonBy(side));
      await create(setup);
      const loser = side === 'home' ? 'away' : 'home';
      expect(row(side).classList.contains('winner')).toBe(true);
      expect(row(loser).classList.contains('loser')).toBe(true);
      expect(status()).toBe('Final');
      expect(el.getAttribute('status')).toBe('final');
      expect(el.winner?.name).toBe(setup[side]?.name);
    });

    it('reads the score and the winner', async () => {
      const matchup = finalWonBy('home');
      const setup = game(matchup);
      await create(setup);
      const { context } = matchup;
      expect(el.label).toBe(
        `${setup.away?.name} ${context.away_score} at ${setup.home?.name} ${context.home_score}, ` +
          `final, ${setup.home?.name} won`,
      );
    });

    it('returns a copy of the winner', async () => {
      await create(game(finalWonBy('home')));
      const winner = el.winner as FootballTeam;
      winner.name = 'Changed';
      expect(el.winner?.name).not.toBe('Changed');
    });

    it('has no winner before the game is over', async () => {
      await create(game(season.live));
      expect(el.winner).toBeNull();
    });
  });

  describe('seeds and conference tags', () => {
    it('shows seeds before the names and reads them', async () => {
      const setup = game(season.pending, { 'away-seed': '4', 'home-seed': '1' });
      await create(setup);
      expect(text('away', 'seed')).toBe('4');
      expect(text('home', 'seed')).toBe('1');
      expect(el.label).toBe(`4 ${setup.away?.name} at 1 ${setup.home?.name}, pending`);
    });

    it('leaves the seed out when it is missing or not a whole number', async () => {
      await create(game(season.pending, { 'away-seed': '2.5' }));
      expect(text('away', 'seed')).toBe('');
      expect(text('home', 'seed')).toBe('');
    });

    it('tags each team with its conference', async () => {
      const setup = game(season.pending, { 'away-conference': 'West', 'home-conference': 'East' });
      await create(setup);
      expect(text('away', 'name')).toBe(`${setup.away?.name} (West)`);
      expect(text('home', 'name')).toBe(`${setup.home?.name} (East)`);
    });
  });

  describe('waiting for an opponent', () => {
    it('shows the placeholder and "Waiting"', async () => {
      const home = teamOf(0);
      await create({
        home,
        attrs: { 'away-placeholder': 'West champion', 'home-seed': '1', 'home-conference': 'East' },
      });
      expect(text('away', 'name')).toBe('West champion');
      expect(row('away').classList.contains('unknown')).toBe(true);
      expect(status()).toBe('Waiting');
      expect(el.getAttribute('status')).toBe('waiting');
      expect(el.label).toBe(`West champion at 1 ${home.name} (East), waiting`);
    });

    it('shows "TBD" without a placeholder', async () => {
      await create({ home: teamOf(0) });
      expect(text('away', 'name')).toBe('TBD');
    });

    it('still opens, showing the known team', async () => {
      await create({ home: teamOf(0) });
      expect(el.interactive).toBe(true);
      const events = opened();
      target().click();
      expect(events).toHaveLength(1);
    });

    it('cannot be opened with neither team known', async () => {
      await create();
      expect(el.interactive).toBe(false);
      expect(card().hasAttribute('interactive')).toBe(false);
    });
  });

  describe('preview', () => {
    it('is not a link, not focusable and has no chevron', async () => {
      await create(game(season.pending, { preview: '' }));
      expect(el.interactive).toBe(false);
      expect(card().hasAttribute('interactive')).toBe(false);
      expect(target().hasAttribute('role')).toBe(false);
      expect(target().hasAttribute('tabindex')).toBe(false);
      expect(card().root.getElementById('chevron')?.hidden).toBe(true);
    });

    it('does not fire matchup-open', async () => {
      await create(game(season.pending, { preview: '' }));
      const events = opened();
      target().click();
      expect(events).toHaveLength(0);
    });

    it('becomes a link when preview is removed', async () => {
      await create(game(season.pending, { preview: '' }));
      el.preview = false;
      expect(card().getAttribute('interactive')).toBe('link');
      expect(target().getAttribute('role')).toBe('link');
    });
  });

  describe('opening', () => {
    it('fires matchup-open on click, bubbling but not composed, without a detail', async () => {
      await create(game(season.pending));
      const events = opened();
      target().click();
      expect(events).toHaveLength(1);
      const event = events[0] as CustomEvent;
      expect(event.bubbles).toBe(true);
      expect(event.composed).toBe(false);
      expect(event.detail).toBeNull();
    });

    it('fires matchup-open on Enter', async () => {
      await create(game(season.pending));
      const events = opened();
      target().dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      );
      expect(events).toHaveLength(1);
    });

    it('moves focus to the card with focus()', async () => {
      await create(game(season.pending));
      el.focus();
      expect(card().root.activeElement).toBe(target());
    });
  });

  describe('data', () => {
    it('follows the matchup as the game is played', async () => {
      const { away, home } = game(season.pending);
      await create({ away, home });
      el.matchup = season.live;
      expect(el.getAttribute('status')).toBe('in-progress');
      el.matchup = finalWonBy('home');
      expect(el.getAttribute('status')).toBe('final');
    });

    it('copies values in and out', async () => {
      const setup = game(season.pending);
      await create(setup);
      const team = el.awayTeam as FootballTeam;
      team.name = 'Changed';
      expect(el.awayTeam?.name).toBe(setup.away?.name);
      const matchup = el.matchup as LeagueSeasonMatchup;
      matchup.context.home_score = 99;
      expect(el.matchup?.context.home_score).toBe(season.pending.context.home_score);
    });

    it('takes fbsim-core team objects as well as team data', async () => {
      const bears = FootballTeam.fromOveralls('Bears', 'CHI', 70, 60);
      await create({ away: bears, home: teamOf(1) });
      bears.free();
      expect(text('away', 'name')).toBe('Bears');
      expect(el.awayTeam?.name).toBe('Bears');
      expect(summary()).toContain('Bears');
    });
  });

  describe('team mark', () => {
    const mark = (side: Side): HTMLElement =>
      row(side).querySelector('wact-team-mark') as HTMLElement;

    it("draws each side's mark with wact-team-mark", async () => {
      await create(game(season.pending));
      el.awayMark = { logo: '/bears.svg' };
      el.homeMark = { color: '#0b3d91' };
      expect(mark('away').getAttribute('logo')).toBe('/bears.svg');
      expect(mark('away').hasAttribute('color')).toBe(false);
      expect(mark('home').getAttribute('color')).toBe('#0b3d91');
      expect(mark('home').hasAttribute('logo')).toBe(false);
    });

    it('copies marks in and out, and draws an empty ring without one', async () => {
      await create(game(season.pending));
      const given = { logo: '/bears.svg' };
      el.awayMark = given;
      given.logo = '/changed.svg';
      expect(el.awayMark?.logo).toBe('/bears.svg');
      el.awayMark = null;
      expect(el.awayMark).toBeNull();
      expect(mark('away').hasAttribute('logo')).toBe(false);
      expect(mark('away').hasAttribute('color')).toBe(false);
    });

    it('hides the mark of an unknown side but keeps its space', async () => {
      await create({ home: teamOf(0) });
      expect(row('away').classList.contains('unknown')).toBe(true);
    });
  });
});

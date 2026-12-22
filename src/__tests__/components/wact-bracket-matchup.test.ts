import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { FootballTeam, LeagueSeason, Rng } from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonMatchup, LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import { WACTBracketMatchup } from '../../components/wact-bracket-matchup.js';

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

/** A game with both teams known. */
interface Game {
  matchup: LeagueSeasonMatchup;
  away: FootballTeam;
  home: FootballTeam;
  attrs: Record<string, string>;
}

interface Setup {
  matchup?: LeagueSeasonMatchup | null;
  away?: FootballTeam | null;
  home?: FootballTeam | null;
  attrs?: Record<string, string>;
}

const teamOf = (teams: Map<number, FootballTeam>, id: number): FootballTeam => {
  const team = teams.get(id);
  if (!team) throw new Error(`No team with id ${id}`);
  return team;
};

/** A first-round playoff game, with both teams and their seeds from the core. */
const bracketGame = (played = false): Game => {
  const matchup = (played ? playoffs.firstRoundFinal : playoffs.firstRound).matchups[0];
  return {
    matchup,
    away: teamOf(playoffs.teams, matchup.away_team),
    home: teamOf(playoffs.teams, matchup.home_team),
    attrs: {
      'away-seed': String(playoffs.seeds.get(matchup.away_team)),
      'home-seed': String(playoffs.seeds.get(matchup.home_team)),
    },
  };
};

/** A regular-season game (no seeds). */
const regular = (matchup: LeagueSeasonMatchup): Game => ({
  matchup,
  away: teamOf(season.teams, matchup.away_team),
  home: teamOf(season.teams, matchup.home_team),
  attrs: {},
});

const finalWonBy = (side: 'home' | 'away'): LeagueSeasonMatchup => {
  const found = season.finals.find(({ context }) =>
    side === 'home'
      ? context.home_score > context.away_score
      : context.away_score > context.home_score,
  );
  if (!found) throw new Error(`The fixture season has no final won by the ${side} team`);
  return found;
};

describe('WACTBracketMatchup', () => {
  let el: WACTBracketMatchup;

  const create = async ({
    matchup = null,
    away = null,
    home = null,
    attrs = {},
  }: Setup = {}): Promise<WACTBracketMatchup> => {
    el = document.createElement('wact-bracket-matchup') as WACTBracketMatchup;
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    el.matchup = matchup;
    el.awayTeam = away;
    el.homeTeam = home;
    document.body.appendChild(el);
    await el.whenReady();
    return el;
  };

  /** The away (top) and home (bottom) rows. */
  const row = (side: 'away' | 'home'): HTMLElement => el.root.getElementById(side) as HTMLElement;
  const text = (side: 'away' | 'home', cell: 'seed' | 'name' | 'score'): string =>
    row(side).querySelector(`.${cell}`)?.textContent ?? '';
  const box = (): HTMLElement => el.root.getElementById('box') as HTMLElement;
  const summary = (): string => el.root.getElementById('summary')?.textContent ?? '';
  const opened = (): Event[] => {
    const events: Event[] = [];
    el.addEventListener('matchup-open', (e) => events.push(e));
    return events;
  };
  const press = (key: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    el.dispatchEvent(event);
    return event;
  };

  beforeAll(() => {
    if (!customElements.get(WACTBracketMatchup.tagName)) {
      customElements.define(WACTBracketMatchup.tagName, WACTBracketMatchup);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  describe('registration', () => {
    it('has the tag name wact-bracket-matchup', () => {
      expect(WACTBracketMatchup.tagName).toBe('wact-bracket-matchup');
    });

    it('resolves whenReady after connecting', async () => {
      await create(bracketGame());
      await expect(el.whenReady()).resolves.toBeUndefined();
    });
  });

  describe('pending', () => {
    it('draws away above home with seeds, names and no scores', async () => {
      const game = bracketGame();
      await create(game);
      expect(text('away', 'seed')).toBe(game.attrs['away-seed']);
      expect(text('away', 'name')).toBe(game.away.name);
      expect(text('home', 'seed')).toBe(game.attrs['home-seed']);
      expect(text('home', 'name')).toBe(game.home.name);
      expect(text('away', 'score')).toBe('');
      expect(text('home', 'score')).toBe('');
      expect(el.status).toBe('pending');
    });

    it('reads as the whole game', async () => {
      const game = bracketGame();
      await create(game);
      const label =
        `${game.attrs['away-seed']} ${game.away.name}, ` +
        `${game.attrs['home-seed']} ${game.home.name}, pending`;
      expect(el.getAttribute('aria-label')).toBe(label);
      expect(summary()).toBe(label);
    });

    it('marks nobody as winner or loser', async () => {
      await create(bracketGame());
      for (const side of ['away', 'home'] as const) {
        expect(row(side).classList.contains('winner')).toBe(false);
        expect(row(side).classList.contains('loser')).toBe(false);
      }
    });
  });

  describe('in progress', () => {
    it('shows the live scores from the core context with nobody bold', async () => {
      const game = regular(season.live);
      await create(game);
      const { away_score, home_score } = season.live.context;
      expect(text('away', 'score')).toBe(String(away_score));
      expect(text('home', 'score')).toBe(String(home_score));
      expect(row('away').classList.contains('winner')).toBe(false);
      expect(row('home').classList.contains('winner')).toBe(false);
      expect(el.status).toBe('in-progress');
      expect(el.getAttribute('aria-label')).toBe(
        `${game.away.name} ${away_score}, ${game.home.name} ${home_score}, in progress`,
      );
    });
  });

  describe('final', () => {
    it.each(['home', 'away'] as const)(
      'makes the winner bold and the loser grey (%s win)',
      async (winner) => {
        await create(regular(finalWonBy(winner)));
        const loser = winner === 'home' ? 'away' : 'home';
        expect(el.status).toBe('final');
        expect(row(winner).classList.contains('winner')).toBe(true);
        expect(row(loser).classList.contains('loser')).toBe(true);
        expect(row(winner).classList.contains('loser')).toBe(false);
      },
    );

    it('names the winner, so the result is not shown by weight and colour alone', async () => {
      const matchup = finalWonBy('home');
      const game = regular(matchup);
      await create(game);
      const { away_score, home_score } = matchup.context;
      expect(el.getAttribute('aria-label')).toBe(
        `${game.away.name} ${away_score}, ${game.home.name} ${home_score}, ` +
          `final, ${game.home.name} won`,
      );
    });
  });

  describe('unknown sides', () => {
    it('shows TBD for a side with nothing known, and still opens', async () => {
      const team = teamOf(playoffs.teams, 0);
      await create({ away: team, attrs: { 'away-seed': '1' } });
      expect(text('home', 'name')).toBe('TBD');
      expect(row('home').classList.contains('unknown')).toBe(true);
      expect(el.interactive).toBe(true);
      expect(el.getAttribute('role')).toBe('link');
      expect(el.status).toBe('waiting');
      expect(el.getAttribute('aria-label')).toBe(`1 ${team.name}, TBD`);
    });

    it('names the source of a side when it is known', async () => {
      const team = teamOf(playoffs.teams, 0);
      await create({
        away: team,
        attrs: { 'away-conference': 'East', 'home-placeholder': 'West champion' },
      });
      expect(text('away', 'name')).toBe(`${team.name} (East)`);
      expect(text('home', 'name')).toBe('West champion');
      expect(el.getAttribute('aria-label')).toBe(`${team.name} (East), West champion`);
    });

    it('is pending without a core matchup once both teams are known', async () => {
      const { away, home } = bracketGame();
      await create({ away, home });
      expect(el.status).toBe('pending');
      expect(text('away', 'score')).toBe('');
    });

    it('is dashed and not interactive with both teams unknown', async () => {
      await create();
      expect(box().classList.contains('unknown')).toBe(true);
      expect(text('away', 'name')).toBe('TBD');
      expect(text('home', 'name')).toBe('TBD');
      expect(el.interactive).toBe(false);
      expect(el.status).toBe('waiting');
      expect(el.hasAttribute('role')).toBe(false);
      expect(el.hasAttribute('tabindex')).toBe(false);
      expect(summary()).toBe('TBD, TBD');
    });
  });

  describe('seeds', () => {
    it('gives seeds a column when any side has one', async () => {
      await create(bracketGame());
      expect(box().classList.contains('seeded')).toBe(true);
    });

    it('drops the seed column when no side has a seed', async () => {
      await create(regular(season.pending));
      expect(box().classList.contains('seeded')).toBe(false);
    });

    it('ignores a seed that is not a whole number', async () => {
      await create({ ...regular(season.pending), attrs: { 'away-seed': 'first' } });
      expect(box().classList.contains('seeded')).toBe(false);
      expect(text('away', 'seed')).toBe('');
    });
  });

  describe('winner and status', () => {
    it('reports the winning team once the game is final', async () => {
      const matchup = finalWonBy('home');
      const game = regular(matchup);
      await create(game);
      expect(el.winner?.name).toBe(game.home.name);
    });

    it('has no winner before the game is over', async () => {
      await create(regular(season.live));
      expect(el.winner).toBeNull();
    });

    it('returns a copy of the winner', async () => {
      const game = regular(finalWonBy('away'));
      await create(game);
      el.winner!.name = 'Changed';
      expect(el.winner?.name).toBe(game.away.name);
    });

    it('reflects its status as an attribute', async () => {
      await create(regular(season.pending));
      expect(el.getAttribute('status')).toBe('pending');
      el.matchup = season.live;
      expect(el.getAttribute('status')).toBe('in-progress');
      el.matchup = finalWonBy('home');
      expect(el.getAttribute('status')).toBe('final');
    });

    it('reflects waiting with a side unknown', async () => {
      await create({ away: bracketGame().away });
      expect(el.getAttribute('status')).toBe('waiting');
    });
  });

  describe('logo and color', () => {
    const logo = (side: 'away' | 'home'): HTMLImageElement =>
      row(side).querySelector('.logo') as HTMLImageElement;
    const swatch = (side: 'away' | 'home'): HTMLElement =>
      row(side).querySelector('.swatch') as HTMLElement;

    it('shows the logo when a URL is given, and no swatch', async () => {
      await create({ ...bracketGame(), attrs: { 'away-logo': '/away.png', 'away-color': 'red' } });
      expect(logo('away').hidden).toBe(false);
      expect(logo('away').getAttribute('src')).toBe('/away.png');
      expect(logo('away').alt).toBe('');
      expect(swatch('away').hidden).toBe(true);
    });

    it('shows the color in a circle when there is no logo', async () => {
      await create({ ...bracketGame(), attrs: { 'home-color': '#1a5276' } });
      expect(logo('home').hidden).toBe(true);
      expect(logo('home').hasAttribute('src')).toBe(false);
      expect(swatch('home').hidden).toBe(false);
      expect(swatch('home').style.backgroundColor).not.toBe('');
    });

    it('shows an empty circle with neither a logo nor a color', async () => {
      await create(bracketGame());
      expect(logo('away').hidden).toBe(true);
      expect(swatch('away').hidden).toBe(false);
      expect(swatch('away').style.backgroundColor).toBe('');
    });

    it('falls back to the color when the logo fails to load', async () => {
      await create({
        ...bracketGame(),
        attrs: { 'away-logo': '/missing.png', 'away-color': 'green' },
      });
      logo('away').dispatchEvent(new Event('error'));
      expect(logo('away').hidden).toBe(true);
      expect(swatch('away').hidden).toBe(false);
      expect(swatch('away').style.backgroundColor).toBe('green');
    });

    it('tries a new logo URL after one failed', async () => {
      await create({ ...bracketGame(), attrs: { 'away-logo': '/missing.png' } });
      logo('away').dispatchEvent(new Event('error'));
      el.setAttribute('away-logo', '/found.png');
      expect(logo('away').hidden).toBe(false);
      expect(logo('away').getAttribute('src')).toBe('/found.png');
    });

    it('updates when the attributes change', async () => {
      await create(bracketGame());
      el.setAttribute('home-color', 'blue');
      expect(swatch('home').style.backgroundColor).toBe('blue');
      el.setAttribute('home-logo', '/home.png');
      expect(logo('home').hidden).toBe(false);
      el.removeAttribute('home-logo');
      expect(logo('home').hidden).toBe(true);
      expect(swatch('home').style.backgroundColor).toBe('blue');
    });

    it('draws no mark for an unknown side', async () => {
      await create({ away: bracketGame().away, attrs: { 'home-color': 'red' } });
      expect(getComputedStyle(row('home').querySelector('.mark') as HTMLElement).display).toBe(
        'none',
      );
    });

    it('keeps the mark out of the accessible name', async () => {
      const game = bracketGame();
      await create({ ...game, attrs: { ...game.attrs, 'away-logo': '/away.png' } });
      expect(el.getAttribute('aria-label')).toBe(
        `${game.attrs['away-seed']} ${game.away.name}, ` +
          `${game.attrs['home-seed']} ${game.home.name}, pending`,
      );
    });
  });

  describe('conference tags', () => {
    it('tags each team in a combined bracket', async () => {
      const game = bracketGame(true);
      await create({
        ...game,
        attrs: { ...game.attrs, 'away-conference': 'E', 'home-conference': 'W' },
      });
      expect(text('away', 'name')).toBe(`${game.away.name} (E)`);
      expect(text('home', 'name')).toBe(`${game.home.name} (W)`);
      expect(el.getAttribute('aria-label')).toContain(`${game.away.name} (E)`);
    });
  });

  describe('preview', () => {
    const previewGame = (): Setup => {
      const game = bracketGame();
      return { ...game, attrs: { ...game.attrs, preview: '' } };
    };

    it('draws the game solid but is not interactive', async () => {
      await create(previewGame());
      expect(box().classList.contains('unknown')).toBe(false);
      expect(el.interactive).toBe(false);
      expect(el.hasAttribute('role')).toBe(false);
      expect(el.hasAttribute('aria-label')).toBe(false);
      expect(summary()).toContain('pending');
    });

    it('becomes interactive when preview is removed', async () => {
      await create(previewGame());
      el.preview = false;
      expect(el.getAttribute('role')).toBe('link');
      expect(box().classList.contains('interactive')).toBe(true);
    });

    it('does not open on click', async () => {
      await create(previewGame());
      const events = opened();
      el.click();
      expect(events).toHaveLength(0);
    });
  });

  describe('bye', () => {
    it('is hidden from assistive technology and not interactive', async () => {
      await create({ attrs: { bye: '' } });
      expect(el.bye).toBe(true);
      expect(el.getAttribute('aria-hidden')).toBe('true');
      expect(el.interactive).toBe(false);
      expect(el.hasAttribute('tabindex')).toBe(false);
    });

    it('clears aria-hidden when bye is removed', async () => {
      const game = bracketGame();
      await create({ ...game, attrs: { ...game.attrs, bye: '' } });
      el.bye = false;
      expect(el.hasAttribute('aria-hidden')).toBe(false);
      expect(el.getAttribute('role')).toBe('link');
    });
  });

  describe('interaction', () => {
    it('is one focusable link', async () => {
      await create(bracketGame(true));
      expect(el.getAttribute('role')).toBe('link');
      expect(el.getAttribute('tabindex')).toBe('0');
      expect(box().getAttribute('aria-hidden')).toBe('true');
    });

    it('fires matchup-open on click, bubbling but not leaving its shadow root', async () => {
      await create(bracketGame(true));
      const events = opened();
      el.click();
      expect(events).toHaveLength(1);
      expect(events[0].bubbles).toBe(true);
      expect(events[0].composed).toBe(false);
      expect(events[0].target).toBe(el);
    });

    it('opens on Enter and prevents the default', async () => {
      await create(bracketGame(true));
      const events = opened();
      const event = press('Enter');
      expect(events).toHaveLength(1);
      expect(event.defaultPrevented).toBe(true);
    });

    it('does not open on Space, as a link does not', async () => {
      await create(bracketGame(true));
      const events = opened();
      const event = press(' ');
      expect(events).toHaveLength(0);
      expect(event.defaultPrevented).toBe(false);
    });

    it('ignores Enter from a descendant', async () => {
      await create(bracketGame(true));
      const events = opened();
      const child = document.createElement('span');
      el.appendChild(child);
      child.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      expect(events).toHaveLength(0);
    });

    it('does not open when both teams are unknown', async () => {
      await create();
      const events = opened();
      el.click();
      press('Enter');
      expect(events).toHaveLength(0);
    });
  });

  describe('properties', () => {
    it('re-renders when the matchup is set again', async () => {
      await create(bracketGame());
      const played = playoffs.firstRoundFinal.matchups[0];
      el.matchup = played;
      expect(text('away', 'score')).toBe(String(played.context.away_score));
      expect(el.status).toBe('final');
    });

    it('returns copies, so changing them does not change the component', async () => {
      const game = bracketGame();
      await create(game);
      el.awayTeam!.name = 'Changed';
      el.matchup!.context.game_over = true;
      expect(text('away', 'name')).toBe(game.away.name);
      expect(el.status).toBe('pending');
    });

    it('keeps its own copies of the values it was given', async () => {
      const game = bracketGame();
      const away = structuredClone(game.away);
      await create({ ...game, away });
      away.name = 'Changed';
      el.preview = true; // forces a render
      expect(text('away', 'name')).toBe(game.away.name);
    });

    it('can be set before the element is connected', async () => {
      const game = bracketGame(true);
      el = document.createElement('wact-bracket-matchup') as WACTBracketMatchup;
      el.matchup = game.matchup;
      el.awayTeam = game.away;
      el.homeTeam = game.home;
      document.body.appendChild(el);
      await el.whenReady();
      expect(el.getAttribute('aria-label')).toContain('final');
    });
  });

  describe('truncation', () => {
    const setWidths = (side: 'away' | 'home', scroll: number, client: number): HTMLElement => {
      const name = row(side).querySelector('.name') as HTMLElement;
      Object.defineProperty(name, 'scrollWidth', { configurable: true, value: scroll });
      Object.defineProperty(name, 'clientWidth', { configurable: true, value: client });
      return name;
    };

    it('shows the full name as a tooltip only while it is cut short', async () => {
      const game = bracketGame();
      await create(game);
      const name = setWidths('away', 300, 100);
      el.preview = true; // forces a render
      expect(name.title).toBe(game.away.name);
      setWidths('away', 80, 100);
      el.preview = false;
      expect(name.hasAttribute('title')).toBe(false);
    });
  });

  describe('cleanup', () => {
    it('disconnects its resize observer on removal', async () => {
      const disconnect = vi.fn();
      const original = globalThis.ResizeObserver;
      globalThis.ResizeObserver = class {
        observe(): void {}
        unobserve(): void {}
        disconnect = disconnect;
      } as unknown as typeof ResizeObserver;
      try {
        await create(bracketGame());
        el.remove();
        expect(disconnect).toHaveBeenCalled();
      } finally {
        globalThis.ResizeObserver = original;
      }
    });
  });
});

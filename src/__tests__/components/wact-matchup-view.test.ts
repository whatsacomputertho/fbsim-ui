import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import type { LeagueSeasonMatchup } from '@whatsacomputertho/fbsim-core/web';
import '../../register.js';
import type {
  WACTMatchupView,
  MatchupPlayIntent,
} from '../../components/league/wact-matchup-view.js';
import type { WACTGameSim } from '../../components/wact-game-sim.js';
import type { WACTGameContext } from '../../components/wact-game-context.js';
import type { GameFile } from '../../services/game-file.js';
import { gameFileOf, seasonFixture } from '../fixtures/league.js';

// The matchup view as the page drives it, on a season played by fbsim-core.
const fixture = seasonFixture();
const pending = fixture.pending[0];
const played = fixture.finals[0];
let pendingReplay: GameFile;
let playedReplay: GameFile;

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** Waits until `check` passes (a game file loads its playback modules on first use). */
async function until(check: () => boolean, timeout = 2000): Promise<void> {
  const end = Date.now() + timeout;
  while (!check() && Date.now() < end) await flush();
}

describe('WACTMatchupView', () => {
  let el: WACTMatchupView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`matchup-view__${id}`) as unknown as T;
  const sim = (): WACTGameSim => part<WACTGameSim>('sim');
  const simPart = <T extends Element = HTMLElement>(id: string): T =>
    sim().root.getElementById(`game-sim__${id}`) as unknown as T;
  const header = (): HTMLElement => part('header');

  /** Sets what the page sets for a matchup, all at once, and waits for the render. */
  const show = async (
    matchup: LeagueSeasonMatchup,
    replay: GameFile | null = null,
  ): Promise<void> => {
    el.homeTeam = fixture.teams.get(matchup.home_team)!;
    el.awayTeam = fixture.teams.get(matchup.away_team)!;
    el.homeRecord = fixture.records.get(matchup.home_team)!;
    el.awayRecord = fixture.records.get(matchup.away_team)!;
    el.replay = replay;
    el.matchup = matchup;
    await flush();
  };

  beforeAll(async () => {
    [pendingReplay, playedReplay] = await Promise.all([
      gameFileOf(fixture, pending),
      gameFileOf(fixture, played),
    ]);
  });

  beforeEach(async () => {
    el = document.createElement('wact-matchup-view') as WACTMatchupView;
    el.setAttribute('year', String(fixture.year));
    el.setAttribute('week', '3');
    el.setAttribute('matchup-index', '0');
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    el.remove();
  });

  it('shows placeholders, busy, until the matchup and both teams are set', () => {
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('skeleton').hidden).toBe(false);
    expect(sim().hidden).toBe(true);
  });

  it('heads the page with the teams, home first, and the week', async () => {
    await show(pending);
    const home = fixture.teams.get(pending.home_team)!.name;
    const away = fixture.teams.get(pending.away_team)!.name;
    expect(header().getAttribute('heading')).toBe(`${home} vs ${away}`);
    expect(header().getAttribute('subheading')).toBe('Week 3 · 2025 Season · Pending');
    expect(part('body').getAttribute('aria-busy')).toBe('false');
    expect(part('skeleton').hidden).toBe(true);
  });

  it('links the breadcrumbs to the seasons, the season and the week', () => {
    expect(part('crumb-seasons').getAttribute('href')).toBe('/league/seasons');
    expect(part('crumb-season').getAttribute('href')).toBe('/league/seasons/2025');
    expect(part('crumb-week').getAttribute('href')).toBe('/league/seasons/2025/weeks/3');
    expect(part('crumb-week').textContent).toBe('Week 3');
  });

  it('shows a pending matchup locked, with records', async () => {
    await show(pending);
    expect(sim().mode).toBe('season');
    expect(sim().dataset.state).toBe('config');
    const form = sim().matchupConfigElement;
    expect(form.hasAttribute('locked')).toBe(true);
    expect(form.matchupConfig.home.name).toBe(fixture.teams.get(pending.home_team)!.name);
    expect(form.homeRecord).toEqual(fixture.records.get(pending.home_team));
    expect(part('final-only').hidden).toBe(true);
  });

  it("starts each team's skills collapsed and read-only", async () => {
    await show(pending);
    await flush();
    const home = sim().matchupConfigElement.root.getElementById(
      'matchup-config__home',
    ) as HTMLElement & {
      root: ShadowRoot;
    };
    const skills = home.root.getElementById('team-config__skills') as HTMLElement & {
      root: ShadowRoot;
    };
    expect(skills.hasAttribute('readonly')).toBe(true);
    const accordions = Array.from(skills.root.querySelectorAll('wact-accordion'));
    expect(accordions).toHaveLength(3);
    expect(accordions.map((a) => a.hasAttribute('open'))).toEqual([false, false, false]);
  });

  it('asks the page to play the matchup on Start Game', async () => {
    await show(pending);
    let intent: MatchupPlayIntent | null = null;
    let composed = false;
    document.body.addEventListener('wact-league-intent', (e) => {
      intent = (e as CustomEvent<MatchupPlayIntent>).detail;
      composed = e.composed;
    });
    let leaked = false;
    el.addEventListener('game-start', () => (leaked = true));
    (simPart('start-button') as HTMLElement).click();
    expect(intent).toEqual({
      type: 'matchup-play',
      year: 2025,
      week: 3,
      matchup: 0,
      colors: {
        home: fixture.teams.get(pending.home_team)!.color,
        away: fixture.teams.get(pending.away_team)!.color,
      },
    });
    expect(composed).toBe(true);
    expect(leaked).toBe(false);
  });

  it('plays the replay the page sets after Start Game from the start, In Progress', async () => {
    await show(pending);
    (simPart('start-button') as HTMLElement).click();
    // The page records the result, then sets the played matchup and its replay together.
    await show({ ...pending, context: pendingReplay.finalContext }, pendingReplay);
    await until(() => sim().dataset.state === 'pregame');
    expect(sim().dataset.state).toBe('pregame');
    expect(header().getAttribute('subheading')).toBe('Week 3 · 2025 Season · In Progress');
  });

  it('waits for the replay when the played matchup comes first', async () => {
    await show(pending);
    (simPart('start-button') as HTMLElement).click();
    el.matchup = { ...pending, context: pendingReplay.finalContext };
    await flush();
    expect(sim().dataset.state).toBe('config');
    el.replay = pendingReplay;
    await until(() => sim().dataset.state === 'pregame');
    expect(sim().dataset.state).toBe('pregame');
  });

  it('passes a failure to play on to Start Game', async () => {
    await show(pending);
    (simPart('start-button') as HTMLElement).click();
    el.startFailed('The league could not play this game.');
    expect(simPart('error').textContent).toBe('The league could not play this game.');
  });

  it('opens a played matchup with a replay finished, Final', async () => {
    await show(played, playedReplay);
    await until(() => sim().dataset.state === 'postgame');
    expect(sim().dataset.state).toBe('postgame');
    expect(header().getAttribute('subheading')).toBe('Week 3 · 2025 Season · Final');
    expect(part('final-only').hidden).toBe(true);
  });

  it('shows a played matchup with no replay as its final stats, with the note', async () => {
    await show(played);
    expect(sim().dataset.state).toBe('postgame');
    const context = simPart<WACTGameContext>('context');
    expect(context.view).toBe('final-stats');
    expect(context.finalStats?.away).toEqual(played.away_stats);
    expect(part('final-only').hidden).toBe(false);
    expect(part('final-only').getAttribute('tone')).toBe('info');
    expect(part('final-only').textContent).toContain('Play-by-play is not kept');
    expect(header().getAttribute('subheading')).toBe('Week 3 · 2025 Season · Final');
  });

  it('does not reload the sim when the same values are set again', async () => {
    await show(played);
    let moves = 0;
    sim().addEventListener('game-state-change', () => moves++);
    await show(played);
    expect(moves).toBe(0);
  });

  it('goes back to the matchup form when a pending matchup replaces a played one', async () => {
    await show(played);
    await show(pending);
    expect(sim().dataset.state).toBe('config');
    expect(part('final-only').hidden).toBe(true);
  });

  it('labels the postgame button Back to Week N and navigates to the week from it', async () => {
    await show(played);
    const exit = simPart('new-game-button');
    expect(exit.textContent).toBe('Back to Week 3');
    let route: string | null = null;
    document.body.addEventListener(
      'breadcrumb-navigate',
      (e) => (route = (e as CustomEvent<{ route: string }>).detail.route),
      { once: true },
    );
    exit.click();
    expect(route).toBe('/league/seasons/2025/weeks/3');
  });

  it('puts the sim headings under the page h1', () => {
    expect(sim().getAttribute('heading-level')).toBe('2');
  });

  it('updates the header when the week changes', () => {
    el.setAttribute('week', '4');
    expect(part('crumb-week').textContent).toBe('Week 4');
    expect(sim().getAttribute('exit-label')).toBe('Back to Week 4');
  });
});

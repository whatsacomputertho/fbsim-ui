import type {
  FootballTeam,
  LeagueSeasonMatchup,
  LeagueTeamRecord,
} from '@whatsacomputertho/fbsim-core/web';
import type { GameFile } from '../services/game-file.js';
import type { BreadcrumbNavigateDetail } from '../components/wact-page-header.js';
import type {
  GameStartDetail,
  GameStateChangeDetail,
  SimState,
  WACTGameSim,
} from '../components/wact-game-sim.js';
import type { TeamMark } from '../components/wact-team-mark.js';
import { LAYOUT_CSS, SPACING_CSS } from '../styles/index.js';
import { WACTElement } from '../components/wact-element.js';
import { gameStarted } from '../components/core-stand-ins.js';
import { emit } from '../components/shared.js';

/** A season team as the views take it: fbsim-core's team with the UI's logo and color. */
type SeasonTeam = FootballTeam & TeamMark;

/** `wact-league-intent` from the matchup view: play this matchup with these colors. */
export interface MatchupPlayIntent {
  type: 'matchup-play';
  year: number;
  /** The week's number, as in the route and the breadcrumb (1 for the first week). */
  week: number;
  /** The matchup's index in its week. */
  matchup: number;
  colors: GameStartDetail['colors'];
}

const FINAL_ONLY_MESSAGE =
  'Play-by-play is not kept for completed league games, so the final stats are shown instead of the game log.';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${LAYOUT_CSS}
    ${SPACING_CSS}

    :host {
      display: block;
    }

    [hidden] {
      display: none !important;
    }

    #matchup-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
      margin-top: var(--wact-sys-spacing-lg);
    }
  </style>
  <wact-page-header id="matchup-view__header" heading="Matchup">
    <wact-breadcrumb id="matchup-view__crumb-seasons" href="/league/seasons">Seasons</wact-breadcrumb>
    <wact-breadcrumb id="matchup-view__crumb-season"></wact-breadcrumb>
    <wact-breadcrumb id="matchup-view__crumb-week"></wact-breadcrumb>
    <wact-breadcrumb>Matchup</wact-breadcrumb>
  </wact-page-header>
  <div id="matchup-view__body" aria-busy="true">
    <wact-skeleton id="matchup-view__skeleton" shape="card"></wact-skeleton>
    <wact-game-sim id="matchup-view__sim" mode="season" heading-level="2" hidden></wact-game-sim>
    <wact-feedback-ribbon id="matchup-view__final-only" tone="info" hidden>${FINAL_ONLY_MESSAGE}</wact-feedback-ribbon>
  </div>
`;

/**
 * One season matchup (layer 4): the page header, then `wact-game-sim` in season mode.
 *
 * - Not yet played: the matchup form, locked (only colors can change), with each team's record.
 *   Start Game fires `wact-league-intent { type: 'matchup-play', … }`; the page plays the game
 *   and sets `replay`, which the sim plays back from the start.
 * - Played, with a `replay`: the sim opens it finished, its log complete.
 * - Played, with no replay (play-by-play is not kept in league files): the final score and stats
 *   (`loadFinal()`) and a note saying why there is no game log.
 *
 * The status in the subtitle (Pending, In Progress, Final) follows the sim while a game is on
 * screen, and the matchup's context otherwise.
 *
 * Attributes:
 * - `year`: the season.
 * - `week`: the week's number, as in its route (1 for the first week).
 * - `matchup-index`: the matchup's index in its week.
 *
 * Properties (fbsim-core values, as the page has them):
 * - `matchup`: the `LeagueSeasonMatchup`.
 * - `homeTeam`, `awayTeam`: each side's `FootballTeam`, with its logo and color.
 * - `homeRecord`, `awayRecord`: each side's `LeagueTeamRecord`, shown before the game.
 * - `replay`: the matchup's `GameFile` when its play-by-play is at hand, else `null`.
 * Until `matchup` and both teams are set, placeholders show and the body is `aria-busy`.
 *
 * Method `startFailed(message)`: the page could not play the game; shown under Start Game.
 *
 * Events (bubble, composed): `wact-league-intent` (`MatchupPlayIntent`) on Start Game;
 * `breadcrumb-navigate { route }` from the breadcrumbs, and to the week when the postgame
 * "Back to Week N" is pressed.
 */
export class WACTMatchupView extends WACTElement {
  static readonly tagName = 'wact-matchup-view' as const;
  static readonly observedAttributes = ['year', 'week', 'matchup-index'] as const;

  private _matchup: LeagueSeasonMatchup | null = null;
  private _homeTeam: SeasonTeam | null = null;
  private _awayTeam: SeasonTeam | null = null;
  private _homeRecord: LeagueTeamRecord | null = null;
  private _awayRecord: LeagueTeamRecord | null = null;
  private _replay: GameFile | null = null;

  /** What the sim shows now, so a property set again does not reload it. */
  private loaded: 'config' | 'final' | GameFile | null = null;
  /** Start Game was pressed and the replay has not come yet. */
  private starting = false;
  private simState: SimState | null = null;
  private renderQueued = false;

  constructor() {
    super(template);
  }

  get year(): number {
    return Number(this.getAttribute('year')) || 0;
  }

  set year(value: number) {
    this.setAttribute('year', String(value));
  }

  get week(): number {
    return Number(this.getAttribute('week')) || 0;
  }

  set week(value: number) {
    this.setAttribute('week', String(value));
  }

  get matchupIndex(): number {
    return Number(this.getAttribute('matchup-index')) || 0;
  }

  set matchupIndex(value: number) {
    this.setAttribute('matchup-index', String(value));
  }

  get matchup(): LeagueSeasonMatchup | null {
    return this._matchup;
  }

  set matchup(value: LeagueSeasonMatchup | null) {
    this._matchup = value;
    this.queueRender();
  }

  get homeTeam(): SeasonTeam | null {
    return this._homeTeam;
  }

  set homeTeam(value: SeasonTeam | null) {
    this._homeTeam = value;
    this.queueRender();
  }

  get awayTeam(): SeasonTeam | null {
    return this._awayTeam;
  }

  set awayTeam(value: SeasonTeam | null) {
    this._awayTeam = value;
    this.queueRender();
  }

  get homeRecord(): LeagueTeamRecord | null {
    return this._homeRecord;
  }

  set homeRecord(value: LeagueTeamRecord | null) {
    this._homeRecord = value;
    this.queueRender();
  }

  get awayRecord(): LeagueTeamRecord | null {
    return this._awayRecord;
  }

  set awayRecord(value: LeagueTeamRecord | null) {
    this._awayRecord = value;
    this.queueRender();
  }

  get replay(): GameFile | null {
    return this._replay;
  }

  set replay(value: GameFile | null) {
    this._replay = value;
    this.queueRender();
  }

  /** The game could not be played: shows `message` under Start Game, which stays available. */
  startFailed(message: string): void {
    this.starting = false;
    this.sim.startFailed(message);
  }

  private get sim(): WACTGameSim {
    return this.el<WACTGameSim>('matchup-view__sim');
  }

  private get weekRoute(): string {
    return `/league/seasons/${this.year}/weeks/${this.week}`;
  }

  /** Property sets made together (as the page does after each load) render once. */
  private queueRender(): void {
    if (this.renderQueued) return;
    this.renderQueued = true;
    // A microtask also lets the nested sim and its forms upgrade first: on connection the
    // view's callback runs before theirs.
    queueMicrotask(() => {
      this.renderQueued = false;
      if (!this._initialized) return;
      this.render();
      this.resolveReady();
    });
  }

  private render(): void {
    const ready = Boolean(this._matchup && this._homeTeam && this._awayTeam);
    const body = this.el('matchup-view__body');
    body.setAttribute('aria-busy', String(!ready));
    this.el('matchup-view__skeleton').hidden = ready;
    this.sim.hidden = !ready;
    if (ready) this.loadSim();
    this.renderHeader();
  }

  private renderHeader(): void {
    const { year, week } = this;
    const season = this.el('matchup-view__crumb-season');
    season.textContent = String(year);
    season.setAttribute('href', `/league/seasons/${year}`);
    const weekCrumb = this.el('matchup-view__crumb-week');
    weekCrumb.textContent = `Week ${week}`;
    weekCrumb.setAttribute('href', this.weekRoute);
    this.sim.setAttribute('exit-label', `Back to Week ${week}`);

    const header = this.el('matchup-view__header');
    const home = this._homeTeam?.name;
    const away = this._awayTeam?.name;
    header.setAttribute('heading', home && away ? `${home} vs ${away}` : 'Matchup');
    const status = this.statusText();
    header.setAttribute(
      'subheading',
      [`Week ${week}`, `${year} Season`, status].filter(Boolean).join(' · '),
    );
  }

  private statusText(): string | null {
    switch (this.simState) {
      case 'pregame':
      case 'playing':
      case 'paused':
        return 'In Progress';
      case 'postgame':
        return 'Final';
    }
    const context = this._matchup?.context;
    if (!context) return null;
    if (context.game_over) return 'Final';
    return gameStarted(context) ? 'In Progress' : 'Pending';
  }

  /** Puts the sim in the state the properties call for, unless it is there already. */
  private loadSim(): void {
    const matchup = this._matchup!;
    const replay = this._replay;
    const ribbon = this.el('matchup-view__final-only');
    this.setRecords();

    if (replay) {
      if (this.loaded === replay) return;
      const at = this.starting ? 'start' : 'end';
      this.starting = false;
      this.loaded = replay;
      ribbon.hidden = true;
      this.sim.loadGameFile(replay, { at }).catch(() => {
        this.loaded = null;
        this.sim.startFailed('The game could not be opened.');
      });
      return;
    }

    // Waiting for the game Start Game asked for: the matchup may already read as played.
    if (this.starting) return;

    if (matchup.context.game_over) {
      if (this.loaded === 'final') return;
      this.loaded = 'final';
      this.setTeams();
      this.sim.loadFinal({
        matchupConfig: this.sim.matchupConfigElement.matchupConfig,
        context: matchup.context,
        homeStats: matchup.home_stats,
        awayStats: matchup.away_stats,
      });
      ribbon.hidden = false;
      return;
    }

    if (this.loaded === 'config') return;
    if (this.loaded !== null) this.sim.reset();
    this.loaded = 'config';
    ribbon.hidden = true;
    this.setTeams();
  }

  private setTeams(): void {
    const form = this.sim.matchupConfigElement;
    form.setAttribute('locked', '');
    form.homeTeam = this._homeTeam!;
    form.awayTeam = this._awayTeam!;
  }

  private setRecords(): void {
    const form = this.sim.matchupConfigElement;
    form.homeRecord = this._homeRecord;
    form.awayRecord = this._awayRecord;
  }

  private onGameStart = (event: Event): void => {
    event.stopPropagation();
    const { colors } = (event as CustomEvent<GameStartDetail>).detail;
    this.starting = true;
    emit<MatchupPlayIntent>(
      this,
      'wact-league-intent',
      {
        type: 'matchup-play',
        year: this.year,
        week: this.week,
        matchup: this.matchupIndex,
        colors,
      },
      { composed: true },
    );
  };

  private onGameExit = (event: Event): void => {
    event.stopPropagation();
    emit<BreadcrumbNavigateDetail>(
      this,
      'breadcrumb-navigate',
      { route: this.weekRoute },
      { composed: true },
    );
  };

  private onStateChange = (event: Event): void => {
    event.stopPropagation();
    this.simState = (event as CustomEvent<GameStateChangeDetail>).detail.state;
    this.renderHeader();
  };

  attributeChangedCallback(): void {
    if (this._initialized) this.renderHeader();
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    const sim = this.sim;
    sim.addEventListener('game-start', this.onGameStart);
    sim.addEventListener('game-exit', this.onGameExit);
    sim.addEventListener('game-state-change', this.onStateChange);
    this.renderHeader();
    this.queueRender();
  }
}

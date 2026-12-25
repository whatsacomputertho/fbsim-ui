import type { GameContext } from '@whatsacomputertho/fbsim-core/web';
import type {
  PlayByPlaySimService,
  GameState,
  MatchupConfig,
  OffensiveStats,
  Drive,
} from '../services/types.js';
import type { GameFile } from '../services/game-file.js';
import type { WACTMatchupConfig } from './wact-matchup-config.js';
import type { WACTFieldDisplay } from './wact-field-display.js';
import type { WACTPlaybackControls } from './wact-playback-controls.js';
import type { WACTGameContext } from './wact-game-context.js';
import type { WACTButton } from './wact-button.js';
import {
  COLOR_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';
import { WACTElement } from './wact-element.js';
import { buildGameSummaryRows, fillGameSummaryBody } from './game-summary.js';
import { winningSideOf } from './core-stand-ins.js';
import { emit, nullableText, reflect, headingLevel } from './shared.js';

/** The game sim's views, in order; also its `data-state` attribute. */
export type SimState = 'select' | 'config' | 'pregame' | 'playing' | 'paused' | 'postgame';

/** `game-state-change`: the view the game sim moved to. */
export interface GameStateChangeDetail {
  state: SimState;
}

/** Where the game sim is used: on its own, or for a league game. */
export type GameSimMode = 'standalone' | 'season';

/** `game-start` (season mode): the colors chosen for this game. */
export interface GameStartDetail {
  colors: { home: string; away: string };
}

/** A completed game with no play-by-play, for `loadFinal()`. */
export interface FinalGame {
  matchupConfig: MatchupConfig;
  /** The final `GameContext`: score, quarter, clock. */
  context: GameContext;
  /** Each team's stats; when either is missing the table stays empty. */
  homeStats?: OffensiveStats;
  awayStats?: OffensiveStats;
}

/** `loadGameFile()` options: `at: 'end'` opens the game finished, its log complete. */
export interface LoadGameFileOptions {
  at?: 'start' | 'end';
}

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${LAYOUT_CSS}
    ${MOTION_CSS}
    ${SHAPE_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    :host {
      display: block;
      font-family: var(--wact-sys-typeface-font-family);
      --wact-comp-game-sim-card-container-color:        var(--wact-sys-color-surface);
      --wact-comp-game-sim-card-outline-color:          var(--wact-sys-color-outline-card);
      --wact-comp-game-sim-card-hover-color:            var(--wact-sys-color-surface-container-hover);
      --wact-comp-game-sim-card-active-color:           var(--wact-sys-color-interactive-active);
      --wact-comp-game-sim-card-title-color:            var(--wact-sys-color-on-surface);
      --wact-comp-game-sim-card-subtitle-color:         var(--wact-sys-color-on-surface-variant);
      --wact-comp-game-sim-card-placeholder-color:      var(--wact-sys-color-on-surface-muted);
      --wact-comp-game-sim-card-disabled-color:         var(--wact-sys-color-surface);
      --wact-comp-game-sim-card-shape:                  var(--wact-sys-shape-corner-large);
      --wact-comp-game-sim-postgame-container-color:    var(--wact-sys-color-surface);
      --wact-comp-game-sim-postgame-on-container-color: var(--wact-sys-color-on-surface);
      --wact-comp-game-sim-postgame-score-color:        var(--wact-sys-color-on-surface-variant);
      --wact-comp-game-sim-stats-container-color:       var(--wact-sys-color-surface);
      --wact-comp-game-sim-stats-on-container-color:    var(--wact-sys-color-on-surface);
      --wact-comp-game-sim-error-label-color:           var(--wact-sys-color-error);
      --wact-comp-game-sim-error-container-color:       var(--wact-sys-color-error-container);
      --wact-comp-game-sim-container-shape:             var(--wact-sys-shape-corner-medium);
      --wact-comp-game-sim-icon-size-lg:                var(--wact-ref-layout-px-48);
      --wact-comp-game-sim-icon-size-sm:                var(--wact-ref-layout-px-16);
      --wact-comp-game-sim-btn-padding-lg:              var(--wact-sys-spacing-md);
      --wact-comp-game-sim-btn-padding-sm:              var(--wact-sys-spacing-sm);
    }

    [hidden] {
      display: none !important;
    }

    #game-sim__wrapper {
      margin-bottom: 3%;
    }

    /* Select view */
    #game-sim__select-view {
      display: none;
      flex-direction: row;
      gap: var(--wact-sys-spacing-xl);
      padding: var(--wact-sys-spacing-2xl);
    }

    .game-sim__mode-card {
      flex: 1;
      flex-wrap: wrap;
      border-radius: var(--wact-comp-game-sim-card-shape);
      padding: var(--wact-sys-spacing-xl) var(--wact-sys-spacing-2xl);
      cursor: default;
      transition: background-color var(--wact-sys-motion-duration-short1) var(--wact-sys-motion-easing-standard);
    }

    #game-sim__start-card {
      background-color: var(--wact-comp-game-sim-card-container-color);
      cursor: pointer;
    }

    #game-sim__start-card:hover {
      background-color: var(--wact-comp-game-sim-card-hover-color);
    }

    #game-sim__start-card:active {
      background-color: var(--wact-comp-game-sim-card-active-color);
    }

    #game-sim__replay-card {
      background-color: var(--wact-comp-game-sim-card-disabled-color);
    }

    #game-sim__replay-card.game-sim__mode-card--active {
      background-color: var(--wact-comp-game-sim-card-container-color);
      cursor: pointer;
    }

    #game-sim__replay-card.game-sim__mode-card--active:hover {
      background-color: var(--wact-comp-game-sim-card-hover-color);
    }

    #game-sim__replay-card.game-sim__mode-card--active:active {
      background-color: var(--wact-comp-game-sim-card-active-color);
    }

    #game-sim__replay-card:not(.game-sim__mode-card--active) .game-sim__mode-card-title,
    #game-sim__replay-card:not(.game-sim__mode-card--active) .game-sim__mode-card-subtitle {
      color: var(--wact-sys-color-on-surface-muted);
    }

    #game-sim__replay-card:not(.game-sim__mode-card--active) .game-sim__mode-icon {
      opacity: var(--wact-sys-state-layer-opacity-inactive);
    }

    .game-sim__mode-card-title {
      font-size: var(--wact-sys-typeface-title-medium-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      margin-bottom: var(--wact-sys-spacing-xs);
      color: var(--wact-comp-game-sim-card-title-color);
    }

    .game-sim__mode-card-subtitle {
      font-size: var(--wact-sys-typeface-body-medium-size);
      color: var(--wact-comp-game-sim-card-subtitle-color);
    }

    .game-sim__mode-card-row {
      display: flex;
      align-items: center;
      gap: var(--wact-sys-spacing-lg);
      margin-top: var(--wact-sys-spacing-md);
    }

    .game-sim__replay-status {
      flex: 1;
      min-width: 0;
      font-size: var(--wact-sys-typeface-body-medium-size);
      color: var(--wact-comp-game-sim-card-placeholder-color);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    #game-sim__replay-upload-btn {
      flex-shrink: 0;
      --btn-padding: var(--wact-comp-game-sim-btn-padding-lg);
      line-height: 0;
    }

    .game-sim__mode-icon {
      flex-shrink: 0;
      width: var(--wact-comp-game-sim-icon-size-lg);
      height: var(--wact-comp-game-sim-icon-size-lg);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--wact-comp-game-sim-card-title-color);
      --wact-comp-icon-size: var(--wact-ref-layout-px-32);
    }

    .game-sim__mode-card-icons {
      display: flex;
      align-items: center;
      gap: var(--wact-sys-spacing-sm);
      flex-shrink: 0;
      margin-left: auto;
    }

    .game-sim__card-spinner {
      --wact-comp-icon-size: var(--wact-comp-game-sim-icon-size-sm);
    }

    #game-sim__file-error {
      color: var(--wact-comp-game-sim-error-label-color);
      font-size: var(--wact-sys-typeface-body-small-size);
      margin-top: var(--wact-sys-spacing-sm);
      padding: var(--wact-sys-spacing-xs) var(--wact-sys-spacing-md);
      background-color: var(--wact-comp-game-sim-error-container-color);
      border-radius: var(--wact-comp-game-sim-container-shape);
    }

    /* Config view */
    #game-sim__config-view {
      display: none;
    }

    #game-sim__start-button-wrapper {
      display: flex;
      align-items: center;
      justify-content: center;
      margin-top: var(--wact-sys-spacing-lg);
    }

    #game-sim__start-button {
      width: 50%;
      font-size: var(--wact-sys-typeface-title-large-size);
      --btn-padding: var(--wact-sys-spacing-sm);
    }

    /* Game view */
    #game-sim__game-view {
      display: none;
      flex-direction: column;
      gap: var(--wact-sys-spacing-sm);
    }

    #game-sim__game-layout {
      display: flex;
      gap: var(--wact-sys-spacing-md);
    }

    #game-sim__game-left {
      flex: 2;
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-sm);
    }

    #game-sim__game-right {
      flex: 1;
      display: none;
    }

    /* Postgame overlay */
    #game-sim__postgame-overlay {
      display: none;
      background-color: var(--wact-comp-game-sim-postgame-container-color);
      border-radius: var(--wact-comp-game-sim-container-shape);
      padding: var(--wact-sys-spacing-2xl);
      text-align: center;
      color: var(--wact-comp-game-sim-postgame-on-container-color);
    }

    #game-sim__winner-banner {
      font-size: var(--wact-sys-typeface-display-small-size);
      font-weight: bold;
      margin-bottom: var(--wact-sys-spacing-sm);
    }

    #game-sim__final-score {
      font-size: var(--wact-sys-typeface-title-small-size);
      color: var(--wact-comp-game-sim-postgame-score-color);
      margin-bottom: var(--wact-sys-spacing-xl);
    }

    :host([data-final-only]) #game-sim__postgame-actions {
      display: none;
    }

    #game-sim__postgame-actions {
      display: flex;
      gap: var(--wact-sys-spacing-sm);
      justify-content: center;
      margin-bottom: var(--wact-sys-spacing-md);
    }

    .game-sim__postgame-icon-btn {
      font-size: var(--wact-sys-typeface-body-medium-size);
      --btn-padding: var(--wact-sys-spacing-md);
    }

    .game-sim__postgame-icon-btn span {
      display: inline-flex;
      align-items: center;
      gap: var(--wact-sys-spacing-xs);
      line-height: 1;
    }

    #game-sim__new-game-button {
      display: block;
      width: var(--wact-sys-layout-fit-container);
      font-size: var(--wact-sys-typeface-body-medium-size);
      --btn-padding: var(--wact-comp-game-sim-btn-padding-lg);
    }

    /* Stats view */
    #game-sim__stats-view {
      display: none;
      background-color: var(--wact-comp-game-sim-stats-container-color);
      border-radius: var(--wact-comp-game-sim-container-shape);
      padding: var(--wact-sys-spacing-lg);
      color: var(--wact-comp-game-sim-stats-on-container-color);
    }

    #game-sim__stats-section {
      margin-bottom: var(--wact-sys-spacing-md);
    }

    #game-sim__stats-back-button {
      display: block;
      margin: var(--wact-sys-spacing-md) auto 0 auto;
      font-size: var(--wact-sys-typeface-body-medium-size);
      --btn-padding: var(--wact-comp-game-sim-btn-padding-sm);
    }

    #game-sim__error {
      color: var(--wact-comp-game-sim-error-label-color);
      font-size: var(--wact-sys-typeface-body-small-size);
      margin-top: var(--wact-sys-spacing-sm);
      padding: var(--wact-sys-spacing-sm) var(--wact-sys-spacing-md);
      background-color: var(--wact-comp-game-sim-error-container-color);
      border-radius: var(--wact-comp-game-sim-container-shape);
      text-align: center;
    }

    /* The view shown follows the state (data-state on the host); the stats view covers the game. */
    :host([data-state='select']) #game-sim__select-view {
      display: flex;
    }

    :host([data-state='config']) #game-sim__config-view {
      display: block;
    }

    :host(:is([data-state='pregame'], [data-state='playing'], [data-state='paused'], [data-state='postgame']))
      #game-sim__game-view {
      display: flex;
    }

    :host([data-state='postgame']) :is(#game-sim__game-right, #game-sim__postgame-overlay) {
      display: block;
    }

    :host([data-stats]) #game-sim__game-view {
      display: none;
    }

    :host([data-stats]) #game-sim__stats-view {
      display: block;
    }

    @media only screen and (max-width: 600px) {
      #game-sim__select-view {
        flex-direction: column;
      }

      #game-sim__game-layout {
        flex-direction: column;
      }
    }
  </style>
  <div id="game-sim__wrapper">
    <!-- Select view -->
    <div id="game-sim__select-view">
      <!-- Start card -->
      <div id="game-sim__start-card" class="game-sim__mode-card" role="button" tabindex="0">
        <div class="game-sim__mode-card-title">New Game</div>
        <div class="game-sim__mode-card-subtitle">Simulate a new game</div>
        <div class="game-sim__mode-card-row">
          <div class="game-sim__mode-card-icons">
            <div class="game-sim__mode-icon" aria-hidden="true">
              <wact-icon icon="arrow-right"></wact-icon>
            </div>
          </div>
        </div>
      </div>

      <!-- Replay card -->
      <div id="game-sim__replay-card" class="game-sim__mode-card">
        <div class="game-sim__mode-card-title">Replay</div>
        <div class="game-sim__mode-card-subtitle">Play-back a game that has already been simulated</div>
        <div class="game-sim__mode-card-row">
          <wact-button id="game-sim__replay-upload-btn" aria-label="Upload game file" tooltip="upload game">
            <wact-icon icon="upload"></wact-icon>
          </wact-button>
          <span id="game-sim__replay-status" class="game-sim__replay-status">No game selected</span>
          <div class="game-sim__mode-card-icons">
            <div id="game-sim__replay-arrow" class="game-sim__mode-icon" aria-hidden="true">
              <wact-icon icon="arrow-right"></wact-icon>
            </div>
            <div id="game-sim__replay-spinner" class="game-sim__mode-icon" aria-hidden="true" hidden>
              <wact-icon icon="spinner" class="game-sim__card-spinner"></wact-icon>
            </div>
          </div>
        </div>
        <input type="file" id="game-sim__file-input" accept=".json,application/json" style="display:none">
        <div id="game-sim__file-error" hidden></div>
      </div>
    </div>

    <!-- Config view -->
    <div id="game-sim__config-view">
      <wact-matchup-config id="game-sim__matchup-config"></wact-matchup-config>
      <div id="game-sim__start-button-wrapper">
        <wact-button id="game-sim__start-button" variant="primary">Start Game</wact-button>
      </div>
      <div id="game-sim__error" hidden></div>
    </div>

    <!-- Game view -->
    <div id="game-sim__game-view">
      <wact-field-display id="game-sim__field"></wact-field-display>
      <wact-playback-controls id="game-sim__controls" disabled></wact-playback-controls>
      <div id="game-sim__game-layout">
        <div id="game-sim__game-left">
          <wact-game-context id="game-sim__context"></wact-game-context>
        </div>
        <div id="game-sim__game-right">
          <!-- Postgame overlay -->
          <div id="game-sim__postgame-overlay">
            <div id="game-sim__winner-banner"></div>
            <div id="game-sim__final-score"></div>
            <div id="game-sim__postgame-actions">
              <wact-button id="game-sim__export-button" class="game-sim__postgame-icon-btn">
                <span>
                  <wact-icon icon="upload"></wact-icon>
                  Export
                </span>
              </wact-button>
              <wact-button id="game-sim__summary-button" class="game-sim__postgame-icon-btn">
                <span>
                  <wact-icon icon="chart"></wact-icon>
                  Game Summary
                </span>
              </wact-button>
            </div>
            <wact-button id="game-sim__new-game-button" variant="primary">New Game</wact-button>
          </div>
        </div>
      </div>
    </div>

    <!-- Stats view -->
    <div id="game-sim__stats-view">
      <wact-section id="game-sim__stats-section" label="Game Summary">
        <wact-table id="game-sim__stats-table" caption="Game summary">
          <wact-thead>
            <wact-tr>
              <wact-th>Stat</wact-th>
              <wact-th id="game-sim__stats-home-header" numeric>Home</wact-th>
              <wact-th id="game-sim__stats-away-header" numeric>Away</wact-th>
            </wact-tr>
          </wact-thead>
          <wact-tbody id="game-sim__stats-body"></wact-tbody>
        </wact-table>
      </wact-section>
      <wact-button id="game-sim__stats-back-button">Back</wact-button>
    </div>
  </div>
`;

/**
 * A football game: pick or configure a matchup, watch it play out on the field with its
 * scoreboard and log, then the result, a Game Summary and an export.
 *
 * Attributes:
 * - `mode`: `standalone` (default) starts at New Game / Replay and simulates with the injected
 *   service. `season` is for a league game: it starts at the matchup (set `homeTeam` etc. on its
 *   `matchupConfig`, locked), Start Game fires `game-start { colors }` and waits for
 *   `loadGameFile()` (or `startFailed()`), and the postgame button fires `game-exit`.
 * - `exit-label`: the postgame button's label in season mode ("Back to Week 8").
 * - `heading-level`: the level of its headings (default 2): each team in the matchup form,
 *   Game Summary and Final Stats; the team skills sit one below.
 *
 * Methods: `loadMatchup()`, `loadGameFile(file, { at })`, `loadFinal()` (a completed game with
 * no play-by-play: its final stats in place of the log), `startFailed(message)`, `reset()`,
 * `exportGame()`.
 * Events (bubble, not composed): `game-start { colors }` and `game-exit`, in season mode;
 * `game-state-change { state }` whenever it moves to another view (`data-state`).
 */
export class WACTGameSim extends WACTElement {
  static readonly tagName = 'wact-game-sim' as const;
  static readonly observedAttributes = ['mode', 'exit-label', 'heading-level'] as const;

  declare exitLabel: string | null;

  static {
    reflect(this, { exitLabel: nullableText('exit-label') });
  }

  /** Season mode: Start Game was pressed and the game file has not come yet. */
  private awaitingStart = false;
  private simService: PlayByPlaySimService | null = null;
  private state: SimState = 'select';
  private playbackTimer: ReturnType<typeof setTimeout> | null = null;
  private playbackSpeed = 2;
  private matchupConfig: MatchupConfig | null = null;
  private lastDriveCount = 0;
  private lastHomePositiveDirection: boolean | null = null;
  private source: 'simulate' | 'playback' = 'simulate';
  private finalGameState: GameState | null = null;
  private selectedGameFile: File | null = null;

  constructor() {
    super(template);
  }

  setSimService(service: PlayByPlaySimService): void {
    this.simService = service;
  }

  get mode(): GameSimMode {
    return this.getAttribute('mode') === 'season' ? 'season' : 'standalone';
  }

  set mode(value: GameSimMode) {
    this.setAttribute('mode', value);
  }

  /** The matchup form, for setting the teams in season mode. */
  get matchupConfigElement(): WACTMatchupConfig {
    return this.el<WACTMatchupConfig>('game-sim__matchup-config');
  }

  // --- Public API ---

  async loadMatchup(config: MatchupConfig): Promise<void> {
    this.clearTimer();
    if (this.simService?.hasActiveGame()) {
      this.simService.destroyGame();
    }

    if (!this.simService || this.source === 'playback') {
      const { WasmSimService } = await import('../services/wasm-sim-service.js');
      this.simService = new WasmSimService();
    }

    if (!this.simService.isReady()) {
      await this.simService.initialize();
    }

    const gameState = this.simService.createGame(config);

    this.matchupConfig = config;
    this.source = 'simulate';
    this.lastDriveCount = 0;
    this.lastHomePositiveDirection = null;
    this.finalGameState = null;

    this.showGame(gameState);
  }

  async loadGameFile(source: File | GameFile, options: LoadGameFileOptions = {}): Promise<void> {
    let data: unknown = source;
    if (source instanceof File) {
      const text = await source.text();
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error('Invalid game file: not valid JSON.');
      }
    }

    // Check the file and load the replay before touching the current game, so a bad file
    // leaves the game that is on screen as it was.
    const [{ parseGameFile }, { PlaybackSimService }] = await Promise.all([
      import('../services/game-file.js'),
      import('../services/playback-sim-service.js'),
    ]);
    const gameFile = parseGameFile(data);
    const svc = new PlaybackSimService();
    const gameState = svc.loadGame(gameFile);

    this.clearTimer();
    if (this.simService?.hasActiveGame()) {
      this.simService.destroyGame();
    }

    this.simService = svc;
    this.source = 'playback';
    this.matchupConfig = gameFile.matchupConfig;
    this.lastDriveCount = 0;
    this.lastHomePositiveDirection = null;
    this.finalGameState = null;

    this.finishStart();
    this.showGame(gameState);
    if (options.at === 'end') this.skipToEnd();
  }

  /**
   * Opens a completed game that has no play-by-play: the field with a "FINAL" caption, the
   * final score, the final stats in place of the game log, and the result. Playback, Game
   * Summary and Export are off, since there are no plays.
   */
  loadFinal(game: FinalGame): void {
    this.clearTimer();
    if (this.simService?.hasActiveGame()) this.simService.destroyGame();
    this.simService = null;
    this.source = 'playback';
    this.matchupConfig = game.matchupConfig;
    this.lastDriveCount = 0;
    this.lastHomePositiveDirection = null;
    this.finishStart();

    const gameState: GameState = {
      context: game.context,
      latestPlay: undefined,
      driveCount: 0,
      playCount: 0,
      complete: true,
    };
    this.setupScoreboard(gameState);
    this.setupField(game.context.home_positive_direction);
    this.el<WACTFieldDisplay>('game-sim__field').setAttribute('caption', 'FINAL');

    const context = this.el<WACTGameContext>('game-sim__context');
    context.scoreboard.setAttribute('status', 'Final');
    context.gameLog.clear();
    context.homeName = game.matchupConfig.home.name;
    context.awayName = game.matchupConfig.away.name;
    context.finalStats =
      game.homeStats && game.awayStats ? { home: game.homeStats, away: game.awayStats } : null;
    context.view = 'final-stats';

    this.toggleAttribute('data-final-only', true);
    this.showPostgame(gameState);
  }

  /**
   * Drops the game, if any, and goes back to the first view: New Game / Replay, or in season
   * mode the matchup form (with any Start Game wait ended).
   */
  reset(): void {
    this.finishStart();
    this.newGame();
  }

  /**
   * Season mode: the game could not be started (the league could not play it). Shows the
   * message under Start Game, which can be pressed again.
   */
  startFailed(message: string): void {
    if (!this.awaitingStart) return;
    this.awaitingStart = false;
    const errorEl = this.el('game-sim__error');
    errorEl.textContent = message;
    errorEl.hidden = false;
    this.el<WACTButton>('game-sim__start-button').stopLoading();
  }

  async exportGame(filename?: string): Promise<void> {
    if (!this.simService || !this.matchupConfig || !this.finalGameState) return;

    const drives: Drive[] = [];
    for (let i = 0; i < this.finalGameState.driveCount; i++) {
      drives.push(this.simService.getDrive(i));
    }

    const gameFile: GameFile = {
      version: 1,
      matchupConfig: this.matchupConfig,
      drives,
      finalContext: this.finalGameState.context,
      homeStats: this.simService.getHomeStats(),
      awayStats: this.simService.getAwayStats(),
    };

    const { downloadGameFile } = await import('../services/game-file.js');
    downloadGameFile(gameFile, filename);
  }

  // --- Internal UI methods ---

  /** Shows a freshly loaded game at its start, undoing what a final-only game changed. */
  private showGame(gameState: GameState): void {
    this.setupScoreboard(gameState);
    this.setupField(gameState.context.home_positive_direction);
    this.el<WACTFieldDisplay>('game-sim__field').removeAttribute('caption');
    this.removeAttribute('data-final-only');

    const context = this.el<WACTGameContext>('game-sim__context');
    context.view = 'log';
    context.finalStats = null;
    context.scoreboard.setAttribute('status', 'Pregame');
    context.gameLog.clear();
    context.gameLog.setTeamLogos(this.matchupConfig!.home.logo, this.matchupConfig!.away.logo);

    this.transitionTo('pregame');
  }

  /** Season mode: the game Start Game asked for has come, so Start Game is done. */
  private finishStart(): void {
    if (!this.awaitingStart) return;
    this.awaitingStart = false;
    const errorEl = this.el('game-sim__error');
    errorEl.textContent = '';
    errorEl.hidden = true;
    this.el<WACTButton>('game-sim__start-button').reset();
  }

  /** The state a fresh game sim opens in: season mode skips New Game / Replay. */
  private get startState(): SimState {
    return this.mode === 'season' ? 'config' : 'select';
  }

  /** The level of the sim's headings: the teams, Game Summary and Final Stats. */
  private renderHeadingLevel(): void {
    const level = String(headingLevel(this, { min: 2, max: 5, fallback: 2 }));
    for (const id of ['game-sim__matchup-config', 'game-sim__context', 'game-sim__stats-section']) {
      this.el(id).setAttribute('heading-level', level);
    }
  }

  private renderExitButton(): void {
    const button = this.el('game-sim__new-game-button');
    button.textContent = this.mode === 'season' ? this.exitLabel || 'Back' : 'New Game';
  }

  private resetSelectView(): void {
    this.selectedGameFile = null;
    const replayCard = this.el('game-sim__replay-card');
    replayCard.classList.remove('game-sim__mode-card--active');
    replayCard.removeAttribute('role');
    replayCard.removeAttribute('tabindex');
    this.el('game-sim__replay-status').textContent = 'No game selected';
    const fileError = this.el('game-sim__file-error');
    fileError.hidden = true;
    fileError.textContent = '';
    this.el('game-sim__replay-arrow').hidden = false;
    this.el('game-sim__replay-spinner').hidden = true;
  }

  private transitionTo(newState: SimState): void {
    const changed = newState !== this.state;
    this.state = newState;
    // The view shown follows data-state, in CSS; any move closes the stats view.
    this.dataset.state = newState;
    this.removeAttribute('data-stats');
    if (newState === 'select') this.resetSelectView();
    if (newState === 'select' || newState === 'config') {
      if (changed) emit<GameStateChangeDetail>(this, 'game-state-change', { state: newState });
      return;
    }
    const controls = this.el<WACTPlaybackControls>('game-sim__controls');
    controls.disabled = newState === 'postgame';
    controls.playing = newState === 'playing';
    if (changed) emit<GameStateChangeDetail>(this, 'game-state-change', { state: newState });
  }

  private async startGame(): Promise<void> {
    const startButton = this.el<WACTButton>('game-sim__start-button');
    const errorEl = this.el<HTMLDivElement>('game-sim__error');

    startButton.startLoading();

    const matchupConfigEl = this.el<WACTMatchupConfig>('game-sim__matchup-config');
    const config = matchupConfigEl.matchupConfig;

    if (this.mode === 'season') {
      // The league plays the game; loadGameFile() or startFailed() ends the wait.
      this.awaitingStart = true;
      emit<GameStartDetail>(this, 'game-start', {
        colors: { home: config.home.color, away: config.away.color },
      });
      return;
    }

    try {
      await this.loadMatchup(config);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errorEl.textContent = message;
      errorEl.hidden = false;
      startButton.stopLoading();
      return;
    }

    errorEl.textContent = '';
    errorEl.hidden = true;
    startButton.reset();
  }

  private async startPlaybackFromFile(file: File): Promise<void> {
    const arrow = this.el<HTMLDivElement>('game-sim__replay-arrow');
    const spinner = this.el<HTMLDivElement>('game-sim__replay-spinner');
    const fileError = this.el<HTMLDivElement>('game-sim__file-error');

    fileError.hidden = true;
    arrow.hidden = true;
    spinner.hidden = false;

    try {
      await this.loadGameFile(file);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      fileError.textContent = message;
      fileError.hidden = false;
      spinner.hidden = true;
      arrow.hidden = false;
    }
  }

  private async handleExportClick(): Promise<void> {
    const exportBtn = this.el<WACTButton>('game-sim__export-button');
    exportBtn.startLoading();
    await this.exportGame();
    exportBtn.stopLoading('Exported!', 1500);
  }

  private setupScoreboard(gameState: GameState): void {
    const { scoreboard } = this.el<WACTGameContext>('game-sim__context');
    const { home, away } = this.matchupConfig!;
    scoreboard.setAttribute('home-team', home.short_name);
    scoreboard.setAttribute('away-team', away.short_name);
    scoreboard.setAttribute('home-logo', home.logo);
    scoreboard.setAttribute('away-logo', away.logo);
    scoreboard.context = gameState.context;
  }

  private setupField(homePositiveDirection: boolean): void {
    const field = this.el<WACTFieldDisplay>('game-sim__field');
    field.clear();

    const homeColor = this.matchupConfig!.home.color;
    const awayColor = this.matchupConfig!.away.color;

    // setAttribute stores colors for use in drive rect coloring
    field.setAttribute('home-color', homeColor);
    field.setAttribute('away-color', awayColor);

    // Yard 0's end zone belongs to the team attacking toward yard 100.
    const homeZone = { label: this.matchupConfig!.home.short_name, color: homeColor };
    const awayZone = { label: this.matchupConfig!.away.short_name, color: awayColor };
    if (homePositiveDirection) field.setEndzones(homeZone, awayZone);
    else field.setEndzones(awayZone, homeZone);
  }

  private updateFromGameState(gameState: GameState): void {
    const context = this.el<WACTGameContext>('game-sim__context');
    const scoreboard = context.scoreboard;
    const gameLog = context.gameLog;
    const field = this.el<WACTFieldDisplay>('game-sim__field');

    scoreboard.context = gameState.context;
    scoreboard.removeAttribute('status');

    // Always update ball position and first-down line immediately
    field.updateMarkers(gameState.context);

    // Update game log
    if (gameState.latestPlay) {
      const currentDriveIndex = Math.max(0, gameState.driveCount - 1);
      gameLog.addPlay(gameState.latestPlay, currentDriveIndex);

      // Check if a drive completed based on drive result
      const currentDrive = this.simService!.getDrive(currentDriveIndex);
      if (currentDrive.result !== 'None') {
        gameLog.completeDrive(currentDriveIndex, currentDrive);
      }

      // Detect field flip at quarter change
      if (
        this.lastHomePositiveDirection !== null &&
        gameState.latestPlay.context.home_positive_direction !==
          gameState.context.home_positive_direction
      ) {
        if (gameState.complete || gameState.context.game_over) {
          field.showTextOverlay('End of Game', '#ffffff', 1000);
        } else {
          field.showTextOverlay('End of Quarter', '#ffffff', 1000);
        }
        field.flipEndzones();
      }
      this.lastHomePositiveDirection = gameState.context.home_positive_direction;

      // Trigger field animations based on play result
      this.triggerPlayAnimation(field, gameState);

      // Fade out drive rects on drive change
      if (gameState.driveCount > this.lastDriveCount && this.lastDriveCount > 0) {
        field.fadeOutDrive(() => {
          if (gameState.driveCount > 0) {
            const idx = gameState.driveCount - 1;
            const drive = this.simService!.getDrive(idx);
            field.setDrive(drive.plays, gameState.context);
          }
        });
        this.lastDriveCount = gameState.driveCount;
        return;
      }

      this.lastDriveCount = gameState.driveCount;

      // Fade out rects immediately when ball resets (punt, kickoff, FG, XP)
      // rather than waiting for driveCount to change on the next simPlay()
      const resetTypes = ['Punt', 'Kickoff', 'FieldGoal', 'ExtraPoint'];
      if (resetTypes.includes(gameState.latestPlay.result.type)) {
        field.fadeOutDrive();
        return;
      }
    }

    // Update field rects (skip at game over / end of half to avoid phantom rects after direction flip)
    if (
      gameState.driveCount > 0 &&
      !gameState.complete &&
      !gameState.context.game_over &&
      !gameState.context.end_of_half
    ) {
      const currentDriveIndex = gameState.driveCount - 1;
      const currentDrive = this.simService!.getDrive(currentDriveIndex);
      field.setDrive(currentDrive.plays, gameState.context);
    }
  }

  private triggerPlayAnimation(field: WACTFieldDisplay, gameState: GameState): void {
    if (!gameState.latestPlay) return;
    const play = gameState.latestPlay;
    const rc = play.result_computed;

    if (rc.offense_score === 'Touchdown') {
      field.showAnimation('touchdown', { possession: play.context.home_possession });
    } else if (rc.offense_score === 'FieldGoal') {
      field.showAnimation('field-goal-made', { yardLine: play.context.yard_line });
    } else if (play.result.type === 'FieldGoal' && !play.result.data.made) {
      field.showAnimation('field-goal-missed', { yardLine: play.context.yard_line });
    } else if (rc.offense_score === 'ExtraPoint') {
      field.showAnimation('extra-point-made', {});
    } else if (play.result.type === 'ExtraPoint' && !play.result.data.made) {
      field.showAnimation('extra-point-missed', {});
    } else if (rc.defense_score === 'Safety') {
      field.showAnimation('safety', { possession: play.context.home_possession });
    } else if (play.result.type === 'Pass' && play.result.data.interception) {
      field.showAnimation('turnover', { type: 'Interception' });
    } else if (play.result.type === 'Pass' && play.result.data.fumble) {
      field.showAnimation('turnover', { type: 'Fumble' });
    } else if (play.result.type === 'Run' && play.result.data.fumble) {
      field.showAnimation('turnover', { type: 'Fumble' });
    } else if (play.result.type === 'Punt' && play.result.data.fumble) {
      field.showAnimation('turnover', { type: 'Fumble' });
    } else if (play.result.type === 'Kickoff' && play.result.data.fumble) {
      field.showAnimation('turnover', { type: 'Fumble' });
    } else if (rc.punt) {
      field.showAnimation('punt', {
        fromYard: play.context.yard_line,
        toYard: gameState.context.yard_line,
      });
    }
  }

  private calculateWaitTime(gameState: GameState): number {
    if (!gameState.latestPlay) return 500;

    const playDuration = gameState.latestPlay.result_computed.play_duration;
    let postPlayDuration = 30;

    if (gameState.latestPlay.post_play.type === 'BetweenPlay') {
      postPlayDuration = Math.max(20, gameState.latestPlay.post_play_computed.play_duration);
    }

    return ((playDuration + postPlayDuration) * 250) / this.playbackSpeed;
  }

  private scheduleNextPlay(): void {
    if (this.state !== 'playing' || !this.simService?.hasActiveGame()) {
      return;
    }

    const gameState = this.simService.simPlay();
    this.updateFromGameState(gameState);

    if (gameState.complete || gameState.context.game_over) {
      this.onGameComplete(gameState);
      return;
    }

    const waitTime = this.calculateWaitTime(gameState);
    this.playbackTimer = setTimeout(() => this.scheduleNextPlay(), waitTime);
  }

  private onGameComplete(gameState: GameState): void {
    // Complete the last drive
    if (gameState.driveCount > 0) {
      const lastDriveIndex = gameState.driveCount - 1;
      const lastDrive = this.simService!.getDrive(lastDriveIndex);
      const context = this.el<WACTGameContext>('game-sim__context');
      context.gameLog.completeDrive(lastDriveIndex, lastDrive);
      context.gameLog.collapseAll();
      context.scoreboard.setAttribute('status', 'Final');
    }

    // Clear any lingering field animations so they don't replay on view toggle
    const field = this.el<WACTFieldDisplay>('game-sim__field');
    field.clearAnimations();

    this.showPostgame(gameState);
  }

  private showPostgame(gameState: GameState): void {
    this.finalGameState = gameState;

    const winnerBanner = this.el<HTMLDivElement>('game-sim__winner-banner');
    const finalScore = this.el<HTMLDivElement>('game-sim__final-score');

    const { home, away } = this.matchupConfig!;
    const { home_score: homeScore, away_score: awayScore } = gameState.context;
    const winner = winningSideOf(gameState.context);
    winnerBanner.textContent =
      winner === null ? 'Tie game' : `${(winner === 'home' ? home : away).name} win!`;
    const homeLine = `${home.short_name} ${homeScore}`;
    const awayLine = `${awayScore} ${away.short_name}`;
    finalScore.textContent =
      winner === 'away'
        ? `${away.short_name} ${awayScore} – ${homeScore} ${home.short_name}`
        : `${homeLine} – ${awayLine}`;

    this.transitionTo('postgame');
  }

  private skipToEnd(): void {
    this.clearTimer();

    if (!this.simService?.hasActiveGame()) return;

    const gameState = this.simService.simRemainder();

    // Update all drives in the game log
    const context = this.el<WACTGameContext>('game-sim__context');

    // Add all plays from drives we haven't processed yet
    for (let i = this.lastDriveCount; i < gameState.driveCount; i++) {
      const drive = this.simService.getDrive(i);
      for (const play of drive.plays) {
        context.gameLog.addPlay(play, i);
      }
      context.gameLog.completeDrive(i, drive);
    }

    // Also complete any previously-started but uncompleted drives
    if (this.lastDriveCount > 0) {
      const prevDrive = this.simService.getDrive(this.lastDriveCount - 1);
      if (prevDrive.complete) {
        context.gameLog.completeDrive(this.lastDriveCount - 1, prevDrive);
      }
    }

    this.lastDriveCount = gameState.driveCount;

    // Update scoreboard
    this.updateFromGameState(gameState);

    this.onGameComplete(gameState);
  }

  private showStats(): void {
    if (!this.simService?.hasActiveGame()) return;

    const homeStats = this.simService.getHomeStats();
    const awayStats = this.simService.getAwayStats();

    this.el('game-sim__stats-home-header').textContent = this.matchupConfig!.home.name;
    this.el('game-sim__stats-away-header').textContent = this.matchupConfig!.away.name;
    fillGameSummaryBody(
      this.el('game-sim__stats-body'),
      buildGameSummaryRows(homeStats, awayStats),
    );

    this.toggleAttribute('data-stats', true);
  }

  private hideStats(): void {
    this.removeAttribute('data-stats');

    // Clear field animations so they don't replay when game view reappears
    const field = this.el<WACTFieldDisplay>('game-sim__field');
    field.clearAnimations();
  }

  private newGame(): void {
    this.clearTimer();
    if (this.simService?.hasActiveGame()) {
      this.simService.destroyGame();
    }
    this.simService = null;
    this.lastDriveCount = 0;
    this.lastHomePositiveDirection = null;
    this.matchupConfig = null;
    this.finalGameState = null;
    this.source = 'simulate';
    this.transitionTo(this.startState);
  }

  private clearTimer(): void {
    if (this.playbackTimer !== null) {
      clearTimeout(this.playbackTimer);
      this.playbackTimer = null;
    }
  }

  attributeChangedCallback(attribute: (typeof WACTGameSim.observedAttributes)[number]): void {
    if (attribute === 'heading-level') {
      this.renderHeadingLevel();
      return;
    }
    this.renderExitButton();
    // Switching mode before a game is loaded moves to that mode's first view.
    if (
      attribute === 'mode' &&
      this._initialized &&
      (this.state === 'select' || this.state === 'config')
    ) {
      this.transitionTo(this.startState);
    }
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;

    this.renderExitButton();
    this.renderHeadingLevel();
    this.transitionTo(this.state === 'select' ? this.startState : this.state);

    // Select view — Start card
    const startCard = this.el('game-sim__start-card');
    startCard.addEventListener('click', () => this.transitionTo('config'));
    startCard.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.transitionTo('config');
      }
    });

    // Select view — Replay card
    const replayCard = this.el('game-sim__replay-card');
    const fileInput = this.el<HTMLInputElement>('game-sim__file-input');
    const uploadBtn = this.el<WACTButton>('game-sim__replay-upload-btn');

    uploadBtn.addEventListener('click', (e: MouseEvent) => {
      e.stopPropagation();
      fileInput.click();
    });

    fileInput.addEventListener('click', (e: MouseEvent) => {
      e.stopPropagation();
    });

    fileInput.addEventListener('change', () => {
      const statusEl = this.el('game-sim__replay-status');
      const fileError = this.el<HTMLDivElement>('game-sim__file-error');
      fileError.hidden = true;
      if (fileInput.files && fileInput.files.length > 0) {
        this.selectedGameFile = fileInput.files[0];
        statusEl.textContent = fileInput.files[0].name;
        replayCard.classList.add('game-sim__mode-card--active');
        replayCard.setAttribute('role', 'button');
        replayCard.setAttribute('tabindex', '0');
      } else {
        this.selectedGameFile = null;
        statusEl.textContent = 'No game selected';
        replayCard.classList.remove('game-sim__mode-card--active');
        replayCard.removeAttribute('role');
        replayCard.removeAttribute('tabindex');
      }
      fileInput.value = '';
    });

    replayCard.addEventListener('click', () => {
      if (!this.selectedGameFile) return;
      void this.startPlaybackFromFile(this.selectedGameFile);
    });

    replayCard.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (!this.selectedGameFile) return;
      e.preventDefault();
      void this.startPlaybackFromFile(this.selectedGameFile);
    });

    // Start button
    const startButton = this.el('game-sim__start-button');
    startButton.addEventListener('click', () => void this.startGame());

    // Playback controls
    const controls = this.el<WACTPlaybackControls>('game-sim__controls');
    controls.addEventListener('play', () => {
      if (this.state === 'pregame' || this.state === 'paused') {
        this.transitionTo('playing');
        this.scheduleNextPlay();
      }
    });

    controls.addEventListener('pause', () => {
      if (this.state === 'playing') {
        this.clearTimer();
        this.transitionTo('paused');
      }
    });

    controls.addEventListener('speed-change', ((e: CustomEvent) => {
      this.playbackSpeed = e.detail as number;
    }) as EventListener);

    controls.addEventListener('skip-to-end', () => {
      this.skipToEnd();
    });

    // Postgame buttons
    const summaryButton = this.el('game-sim__summary-button');
    summaryButton.addEventListener('click', () => this.showStats());

    const newGameButton = this.el('game-sim__new-game-button');
    newGameButton.addEventListener('click', () => {
      if (this.mode === 'season') emit(this, 'game-exit');
      else this.newGame();
    });

    const exportButton = this.el('game-sim__export-button');
    exportButton.addEventListener('click', () => void this.handleExportClick());

    // Stats back button
    const statsBackButton = this.el('game-sim__stats-back-button');
    statsBackButton.addEventListener('click', () => this.hideStats());

    this.resolveReady();
  }

  disconnectedCallback(): void {
    this.clearTimer();
    // The timer is gone, so a game that was playing is paused; Play resumes it.
    if (this.state === 'playing') this.transitionTo('paused');
  }
}

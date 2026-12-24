import type { OffensiveStats } from '@whatsacomputertho/fbsim-core/web';
import type { WACTScoreboard } from './wact-scoreboard.js';
import type { WACTGameLog } from './wact-game-log.js';
import { SPACING_CSS } from '../styles/index.js';
import { WACTElement } from './wact-element.js';
import { buildGameSummaryRows, fillGameSummaryBody } from './game-summary.js';
import { headingLevel, nullableText, reflect } from './shared.js';

/** Each team's final stats, as fbsim-core gives them. */
export interface GameContextFinalStats {
  home: OffensiveStats;
  away: OffensiveStats;
}

/** What shows under the scoreboard. */
export type GameContextView = 'log' | 'final-stats';

const DEFAULT_HEADING_LEVEL = 2;

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${SPACING_CSS}

    :host {
      display: block;
    }

    [hidden] {
      display: none !important;
    }

    #game-context__wrapper {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-sm);
    }
  </style>
  <div id="game-context__wrapper">
    <wact-scoreboard id="game-context__scoreboard"></wact-scoreboard>
    <wact-game-log id="game-context__game-log"></wact-game-log>
    <wact-section id="game-context__final-stats" label="Final Stats" hidden>
      <wact-table id="game-context__final-table" caption="Final stats">
        <wact-thead>
          <wact-tr>
            <wact-th>Stat</wact-th>
            <wact-th id="game-context__home-header" numeric>Home</wact-th>
            <wact-th id="game-context__away-header" numeric>Away</wact-th>
          </wact-tr>
        </wact-thead>
        <wact-tbody id="game-context__final-body"></wact-tbody>
      </wact-table>
    </wact-section>
  </div>
`;

/**
 * A game's scoreboard with, under it, either its play-by-play log or its final stats.
 *
 * Attributes:
 * - `view`: `log` (default) shows the `wact-game-log`; `final-stats` shows a Final Stats table
 *   instead, for a completed game with no play-by-play.
 * - `home-name`, `away-name`: the final-stats column headings (default "Home", "Away").
 * - `heading-level`: the Final Stats heading's level (default 2).
 *
 * Property `finalStats`: each team's fbsim-core `OffensiveStats`, shown as the same rows as the
 * game sim's Game Summary (`buildGameSummaryRows`).
 */
export class WACTGameContext extends WACTElement {
  static readonly tagName = 'wact-game-context' as const;
  static readonly observedAttributes = ['view', 'home-name', 'away-name', 'heading-level'] as const;

  declare homeName: string | null;
  declare awayName: string | null;

  static {
    reflect(this, { homeName: nullableText('home-name'), awayName: nullableText('away-name') });
  }

  private _finalStats: GameContextFinalStats | null = null;

  constructor() {
    super(template);
  }

  get scoreboard(): WACTScoreboard {
    return this.el<WACTScoreboard>('game-context__scoreboard');
  }

  get gameLog(): WACTGameLog {
    return this.el<WACTGameLog>('game-context__game-log');
  }

  get view(): GameContextView {
    return this.getAttribute('view') === 'final-stats' ? 'final-stats' : 'log';
  }

  set view(value: GameContextView) {
    this.setAttribute('view', value);
  }

  get finalStats(): GameContextFinalStats | null {
    return this._finalStats ? structuredClone(this._finalStats) : null;
  }

  set finalStats(value: GameContextFinalStats | null) {
    this._finalStats = value ? structuredClone(value) : null;
    this.renderFinalStats();
  }

  private renderView(): void {
    const finalStats = this.view === 'final-stats';
    this.gameLog.hidden = finalStats;
    this.el('game-context__final-stats').hidden = !finalStats;
  }

  private renderHeaders(): void {
    this.el('game-context__home-header').textContent = this.homeName || 'Home';
    this.el('game-context__away-header').textContent = this.awayName || 'Away';
    this.el('game-context__final-stats').setAttribute(
      'heading-level',
      String(headingLevel(this, { min: 2, fallback: DEFAULT_HEADING_LEVEL })),
    );
  }

  private renderFinalStats(): void {
    const stats = this._finalStats;
    const rows = stats ? buildGameSummaryRows(stats.home, stats.away) : [];
    fillGameSummaryBody(this.el('game-context__final-body'), rows);
  }

  attributeChangedCallback(name: (typeof WACTGameContext.observedAttributes)[number]): void {
    if (name === 'view') this.renderView();
    else this.renderHeaders();
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    this.renderView();
    this.renderHeaders();
    this.renderFinalStats();
    this.resolveReady();
  }
}

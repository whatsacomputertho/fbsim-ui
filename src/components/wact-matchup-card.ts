import {
  COLOR_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';
import type {
  FootballTeam,
  GameContext,
  LeagueSeasonMatchup,
} from '@whatsacomputertho/fbsim-core/web';
import type { WACTCard } from './wact-card.js';

type Side = 'away' | 'home';

/** The state of the game: the core's three states, and `waiting` for a game not set yet. */
type Status = 'waiting' | 'pending' | 'in-progress' | 'final';

const SIDES: readonly Side[] = ['away', 'home'];

const UNKNOWN_LABEL = 'TBD';

/** Shown in place of a score before the game starts. */
const NO_SCORE = '—';

/** The status column's text; an in-progress game shows its period and clock instead. */
const STATUS_TEXT: Record<Exclude<Status, 'in-progress'>, string> = {
  waiting: 'Waiting',
  pending: 'Pending',
  final: 'Final',
};

/** The regulation quarters; any period after these is overtime. */
const REGULATION_QUARTERS = 4;

/*
 * TEMPORARY stand-ins for fbsim-core logic that its WASM module does not expose yet. Delete
 * them and call the core instead once it does: `matchupStatus()` and `matchupWinner()`
 * (doc/fbsim-core-requests.md, request 2) and `quarterSecondsLeft()` (request 6). Do not add
 * logic here.
 */

/** Stand-in for `GameContext::started()`. */
function started(context: GameContext): boolean {
  return (
    context.down > 0 ||
    context.home_score > 0 ||
    context.away_score > 0 ||
    context.quarter > 1 ||
    context.half_seconds < 1800
  );
}

/** Stand-in for `LeagueSeasonMatchup::winner()`, as a side. */
function winnerOf(matchup: LeagueSeasonMatchup): Side | null {
  const { context } = matchup;
  if (!context.game_over) return null;
  if (context.home_score > context.away_score) return 'home';
  if (context.away_score > context.home_score) return 'away';
  return null;
}

/** Stand-in for the seconds left in the quarter, which `PlayContext`'s display computes. */
function quarterSecondsLeft(context: GameContext): number {
  const { half_seconds: half, quarter } = context;
  return half < 900 || (half === 900 && quarter % 2 === 0 && quarter <= 4) ? half : half - 900;
}

/** "6:42": minutes and zero-padded seconds. */
function clockText(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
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
      /* Layout */
      display: block;
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
      --wact-comp-matchup-card-padding-block:   var(--wact-sys-spacing-sm);
      --wact-comp-matchup-card-row-height:      var(--wact-ref-layout-px-24);
      --wact-comp-matchup-card-gap:             var(--wact-sys-spacing-sm);
      --wact-comp-matchup-card-label-gap:       var(--wact-sys-spacing-xs);
      --wact-comp-matchup-card-column-gap:      var(--wact-sys-spacing-md);
      --wact-comp-matchup-card-mark-size:       var(--wact-ref-layout-px-20);
      --wact-comp-matchup-card-score-width:     var(--wact-ref-layout-px-32);
      --wact-comp-matchup-card-status-width:    var(--wact-ref-layout-px-64);
      --wact-comp-matchup-card-divider-width:   var(--wact-ref-layout-px-1);
      --wact-comp-matchup-card-swatch-ring-width: var(--wact-ref-layout-px-1);

      /* Typeface */
      --wact-comp-matchup-card-label-size:      var(--wact-sys-typeface-body-medium-size);
      --wact-comp-matchup-card-score-size:      var(--wact-sys-typeface-title-small-size);
      --wact-comp-matchup-card-status-size:     var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-matchup-card-label-color:     var(--wact-sys-color-on-surface);
      --wact-comp-matchup-card-subtle-color:    var(--wact-sys-color-on-surface-subtle);
      --wact-comp-matchup-card-status-color:    var(--wact-sys-color-on-surface-variant);
      --wact-comp-matchup-card-divider-color:   var(--wact-sys-color-outline);
      --wact-comp-matchup-card-swatch-ring-color: var(--wact-sys-color-outline);
    }

    :host([hidden]) {
      display: none;
    }

    #card {
      --wact-comp-card-padding-block: var(--wact-comp-matchup-card-padding-block);
    }

    /* Columns: the two team rows, a divider, the status. */
    #content {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto auto;
      align-items: center;
      column-gap: var(--wact-comp-matchup-card-column-gap);
      color: var(--wact-comp-matchup-card-label-color);
      container-type: inline-size;
    }

    #divider {
      align-self: stretch;
      width: var(--wact-comp-matchup-card-divider-width);
      background-color: var(--wact-comp-matchup-card-divider-color);
    }

    #status {
      min-width: var(--wact-comp-matchup-card-status-width);
      font-size: var(--wact-comp-matchup-card-status-size);
      color: var(--wact-comp-matchup-card-status-color);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    /* Columns: mark, label (seed and name), score. */
    .row {
      display: grid;
      grid-template-columns: var(--wact-comp-matchup-card-mark-size) minmax(0, 1fr) auto;
      align-items: center;
      column-gap: var(--wact-comp-matchup-card-gap);
      min-height: var(--wact-comp-matchup-card-row-height);
    }

    /* The team's mark: its logo as drawn, or its color in a circle when there is no logo. */
    .mark {
      display: flex;
      align-items: center;
      justify-content: center;
      width: var(--wact-comp-matchup-card-mark-size);
      height: var(--wact-comp-matchup-card-mark-size);
    }

    .logo {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }

    .swatch {
      box-sizing: border-box;
      width: 100%;
      height: 100%;
      border-radius: 50%;
      /* A ring keeps a color close to the surface visible; with no color, only the ring shows. */
      box-shadow: inset 0 0 0 var(--wact-comp-matchup-card-swatch-ring-width)
        var(--wact-comp-matchup-card-swatch-ring-color);
    }

    .logo[hidden],
    .swatch[hidden],
    .at[hidden] {
      display: none;
    }

    .label {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      font-size: var(--wact-comp-matchup-card-label-size);
    }

    .at,
    .seed {
      color: var(--wact-comp-matchup-card-subtle-color);
      margin-inline-end: var(--wact-comp-matchup-card-label-gap);
    }

    .seed {
      font-variant-numeric: tabular-nums;
    }

    .seed:empty {
      display: none;
    }

    .score {
      min-width: var(--wact-comp-matchup-card-score-width);
      text-align: end;
      font-size: var(--wact-comp-matchup-card-score-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      font-variant-numeric: tabular-nums;
    }

    .score.none {
      color: var(--wact-comp-matchup-card-subtle-color);
    }

    /* An unknown side: its source ("West champion") or "TBD"; its mark keeps the names aligned. */
    .row.unknown .mark {
      visibility: hidden;
    }

    .row.winner .name {
      font-weight: var(--wact-sys-typeface-weight-bold);
    }

    .row.loser .name,
    .row.loser .score {
      color: var(--wact-comp-matchup-card-subtle-color);
    }

    /* Narrow columns (desktop dashboards): the score and status give up their minimum widths. */
    @container (max-width: 240px) {
      .score,
      #status {
        min-width: 0;
      }
    }

    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: -1px;
      padding: 0;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
      border: 0;
    }

    @media (forced-colors: active) {
      #divider {
        background-color: CanvasText;
      }

      .at,
      .seed,
      .score.none,
      .row.loser .name,
      .row.loser .score {
        color: GrayText;
      }

      /* Keep the team color: it identifies the team, as a logo does. */
      .swatch {
        forced-color-adjust: none;
        box-shadow: inset 0 0 0 var(--wact-comp-matchup-card-swatch-ring-width) CanvasText;
      }
    }
  </style>
  <wact-card id="card" part="card" chevron>
    <div id="content" aria-hidden="true">
      <div id="rows">
        <div id="away" class="row" part="row away">
          <span class="mark" part="mark">
            <img class="logo" part="logo" alt="" hidden>
            <span class="swatch" part="swatch"></span>
          </span>
          <span class="label"><span class="at" hidden>@</span><span class="seed" part="seed"></span><span class="name" part="name"></span></span>
          <span class="score" part="score"></span>
        </div>
        <div id="home" class="row" part="row home">
          <span class="mark" part="mark">
            <img class="logo" part="logo" alt="" hidden>
            <span class="swatch" part="swatch"></span>
          </span>
          <span class="label"><span class="at">@</span><span class="seed" part="seed"></span><span class="name" part="name"></span></span>
          <span class="score" part="score"></span>
        </div>
      </div>
      <span id="divider"></span>
      <span id="status" part="status"></span>
    </div>
    <span id="summary" class="visually-hidden"></span>
  </wact-card>
`;

export class WACTMatchupCard extends HTMLElement {
  static readonly tagName = 'wact-matchup-card' as const;

  readonly root: ShadowRoot;

  private _matchup: LeagueSeasonMatchup | null = null;
  private _teams: Record<Side, FootballTeam | null> = { away: null, home: null };
  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;
  private _resizeObserver: ResizeObserver | null = null;
  /** A logo URL per side that failed to load; that side shows its color instead. */
  private _brokenLogo: Record<Side, string | null> = { away: null, home: null };

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));

    for (const side of SIDES) {
      this.logo(side).addEventListener('error', () => {
        this._brokenLogo[side] = this.logo(side).getAttribute('src');
        this.render();
      });
    }

    this.card.addEventListener('card-activate', () => this.activate());
  }

  static get observedAttributes(): string[] {
    return [
      'away-seed',
      'home-seed',
      'away-conference',
      'home-conference',
      'away-placeholder',
      'home-placeholder',
      'away-logo',
      'home-logo',
      'away-color',
      'home-color',
      'preview',
    ];
  }

  /** The core matchup; `null` for a game that does not exist yet. Reading returns a copy. */
  get matchup(): LeagueSeasonMatchup | null {
    return this._matchup ? structuredClone(this._matchup) : null;
  }

  set matchup(value: LeagueSeasonMatchup | null) {
    this._matchup = value ? structuredClone(value) : null;
    this.render();
  }

  /** The away team (top row); `null` while it is not known. Reading returns a copy. */
  get awayTeam(): FootballTeam | null {
    return this.team('away');
  }

  set awayTeam(value: FootballTeam | null) {
    this.setTeam('away', value);
  }

  /** The home team (bottom row); `null` while it is not known. Reading returns a copy. */
  get homeTeam(): FootballTeam | null {
    return this.team('home');
  }

  set homeTeam(value: FootballTeam | null) {
    this.setTeam('home', value);
  }

  get preview(): boolean {
    return this.hasAttribute('preview');
  }

  set preview(value: boolean) {
    this.toggleAttribute('preview', value);
  }

  /** The state of the game, from the core matchup. */
  get status(): Status {
    const matchup = this._matchup;
    if (!matchup) return this._teams.away && this._teams.home ? 'pending' : 'waiting';
    if (matchup.context.game_over) return 'final';
    return started(matchup.context) ? 'in-progress' : 'pending';
  }

  /** The team that won, once the game is final; `null` before that, or for a tie. A copy. */
  get winner(): FootballTeam | null {
    const side = this._matchup ? winnerOf(this._matchup) : null;
    return side ? this.team(side) : null;
  }

  /** True when the card opens its game: a team is known and it is not a preview. */
  get interactive(): boolean {
    if (this.preview) return false;
    return this._teams.away !== null || this._teams.home !== null;
  }

  /** What the card reads as, e.g. "4 Vikings 20 at 1 Bears 27, final, Bears won". */
  get label(): string {
    const game = `${this.sideLabel('away')} at ${this.sideLabel('home')}`;
    return `${game}, ${this.statusLabel()}`;
  }

  /** Moves focus to the card, when it can be opened. */
  override focus(options?: FocusOptions): void {
    this.card.focus(options);
  }

  private get card(): WACTCard {
    return this.el<WACTCard>('card');
  }

  private team(side: Side): FootballTeam | null {
    const team = this._teams[side];
    return team ? structuredClone(team) : null;
  }

  private setTeam(side: Side, value: FootballTeam | null): void {
    this._teams[side] = value ? structuredClone(value) : null;
    this.render();
  }

  private seed(side: Side): number | null {
    const value = this.getAttribute(`${side}-seed`);
    if (value === null || value.trim() === '') return null;
    const seed = Number(value);
    return Number.isInteger(seed) ? seed : null;
  }

  /** The side's name with its conference tag, or its placeholder, or "TBD". */
  private sideName(side: Side): string {
    const team = this._teams[side];
    if (!team) return this.getAttribute(`${side}-placeholder`) || UNKNOWN_LABEL;
    const conference = this.getAttribute(`${side}-conference`);
    return conference ? `${team.name} (${conference})` : team.name;
  }

  /** The side's score once the game has started; `null` before that. */
  private score(side: Side): number | null {
    const matchup = this._matchup;
    const status = this.status;
    if (!matchup || status === 'pending' || status === 'waiting') return null;
    return side === 'home' ? matchup.context.home_score : matchup.context.away_score;
  }

  private sideLabel(side: Side): string {
    if (!this._teams[side]) return this.sideName(side);
    return [this.seed(side), this.sideName(side), this.score(side)]
      .filter((part) => part !== null)
      .join(' ');
  }

  /** The period: "Q3", or "OT", "OT2" after regulation. */
  private period(quarter: number): string {
    if (quarter <= REGULATION_QUARTERS) return `Q${quarter}`;
    const overtime = quarter - REGULATION_QUARTERS;
    return overtime === 1 ? 'OT' : `OT${overtime}`;
  }

  /** The status column: "Pending", "Q3 6:42", "Final" or "Waiting". */
  private statusText(): string {
    const status = this.status;
    if (status !== 'in-progress' || !this._matchup) return STATUS_TEXT[status as 'pending'];
    const { context } = this._matchup;
    return `${this.period(context.quarter)} ${clockText(quarterSecondsLeft(context))}`;
  }

  /** The status as read aloud: "pending", "quarter 3, 6:42 left", "final, Bears won". */
  private statusLabel(): string {
    const status = this.status;
    const matchup = this._matchup;
    if (status === 'final' && matchup) {
      const winner = winnerOf(matchup);
      const team = winner ? this._teams[winner] : null;
      return team ? `final, ${team.name} won` : 'final, tie';
    }
    if (status === 'in-progress' && matchup) {
      const { quarter } = matchup.context;
      const overtime = quarter - REGULATION_QUARTERS;
      const period =
        overtime <= 0 ? `quarter ${quarter}` : overtime === 1 ? 'overtime' : `overtime ${overtime}`;
      return `${period}, ${clockText(quarterSecondsLeft(matchup.context))} left`;
    }
    return status;
  }

  private el<T extends HTMLElement = HTMLElement>(id: string): T {
    return this.root.getElementById(id) as T;
  }

  private cell(side: Side, name: 'seed' | 'name' | 'score' | 'swatch' | 'label'): HTMLElement {
    return this.el(side).querySelector(`.${name}`) as HTMLElement;
  }

  private logo(side: Side): HTMLImageElement {
    return this.el(side).querySelector('.logo') as HTMLImageElement;
  }

  /** The side's color, or `null` when it is missing or not a valid CSS color. */
  private color(side: Side): string | null {
    const value = this.getAttribute(`${side}-color`)?.trim();
    if (!value) return null;
    const supports = typeof CSS !== 'undefined' && typeof CSS.supports === 'function';
    return !supports || CSS.supports('color', value) ? value : null;
  }

  /** Shows the side's logo, or its color in a circle when it has no logo or the logo fails. */
  private renderMark(side: Side): void {
    const img = this.logo(side);
    const swatch = this.cell(side, 'swatch');
    const url = this.getAttribute(`${side}-logo`)?.trim() || null;
    const showLogo = url !== null && url !== this._brokenLogo[side];

    if (showLogo) {
      if (img.getAttribute('src') !== url) img.setAttribute('src', url);
    } else {
      img.removeAttribute('src');
    }
    img.hidden = !showLogo;
    swatch.hidden = showLogo;
    swatch.style.backgroundColor = showLogo ? '' : (this.color(side) ?? '');
  }

  private render(): void {
    const winner = this._matchup ? winnerOf(this._matchup) : null;

    for (const side of SIDES) {
      const row = this.el(side);
      const team = this._teams[side];
      row.classList.toggle('unknown', !team);
      row.classList.toggle('winner', winner === side);
      row.classList.toggle('loser', winner !== null && winner !== side);
      const seed = team ? this.seed(side) : null;
      const score = team ? this.score(side) : null;
      this.cell(side, 'seed').textContent = seed === null ? '' : String(seed);
      this.cell(side, 'name').textContent = this.sideName(side);
      const scoreCell = this.cell(side, 'score');
      scoreCell.textContent = score === null ? NO_SCORE : String(score);
      scoreCell.classList.toggle('none', score === null);
      this.renderMark(side);
    }

    this.el('status').textContent = this.statusText();
    this.el('summary').textContent = this.label;

    // The card is a link while it can be opened; otherwise the summary is read in place.
    if (this.interactive) this.card.setAttribute('interactive', 'link');
    else this.card.removeAttribute('interactive');

    // Reflected for styling and for a containing list to follow; set by the card, not by users.
    this.setAttribute('status', this.status);
    this.syncTooltips();
  }

  /** A tooltip with the full text, only on a label that is cut short. */
  private syncTooltips(): void {
    for (const side of SIDES) {
      const label = this.cell(side, 'label');
      if (label.scrollWidth > label.clientWidth) label.title = label.textContent ?? '';
      else label.removeAttribute('title');
    }
  }

  private activate(): void {
    if (!this.interactive) return;
    this.dispatchEvent(new CustomEvent('matchup-open', { bubbles: true, composed: false }));
  }

  attributeChangedCallback(_name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    this.render();
  }

  connectedCallback(): void {
    if (typeof ResizeObserver === 'function') {
      this._resizeObserver ??= new ResizeObserver(() => this.syncTooltips());
      this._resizeObserver.observe(this.el('content'));
    }
    this.render();
    if (this._initialized) return;
    this._initialized = true;
    this._readyPromise ??= new Promise((r) => (this._resolveReady = r));
    this._resolveReady?.();
  }

  disconnectedCallback(): void {
    this._resizeObserver?.disconnect();
  }

  whenReady(): Promise<void> {
    if (!this._readyPromise) {
      this._readyPromise = new Promise((resolve) => {
        this._resolveReady = resolve;
      });
    }
    return this._readyPromise;
  }
}

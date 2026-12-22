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

type Side = 'away' | 'home';

/** The state of the game: the core's three states, and `waiting` for a game not set yet. */
type Status = 'waiting' | 'pending' | 'in-progress' | 'final';

const SIDES: readonly Side[] = ['away', 'home'];

const UNKNOWN_LABEL = 'TBD';

const STATUS_TEXT: Record<Status, string> = {
  waiting: '',
  pending: 'pending',
  'in-progress': 'in progress',
  final: 'final',
};

/*
 * TEMPORARY stand-ins for fbsim-core logic that its WASM module does not expose yet. Delete
 * both and call the core's `matchupStatus()` and `matchupWinner()` instead once they exist
 * (doc/fbsim-core-requests.md, request 2). Do not add logic here.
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
      --wact-comp-bracket-matchup-width:              var(--wact-ref-layout-px-160);
      --wact-comp-bracket-matchup-row-height:         var(--wact-ref-layout-px-24);
      --wact-comp-bracket-matchup-padding-inline:     var(--wact-sys-spacing-sm);
      --wact-comp-bracket-matchup-gap:                var(--wact-sys-spacing-xs);
      --wact-comp-bracket-matchup-seed-width:         var(--wact-ref-layout-px-16);
      --wact-comp-bracket-matchup-mark-size:          var(--wact-ref-layout-px-16);
      --wact-comp-bracket-matchup-swatch-ring-width:  var(--wact-ref-layout-px-1);
      --wact-comp-bracket-matchup-border-width:       var(--wact-ref-layout-px-1);
      --wact-comp-bracket-matchup-divider-width:      var(--wact-ref-layout-px-1);
      --wact-comp-bracket-matchup-focus-width:        var(--wact-ref-layout-px-2);
      --wact-comp-bracket-matchup-focus-offset:       var(--wact-ref-layout-px-2);

      /* Typeface */
      --wact-comp-bracket-matchup-label-size:         var(--wact-sys-typeface-body-small-size);
      --wact-comp-bracket-matchup-seed-size:          var(--wact-sys-typeface-label-medium-size);

      /* Color palette */
      --wact-comp-bracket-matchup-container-color:        var(--wact-sys-color-surface);
      --wact-comp-bracket-matchup-container-color-hover:  var(--wact-sys-color-surface-container-hover);
      --wact-comp-bracket-matchup-container-color-active: var(--wact-sys-color-surface-container-pressed);
      --wact-comp-bracket-matchup-border-color:       var(--wact-sys-color-outline-card);
      --wact-comp-bracket-matchup-divider-color:      var(--wact-sys-color-outline);
      --wact-comp-bracket-matchup-label-color:        var(--wact-sys-color-on-surface);
      --wact-comp-bracket-matchup-subtle-color:       var(--wact-sys-color-on-surface-subtle);
      --wact-comp-bracket-matchup-focus-color:        var(--wact-sys-color-primary);
      --wact-comp-bracket-matchup-swatch-ring-color:  var(--wact-sys-color-outline);

      /* Shape */
      --wact-comp-bracket-matchup-shape:              var(--wact-sys-shape-corner-small);

      /* Motion */
      --wact-comp-bracket-matchup-duration:           var(--wact-sys-motion-duration-short1);
      --wact-comp-bracket-matchup-easing:             var(--wact-sys-motion-easing-standard);

      width: var(--wact-comp-bracket-matchup-width);
      outline: none;
    }

    :host([hidden]) {
      display: none;
    }

    /* A bye keeps its slot in the bracket but draws nothing. */
    :host([bye]) {
      visibility: hidden;
    }

    #box {
      /* Layout */
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
      overflow: hidden;

      /* Color palette */
      background-color: var(--wact-comp-bracket-matchup-container-color);
      color: var(--wact-comp-bracket-matchup-label-color);
      border: var(--wact-comp-bracket-matchup-border-width) solid
        var(--wact-comp-bracket-matchup-border-color);

      /* Shape */
      border-radius: var(--wact-comp-bracket-matchup-shape);

      /* Motion */
      transition: background-color var(--wact-comp-bracket-matchup-duration)
        var(--wact-comp-bracket-matchup-easing);
    }

    /* Both sides unknown: a dashed outline for a game that cannot be opened yet. */
    #box.unknown {
      border-style: dashed;
    }

    #box.interactive {
      cursor: pointer;
    }

    #box.interactive:hover {
      background-color: var(--wact-comp-bracket-matchup-container-color-hover);
    }

    #box.interactive:active {
      background-color: var(--wact-comp-bracket-matchup-container-color-active);
    }

    /* The ring follows the box. */
    :host(:focus-visible) #box {
      outline: var(--wact-comp-bracket-matchup-focus-width) solid
        var(--wact-comp-bracket-matchup-focus-color);
      outline-offset: var(--wact-comp-bracket-matchup-focus-offset);
    }

    /* Columns: [seed] mark name score. */
    .row {
      display: grid;
      grid-template-columns: var(--wact-comp-bracket-matchup-mark-size) minmax(0, 1fr) auto;
      align-items: center;
      column-gap: var(--wact-comp-bracket-matchup-gap);
      min-height: var(--wact-comp-bracket-matchup-row-height);
      padding: 0 var(--wact-comp-bracket-matchup-padding-inline);
    }

    /* Seeds get their own column when any side has one, so the names line up. */
    #box.seeded .row {
      grid-template-columns:
        var(--wact-comp-bracket-matchup-seed-width)
        var(--wact-comp-bracket-matchup-mark-size)
        minmax(0, 1fr)
        auto;
    }

    .row + .row {
      border-top: var(--wact-comp-bracket-matchup-divider-width) solid
        var(--wact-comp-bracket-matchup-divider-color);
    }

    .seed {
      font-size: var(--wact-comp-bracket-matchup-seed-size);
      color: var(--wact-comp-bracket-matchup-subtle-color);
      font-variant-numeric: tabular-nums;
    }

    .seed:empty {
      visibility: hidden;
    }

    #box:not(.seeded) .seed {
      display: none;
    }

    /* The team's mark: its logo as drawn, or its color in a circle when there is no logo. */
    .mark {
      display: flex;
      align-items: center;
      justify-content: center;
      width: var(--wact-comp-bracket-matchup-mark-size);
      height: var(--wact-comp-bracket-matchup-mark-size);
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
      box-shadow: inset 0 0 0 var(--wact-comp-bracket-matchup-swatch-ring-width)
        var(--wact-comp-bracket-matchup-swatch-ring-color);
    }

    .logo[hidden],
    .swatch[hidden] {
      display: none;
    }

    .name {
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      font-size: var(--wact-comp-bracket-matchup-label-size);
    }

    .score {
      min-width: 2ch;
      text-align: end;
      font-size: var(--wact-comp-bracket-matchup-label-size);
      font-variant-numeric: tabular-nums;
    }

    /* An unknown side: "TBD" or its source, from the leading edge, with no seed or score. */
    .row.unknown .name {
      grid-column: 1 / -1;
      color: var(--wact-comp-bracket-matchup-subtle-color);
    }

    .row.unknown .seed,
    .row.unknown .mark,
    .row.unknown .score {
      display: none;
    }

    .row.winner .name,
    .row.winner .score {
      font-weight: var(--wact-sys-typeface-weight-bold);
    }

    .row.loser .name,
    .row.loser .score {
      color: var(--wact-comp-bracket-matchup-subtle-color);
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
      #box {
        border-color: CanvasText;
      }

      .row + .row {
        border-top-color: CanvasText;
      }

      .row.loser .name,
      .row.loser .score,
      .row.unknown .name,
      .seed {
        color: GrayText;
      }

      :host(:focus-visible) #box {
        outline-color: Highlight;
      }

      /* Keep the team color: it identifies the team, as a logo does. */
      .swatch {
        forced-color-adjust: none;
        box-shadow: inset 0 0 0 var(--wact-comp-bracket-matchup-swatch-ring-width) CanvasText;
      }
    }
  </style>
  <div id="box" part="box" aria-hidden="true">
    <div id="away" class="row" part="row away">
      <span class="seed" part="seed"></span>
      <span class="mark" part="mark">
        <img class="logo" part="logo" alt="" hidden>
        <span class="swatch" part="swatch"></span>
      </span>
      <span class="name" part="name"></span>
      <span class="score" part="score"></span>
    </div>
    <div id="home" class="row" part="row home">
      <span class="seed" part="seed"></span>
      <span class="mark" part="mark">
        <img class="logo" part="logo" alt="" hidden>
        <span class="swatch" part="swatch"></span>
      </span>
      <span class="name" part="name"></span>
      <span class="score" part="score"></span>
    </div>
  </div>
  <span id="summary" class="visually-hidden"></span>
`;

export class WACTBracketMatchup extends HTMLElement {
  static readonly tagName = 'wact-bracket-matchup' as const;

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

    this.addEventListener('click', () => this.activate());
    this.addEventListener('keydown', (e) => this.onKeyDown(e));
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
      'bye',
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

  get bye(): boolean {
    return this.hasAttribute('bye');
  }

  set bye(value: boolean) {
    this.toggleAttribute('bye', value);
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

  /** True when the box opens its game: a team is known, and it is not a preview or a bye. */
  get interactive(): boolean {
    if (this.preview || this.bye) return false;
    return this._teams.away !== null || this._teams.home !== null;
  }

  /** What the box reads as, e.g. "1 Bears 27, 4 Vikings 20, final, Bears won". */
  get label(): string {
    const parts = SIDES.map((side) => this.sideLabel(side));
    const status = this.status;
    if (status === 'final') {
      const winner = this._matchup ? winnerOf(this._matchup) : null;
      const team = winner ? this._teams[winner] : null;
      parts.push(team ? `final, ${team.name} won` : 'final, tie');
    } else if (STATUS_TEXT[status]) {
      parts.push(STATUS_TEXT[status]);
    }
    return parts.join(', ');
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

  private el<T extends HTMLElement = HTMLElement>(id: string): T {
    return this.root.getElementById(id) as T;
  }

  private cell(side: Side, name: 'seed' | 'name' | 'score' | 'swatch'): HTMLElement {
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
    const box = this.el('box');
    const winner = this._matchup ? winnerOf(this._matchup) : null;
    const known = SIDES.filter((side) => this._teams[side] !== null);

    box.classList.toggle(
      'seeded',
      known.some((side) => this.seed(side) !== null),
    );
    box.classList.toggle('unknown', known.length === 0);
    box.classList.toggle('interactive', this.interactive);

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
      this.cell(side, 'score').textContent = score === null ? '' : String(score);
      this.renderMark(side);
    }

    this.el('summary').textContent = this.label;
    // Reflected for styling and for a containing bracket to follow; set by the box, not by users.
    this.setAttribute('status', this.status);
    this.syncRole();
    this.syncTooltips();
  }

  /** A link while interactive; otherwise no role, and the summary is read in place. */
  private syncRole(): void {
    if (this.bye) this.setAttribute('aria-hidden', 'true');
    else this.removeAttribute('aria-hidden');

    if (this.interactive) {
      this.setAttribute('role', 'link');
      this.setAttribute('tabindex', '0');
      this.setAttribute('aria-label', this.label);
    } else {
      this.removeAttribute('role');
      this.removeAttribute('tabindex');
      this.removeAttribute('aria-label');
    }
  }

  /** A tooltip with the full name, only on a name that is cut short. */
  private syncTooltips(): void {
    for (const side of SIDES) {
      const name = this.cell(side, 'name');
      if (name.scrollWidth > name.clientWidth) name.title = name.textContent ?? '';
      else name.removeAttribute('title');
    }
  }

  private onKeyDown(e: KeyboardEvent): void {
    // A link activates on Enter only.
    if (e.key !== 'Enter' || e.target !== this) return;
    e.preventDefault();
    this.activate();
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
      this._resizeObserver.observe(this.el('box'));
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

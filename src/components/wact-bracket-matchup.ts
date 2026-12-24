import {
  COLOR_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';
import type { FootballTeam, LeagueSeasonMatchup } from '@whatsacomputertho/fbsim-core/web';
import { gameStarted, winningSide } from './core-stand-ins.js';
import {
  VISUALLY_HIDDEN_CSS,
  plainCopy,
  ResizeWatch,
  titleIfTruncated,
  KeyActivation,
  emit,
  bool,
  reflect,
} from './shared.js';
import { applyMark, type TeamMark } from './wact-team-mark.js';
import { WACTElement } from './wact-element.js';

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

    /* The team's mark: its logo, or its color in a circle (wact-team-mark). */
    .mark {
      --wact-comp-team-mark-size: var(--wact-comp-bracket-matchup-mark-size);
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

    ${VISUALLY_HIDDEN_CSS}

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
    }
  </style>
  <div id="box" part="box" aria-hidden="true">
    <div id="away" class="row" part="row away">
      <span class="seed" part="seed"></span>
      <wact-team-mark class="mark" part="mark" exportparts="logo, swatch"></wact-team-mark>
      <span class="name" part="name"></span>
      <span class="score" part="score"></span>
    </div>
    <div id="home" class="row" part="row home">
      <span class="seed" part="seed"></span>
      <wact-team-mark class="mark" part="mark" exportparts="logo, swatch"></wact-team-mark>
      <span class="name" part="name"></span>
      <span class="score" part="score"></span>
    </div>
  </div>
  <span id="summary" class="visually-hidden"></span>
`;

/**
 * One game in a bracket: two rows of seed, mark, name and score.
 *
 * Properties (fbsim-core values, copied in):
 * - `matchup`: the `LeagueSeasonMatchup`; `null` for a game that does not exist yet.
 * - `awayTeam`, `homeTeam`: the teams (`FootballTeam`, as data or a core object); `null` while
 *   a side is not known ("TBD", or its placeholder).
 * - `awayMark`, `homeMark`: each team's logo and color (`TeamMark`), until fbsim-core's team
 *   holds them (doc/fbsim-core-requests.md, request 4). Without one the mark is an empty ring.
 *
 * Attributes: `away-seed`, `home-seed`, `away-conference`, `home-conference`,
 * `away-placeholder`, `home-placeholder`, `preview` (not interactive) and `bye` (keeps its
 * slot, draws nothing).
 *
 * Events (bubble, not composed): `matchup-open`, when an interactive box is activated.
 */
export class WACTBracketMatchup extends WACTElement {
  static readonly tagName = 'wact-bracket-matchup' as const;

  private _matchup: LeagueSeasonMatchup | null = null;
  private _teams: Record<Side, FootballTeam | null> = { away: null, home: null };
  private _marks: Record<Side, TeamMark | null> = { away: null, home: null };
  private readonly _resize = new ResizeWatch(() => this.syncTooltips());

  constructor() {
    super(template);

    this.addEventListener('click', () => this.activate());
    new KeyActivation(this, {
      target: (): HTMLElement => this,
      enabled: (): boolean => this.interactive,
      activate: (): void => this.activate(),
    });
  }

  static readonly observedAttributes = [
    'away-seed',
    'home-seed',
    'away-conference',
    'home-conference',
    'away-placeholder',
    'home-placeholder',
    'preview',
    'bye',
  ] as const;

  /** The core matchup; `null` for a game that does not exist yet. Reading returns a copy. */
  get matchup(): LeagueSeasonMatchup | null {
    return this._matchup ? plainCopy(this._matchup) : null;
  }

  set matchup(value: LeagueSeasonMatchup | null) {
    this._matchup = value ? plainCopy(value) : null;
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

  /** The away team's logo and color; `null` for an empty ring. Reading returns a copy. */
  get awayMark(): TeamMark | null {
    return this._marks.away ? { ...this._marks.away } : null;
  }

  set awayMark(value: TeamMark | null) {
    this._marks.away = value ? { ...value } : null;
    this.render();
  }

  /** The home team's logo and color; `null` for an empty ring. Reading returns a copy. */
  get homeMark(): TeamMark | null {
    return this._marks.home ? { ...this._marks.home } : null;
  }

  set homeMark(value: TeamMark | null) {
    this._marks.home = value ? { ...value } : null;
    this.render();
  }

  declare preview: boolean;
  declare bye: boolean;

  static {
    reflect(this, {
      preview: bool('preview'),
      bye: bool('bye'),
    });
  }

  /** The state of the game, from the core matchup. */
  get status(): Status {
    const matchup = this._matchup;
    if (!matchup) return this._teams.away && this._teams.home ? 'pending' : 'waiting';
    if (matchup.context.game_over) return 'final';
    return gameStarted(matchup.context) ? 'in-progress' : 'pending';
  }

  /** The team that won, once the game is final; `null` before that, or for a tie. A copy. */
  get winner(): FootballTeam | null {
    const side = this._matchup ? winningSide(this._matchup) : null;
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
      const winner = this._matchup ? winningSide(this._matchup) : null;
      const team = winner ? this._teams[winner] : null;
      parts.push(team ? `final, ${team.name} won` : 'final, tie');
    } else if (STATUS_TEXT[status]) {
      parts.push(STATUS_TEXT[status]);
    }
    return parts.join(', ');
  }

  private team(side: Side): FootballTeam | null {
    const team = this._teams[side];
    return team ? plainCopy(team) : null;
  }

  private setTeam(side: Side, value: FootballTeam | null): void {
    this._teams[side] = value ? plainCopy(value) : null;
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

  private cell(side: Side, name: 'seed' | 'name' | 'score' | 'mark'): HTMLElement {
    return this.el(side).querySelector(`.${name}`) as HTMLElement;
  }

  private render(): void {
    const box = this.el('box');
    const winner = this._matchup ? winningSide(this._matchup) : null;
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
      applyMark(this.cell(side, 'mark'), this._marks[side]);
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
    for (const side of SIDES) titleIfTruncated(this.cell(side, 'name'));
  }

  private activate(): void {
    if (!this.interactive) return;
    emit(this, 'matchup-open');
  }

  attributeChangedCallback(_name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    this.render();
  }

  connectedCallback(): void {
    this._resize.watch(this.el('box'));
    this.render();
    if (this._initialized) return;
    this._initialized = true;
    this.resolveReady();
  }

  disconnectedCallback(): void {
    this._resize.stop();
  }
}

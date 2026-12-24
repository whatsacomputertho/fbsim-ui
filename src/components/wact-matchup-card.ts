import {
  COLOR_CSS,
  LAYOUT_CSS,
  MOTION_CSS,
  SHAPE_CSS,
  SPACING_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';
import type { FootballTeam, LeagueSeasonMatchup } from '@whatsacomputertho/fbsim-core/web';
import type { WACTCard } from './wact-card.js';
import { gameStarted, winningSide } from './core-stand-ins.js';
import {
  CONTAINER_WIDTH,
  VISUALLY_HIDDEN_CSS,
  plainCopy,
  ResizeWatch,
  titleIfTruncated,
  emit,
  bool,
  reflect,
} from './shared.js';
import { applyMark, type TeamMark } from './wact-team-mark.js';
import { WACTElement } from './wact-element.js';
import { periodSpoken, periodText, quarterClock } from './game-clock.js';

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

      /* Typeface */
      --wact-comp-matchup-card-label-size:      var(--wact-sys-typeface-body-medium-size);
      --wact-comp-matchup-card-score-size:      var(--wact-sys-typeface-title-small-size);
      --wact-comp-matchup-card-status-size:     var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-matchup-card-label-color:     var(--wact-sys-color-on-surface);
      --wact-comp-matchup-card-subtle-color:    var(--wact-sys-color-on-surface-subtle);
      --wact-comp-matchup-card-status-color:    var(--wact-sys-color-on-surface-variant);
      --wact-comp-matchup-card-divider-color:   var(--wact-sys-color-outline);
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

    /* The team's mark: its logo, or its color in a circle (wact-team-mark). */
    .mark {
      --wact-comp-team-mark-size: var(--wact-comp-matchup-card-mark-size);
    }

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
    @container (max-width: ${CONTAINER_WIDTH.compact}px) {
      .score,
      #status {
        min-width: 0;
      }
    }

    ${VISUALLY_HIDDEN_CSS}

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
    }
  </style>
  <wact-card id="card" part="card" chevron>
    <div id="content" aria-hidden="true">
      <div id="rows">
        <div id="away" class="row" part="row away">
          <wact-team-mark class="mark" part="mark" exportparts="logo, swatch"></wact-team-mark>
          <span class="label"><span class="at" hidden>@</span><span class="seed" part="seed"></span><span class="name" part="name"></span></span>
          <span class="score" part="score"></span>
        </div>
        <div id="home" class="row" part="row home">
          <wact-team-mark class="mark" part="mark" exportparts="logo, swatch"></wact-team-mark>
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

/**
 * One game as a card: each team's mark, seed and name with its score, and the game's status.
 *
 * Properties (fbsim-core values, copied in):
 * - `matchup`: the `LeagueSeasonMatchup`; `null` for a game that does not exist yet.
 * - `awayTeam`, `homeTeam`: the teams (`FootballTeam`, as data or a core object); `null` while
 *   a side is not known ("TBD", or its placeholder).
 * - `awayMark`, `homeMark`: each team's logo and color (`TeamMark`), until fbsim-core's team
 *   holds them (doc/fbsim-core-requests.md, request 4). Without one the mark is an empty ring.
 *
 * Attributes: `away-seed`, `home-seed`, `away-conference`, `home-conference` (a tag after the
 * name), `away-placeholder`, `home-placeholder` (what an unknown side shows), `preview` (not
 * interactive).
 *
 * Events (bubble, not composed): `matchup-open`, when an interactive card is activated.
 */
export class WACTMatchupCard extends WACTElement {
  static readonly tagName = 'wact-matchup-card' as const;

  private _matchup: LeagueSeasonMatchup | null = null;
  private _teams: Record<Side, FootballTeam | null> = { away: null, home: null };
  private _marks: Record<Side, TeamMark | null> = { away: null, home: null };
  private readonly _resize = new ResizeWatch(() => this.syncTooltips());

  constructor() {
    super(template);
    this.card.addEventListener('card-activate', () => this.activate());
  }

  static readonly observedAttributes = [
    'away-seed',
    'home-seed',
    'away-conference',
    'home-conference',
    'away-placeholder',
    'home-placeholder',
    'preview',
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

  static {
    reflect(this, {
      preview: bool('preview'),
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

  /** The status column: "Pending", "Q3 6:42", "Final" or "Waiting". */
  private statusText(): string {
    const status = this.status;
    if (status !== 'in-progress' || !this._matchup) return STATUS_TEXT[status as 'pending'];
    const { context } = this._matchup;
    return `${periodText(context.quarter)} ${quarterClock(context)}`;
  }

  /** The status as read aloud: "pending", "quarter 3, 6:42 left", "final, Bears won". */
  private statusLabel(): string {
    const status = this.status;
    const matchup = this._matchup;
    if (status === 'final' && matchup) {
      const winner = winningSide(matchup);
      const team = winner ? this._teams[winner] : null;
      return team ? `final, ${team.name} won` : 'final, tie';
    }
    if (status === 'in-progress' && matchup) {
      const { context } = matchup;
      return `${periodSpoken(context.quarter)}, ${quarterClock(context)} left`;
    }
    return status;
  }

  private cell(side: Side, name: 'seed' | 'name' | 'score' | 'mark' | 'label'): HTMLElement {
    return this.el(side).querySelector(`.${name}`) as HTMLElement;
  }

  private render(): void {
    const winner = this._matchup ? winningSide(this._matchup) : null;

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
      applyMark(this.cell(side, 'mark'), this._marks[side]);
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
    for (const side of SIDES) titleIfTruncated(this.cell(side, 'label'));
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
    this._resize.watch(this.el('content'));
    this.render();
    if (this._initialized) return;
    this._initialized = true;
    this.resolveReady();
  }

  disconnectedCallback(): void {
    this._resize.stop();
  }
}

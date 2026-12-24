import { COLOR_CSS, LAYOUT_CSS, MOTION_CSS, SHAPE_CSS, SPACING_CSS } from '../styles/index.js';
import { safeImageUrl } from '../safe-url.js';
import type { GameContext } from '@whatsacomputertho/fbsim-core/web';
import { WACTElement } from './wact-element.js';
import { downText, periodText, quarterClock } from './game-clock.js';
import { nullableText, reflect } from './shared.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${LAYOUT_CSS}
    ${MOTION_CSS}
    ${SHAPE_CSS}
    ${SPACING_CSS}

    :host {
      display: block;
      font-family: var(--wact-sys-typeface-font-family);
      --wact-comp-scoreboard-container-color:         var(--wact-sys-color-surface-raised);
      --wact-comp-scoreboard-on-container-color:      var(--wact-sys-color-on-surface);
      --wact-comp-scoreboard-context-container-color: var(--wact-sys-color-surface-recessed);
      --wact-comp-scoreboard-on-context-color:        var(--wact-sys-color-on-surface-variant);
      --wact-comp-scoreboard-divider-color:           var(--wact-sys-color-outline-variant);
      --wact-comp-scoreboard-possession-color:        var(--wact-sys-color-tertiary);
      --wact-comp-scoreboard-status-color:            var(--wact-sys-color-tertiary-status);
      --wact-comp-scoreboard-container-shape:         var(--wact-sys-shape-corner-medium);
      --wact-comp-scoreboard-logo-size:               var(--wact-ref-layout-px-48);
      --wact-comp-scoreboard-icon-size:               var(--wact-ref-layout-px-32);
      --wact-comp-scoreboard-divider-width:           var(--wact-ref-layout-px-2);
      --wact-comp-scoreboard-accent-width:            var(--wact-ref-layout-px-4);
    }

    #scoreboard__wrapper {
      background-color: var(--wact-comp-scoreboard-container-color);
      color: var(--wact-comp-scoreboard-on-container-color);
      border-radius: var(--wact-comp-scoreboard-container-shape);
      overflow: hidden;
    }

    #scoreboard__teams {
      display: flex;
      justify-content: center;
      align-items: stretch;
    }

    .scoreboard__team {
      flex: 1;
      display: flex;
      align-items: center;
      padding: var(--wact-sys-spacing-md) var(--wact-sys-spacing-lg);
      gap: var(--wact-sys-spacing-md);
      border-left: var(--wact-comp-scoreboard-accent-width) solid var(--wact-sys-color-transparent);
      transition: border-color var(--wact-sys-motion-duration-short2) var(--wact-sys-motion-easing-standard);
    }

    .scoreboard__team--home {
      justify-content: flex-start;
    }

    .scoreboard__team--away {
      justify-content: flex-end;
      flex-direction: row-reverse;
      border-left: none;
      border-right: var(--wact-comp-scoreboard-accent-width) solid var(--wact-sys-color-transparent);
    }

    .scoreboard__team--possession {
      border-color: var(--wact-comp-scoreboard-possession-color);
    }

    .scoreboard__team-logo {
      width: var(--wact-comp-scoreboard-logo-size);
      height: var(--wact-comp-scoreboard-logo-size);
      object-fit: contain;
      border-radius: var(--wact-sys-shape-corner-extra-small);
    }

    .scoreboard__team-name {
      font-size: var(--wact-sys-typeface-body-large-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
    }

    .scoreboard__team-score {
      font-size: var(--wact-sys-typeface-display-small-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      margin-left: auto;
      transition: color var(--wact-sys-motion-duration-medium1) var(--wact-sys-motion-easing-standard), text-shadow var(--wact-sys-motion-duration-medium1) var(--wact-sys-motion-easing-standard);
    }

    .scoreboard__team--away .scoreboard__team-score {
      margin-left: 0;
      margin-right: auto;
    }

    .scoreboard__team-score--flash {
      color: var(--wact-comp-scoreboard-possession-color);
      text-shadow: 0 0 8px var(--wact-comp-scoreboard-possession-color);
    }

    #scoreboard__divider {
      width: var(--wact-comp-scoreboard-divider-width);
      background-color: var(--wact-comp-scoreboard-divider-color);
      align-self: stretch;
    }

    #scoreboard__context {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: var(--wact-sys-spacing-lg);
      padding: var(--wact-sys-spacing-sm) var(--wact-sys-spacing-lg);
      background-color: var(--wact-comp-scoreboard-context-container-color);
      font-size: var(--wact-sys-typeface-body-medium-size);
      color: var(--wact-comp-scoreboard-on-context-color);
      border-top: 1px solid var(--wact-comp-scoreboard-divider-color);
    }

    .scoreboard__context-item {
      white-space: nowrap;
      transition: opacity var(--wact-sys-motion-duration-short1) var(--wact-sys-motion-easing-standard);
    }

    #scoreboard__status {
      font-weight: var(--wact-sys-typeface-weight-bold);
      color: var(--wact-comp-scoreboard-status-color);
    }

    @media only screen and (max-width: 600px) {
      .scoreboard__team {
        padding: var(--wact-sys-spacing-sm) var(--wact-sys-spacing-md);
        gap: var(--wact-sys-spacing-sm);
      }

      .scoreboard__team-logo {
        width: var(--wact-comp-scoreboard-icon-size);
        height: var(--wact-comp-scoreboard-icon-size);
      }

      .scoreboard__team-name {
        font-size: var(--wact-sys-typeface-body-medium-size);
      }

      .scoreboard__team-score {
        font-size: var(--wact-sys-typeface-title-medium-size);
      }

      #scoreboard__context {
        gap: var(--wact-sys-spacing-sm);
        font-size: var(--wact-sys-typeface-body-small-size);
        flex-wrap: wrap;
      }
    }
    .scoreboard__context-item[hidden] {
      display: none;
    }
  </style>
  <div id="scoreboard__wrapper">
    <div id="scoreboard__teams">
      <div id="scoreboard__home" class="scoreboard__team scoreboard__team--home">
        <img id="scoreboard__home-logo" class="scoreboard__team-logo" src="" alt="">
        <span id="scoreboard__home-name" class="scoreboard__team-name">HOME</span>
        <span id="scoreboard__home-score" class="scoreboard__team-score">0</span>
      </div>
      <div id="scoreboard__divider"></div>
      <div id="scoreboard__away" class="scoreboard__team scoreboard__team--away">
        <img id="scoreboard__away-logo" class="scoreboard__team-logo" src="" alt="">
        <span id="scoreboard__away-name" class="scoreboard__team-name">AWAY</span>
        <span id="scoreboard__away-score" class="scoreboard__team-score">0</span>
      </div>
    </div>
    <div id="scoreboard__context">
      <span id="scoreboard__quarter" class="scoreboard__context-item"></span>
      <span id="scoreboard__clock" class="scoreboard__context-item"></span>
      <span id="scoreboard__yard-line" class="scoreboard__context-item"></span>
      <span id="scoreboard__down-distance" class="scoreboard__context-item"></span>
      <span id="scoreboard__status" class="scoreboard__context-item"></span>
    </div>
  </div>
`;

/**
 * The live score bar above the field: each team's logo, short name and score, then the period,
 * clock, ball position, down and distance, and a status line ("Pregame", "Final").
 *
 * Attributes: `home-team`, `away-team` (short names), `home-logo`, `away-logo`, `status`.
 * Property: `context`, the fbsim-core `GameContext` of the moment shown. The scores, period,
 * clock, down and distance, ball position, possession and direction all come from it, so the
 * scoreboard follows a game by being given each new context. A score that changes flashes.
 */
export class WACTScoreboard extends WACTElement {
  static readonly tagName = 'wact-scoreboard' as const;
  static readonly observedAttributes = [
    'home-team',
    'home-logo',
    'away-team',
    'away-logo',
    'status',
  ] as const;

  private _context: GameContext | null = null;

  constructor() {
    super(template);
  }

  declare homeTeam: string | null;
  declare homeLogo: string | null;
  declare awayTeam: string | null;
  declare awayLogo: string | null;

  static {
    reflect(this, {
      homeTeam: nullableText('home-team'),
      homeLogo: nullableText('home-logo'),
      awayTeam: nullableText('away-team'),
      awayLogo: nullableText('away-logo'),
    });
  }

  /** The game state shown, as fbsim-core gives it; `null` shows 0–0 and no game details. */
  get context(): GameContext | null {
    return this._context;
  }

  set context(value: GameContext | null) {
    const previous = this._context;
    this._context = value ? { ...value } : null;
    this.renderScores(previous);
    this.renderContextBar();
  }

  private renderScores(previous: GameContext | null): void {
    const context = this._context;
    this.setScore('home', context?.home_score ?? 0, previous?.home_score);
    this.setScore('away', context?.away_score ?? 0, previous?.away_score);
    const homeHasBall = context?.home_possession === true;
    const awayHasBall = context !== null && !context.home_possession;
    this.el('scoreboard__home').classList.toggle('scoreboard__team--possession', homeHasBall);
    this.el('scoreboard__away').classList.toggle('scoreboard__team--possession', awayHasBall);
  }

  private setScore(side: 'home' | 'away', score: number, previous: number | undefined): void {
    const scoreEl = this.el(`scoreboard__${side}-score`);
    scoreEl.textContent = String(score);
    if (previous !== undefined && previous !== score) this.flashScore(scoreEl);
  }

  private renderContextBar(): void {
    const context = this._context;
    this.el('scoreboard__quarter').textContent = context ? periodText(context.quarter) : '';
    this.el('scoreboard__clock').textContent = context ? quarterClock(context) : '';
    // Down and distance (and so the ball's spot) only mean something during a down.
    const inDown = context !== null && context.down > 0;
    const yardLine = this.el('scoreboard__yard-line');
    const downDistance = this.el('scoreboard__down-distance');
    yardLine.hidden = !inDown;
    downDistance.hidden = !inDown;
    yardLine.textContent = inDown ? this.ballOn(context) : '';
    downDistance.textContent = inDown ? `${downText(context.down)} & ${context.distance}` : '';
  }

  /** "Ball on CHI 35": the side of the field the ball is on, named by whose end zone it is. */
  private ballOn(context: GameContext): string {
    const yardLine = context.yard_line;
    if (yardLine === 50) return 'Ball on 50';
    // Yard 0 is the end zone of the team that attacks toward yard 100.
    const homeTeam = this.homeTeam ?? 'HOME';
    const awayTeam = this.awayTeam ?? 'AWAY';
    const nearZeroTeam = context.home_positive_direction ? homeTeam : awayTeam;
    const nearHundredTeam = context.home_positive_direction ? awayTeam : homeTeam;
    return yardLine < 50
      ? `Ball on ${nearZeroTeam} ${yardLine}`
      : `Ball on ${nearHundredTeam} ${100 - yardLine}`;
  }

  private flashScore(scoreEl: HTMLElement): void {
    scoreEl.classList.add('scoreboard__team-score--flash');
    setTimeout(() => {
      scoreEl.classList.remove('scoreboard__team-score--flash');
    }, 300);
  }

  attributeChangedCallback(
    attribute: (typeof WACTScoreboard.observedAttributes)[number],
    _previousValue: string | null,
    newValue: string | null,
  ): void {
    switch (attribute) {
      case 'home-team':
      case 'away-team': {
        const side = attribute === 'home-team' ? 'home' : 'away';
        this.el(`scoreboard__${side}-name`).textContent = newValue ?? '';
        // The ball's spot is named by team.
        this.renderContextBar();
        break;
      }
      case 'home-logo':
        this.el<HTMLImageElement>('scoreboard__home-logo').src = safeImageUrl(newValue);
        break;
      case 'away-logo':
        this.el<HTMLImageElement>('scoreboard__away-logo').src = safeImageUrl(newValue);
        break;
      case 'status':
        this.el('scoreboard__status').textContent = newValue ?? '';
        break;
    }
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    this.renderContextBar();
    this.resolveReady();
  }
}

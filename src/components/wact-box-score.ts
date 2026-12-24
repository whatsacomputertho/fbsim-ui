import {
  COLOR_CSS,
  ELEVATION_CSS,
  LAYOUT_CSS,
  SPACING_CSS,
  TYPEFACE_CSS,
} from '../styles/index.js';
import { safeImageUrl } from '../safe-url.js';
import { WACTElement } from './wact-element.js';
import { nullableText, reflect } from './shared.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${ELEVATION_CSS}
    ${LAYOUT_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    :host {
      /* Color palette */
      --wact-comp-box-score-overlay-color:      var(--wact-sys-color-overlay);
      --wact-comp-box-score-outline-color:      var(--wact-sys-color-outline-variant);
      --wact-comp-box-score-on-overlay-color:   var(--wact-sys-color-on-image-overlay);
      --wact-comp-box-score-win-overlay-color:  var(--wact-sys-color-win-overlay);
      --wact-comp-box-score-win-outline-color:  var(--wact-sys-color-win-outline);
      --wact-comp-box-score-lose-overlay-color: var(--wact-sys-color-lose-overlay);
      --wact-comp-box-score-lose-outline-color: var(--wact-sys-color-lose-outline);
      --wact-comp-box-score-tie-overlay-color:  var(--wact-sys-color-tie-overlay);
      --wact-comp-box-score-tie-outline-color:  var(--wact-sys-color-tie-outline);

      /* Layout */
      --wact-comp-box-score-size:               var(--wact-ref-layout-fit-container);
      --wact-comp-box-score-panel-height:       var(--wact-sys-layout-banner-large-height);
      --wact-comp-box-score-panel-min-height:   var(--wact-sys-typeface-display-large-size);
      --wact-comp-box-score-panel-max-height:   var(--wact-sys-layout-banner-large-max-height);
      --wact-comp-box-score-text-margin:        var(--wact-ref-spacing-md);
      --wact-comp-box-score-accent-width:       var(--wact-sys-spacing-lg);

      /* Typeface */
      --wact-comp-box-score-font-size:          var(--wact-sys-typeface-display-medium-size);

      /* Elevation */
      --wact-comp-box-score-z-index-logo:       var(--wact-sys-layer-neg-1);
    }

    #box-score__wrapper {
      display: flex;
    }

    #box-score__home-wrapper, #box-score__away-wrapper {
      position:         relative;
      width:            var(--wact-comp-box-score-size);
      height:           var(--wact-comp-box-score-panel-height);
      min-height:       var(--wact-comp-box-score-panel-min-height);
      max-height:       var(--wact-comp-box-score-panel-max-height);
      background-color: var(--wact-comp-box-score-overlay-color);
    }

    #box-score__home-logo, #box-score__away-logo {
      position:   absolute;
      object-fit: cover;
      width:      var(--wact-comp-box-score-size);
      height:     var(--wact-comp-box-score-size);
      z-index:    var(--wact-comp-box-score-z-index-logo);
    }

    #box-score__home-score-wrapper, #box-score__away-score-wrapper {
      display:            flex;
      justify-content:    center;
      align-items:        center;
      width:              var(--wact-comp-box-score-size);
      height:             var(--wact-comp-box-score-size);
      border-style:       solid;
      border-color:       var(--wact-comp-box-score-outline-color);
      box-sizing:         border-box;
      -moz-box-sizing:    border-box;
      -webkit-box-sizing: border-box;
    }

    #box-score__home-score-wrapper {
      border-width: 0 0 0 var(--wact-comp-box-score-accent-width);
    }

    :host([winner='home']) #box-score__home-wrapper,
    :host([winner='away']) #box-score__away-wrapper {
      background-color: var(--wact-comp-box-score-win-overlay-color);
    }

    :host([winner='home']) #box-score__home-score-wrapper,
    :host([winner='away']) #box-score__away-score-wrapper {
      border-color: var(--wact-comp-box-score-win-outline-color);
    }

    :host([winner='away']) #box-score__home-wrapper,
    :host([winner='home']) #box-score__away-wrapper {
      background-color: var(--wact-comp-box-score-lose-overlay-color);
    }

    :host([winner='away']) #box-score__home-score-wrapper,
    :host([winner='home']) #box-score__away-score-wrapper {
      border-color: var(--wact-comp-box-score-lose-outline-color);
    }

    :host([winner='tie']) :is(#box-score__home-wrapper, #box-score__away-wrapper) {
      background-color: var(--wact-comp-box-score-tie-overlay-color);
    }

    :host([winner='tie']) :is(#box-score__home-score-wrapper, #box-score__away-score-wrapper) {
      border-color: var(--wact-comp-box-score-tie-outline-color);
    }

    #box-score__away-score-wrapper {
      border-width: 0 var(--wact-comp-box-score-accent-width) 0 0;
    }

    #box-score__home-team, #box-score__away-team {
      color:        var(--wact-comp-box-score-on-overlay-color);
      font-size:    var(--wact-comp-box-score-font-size);
      margin:       0;
      margin-left:  var(--wact-comp-box-score-text-margin);
      margin-right: var(--wact-comp-box-score-text-margin);
    }

    #box-score__home-score, #box-score__away-score {
      color:        var(--wact-comp-box-score-on-overlay-color);
      font-size:    var(--wact-comp-box-score-font-size);
      margin:       0;
      margin-left:  var(--wact-comp-box-score-text-margin);
      margin-right: var(--wact-comp-box-score-text-margin);
    }

    @media only screen and (max-width: 600px) {
      #box-score__wrapper {
        display: block;
      }

      #box-score__away-score-wrapper {
        border-width: 0 0 0 var(--wact-comp-box-score-accent-width);
      }
    }
  </style>
  <div id="box-score__wrapper" class="box-score__wrapper">
    <div id="box-score__home-wrapper" class="box-score__home-wrapper">
      <img id="box-score__home-logo" class="box-score__home-logo" src="https://official-flc.com/img/default-club-picture.png">
      <div id="box-score__home-score-wrapper" class="box-score__home-score-wrapper">
        <p id="box-score__home-team" class="box-score__home-team">Home Team</p>
        <p id="box-score__home-score" class="box-score__home-score">0</p>
      </div>
    </div>
    <div id="box-score__away-wrapper" class="box-score__away-wrapper">
      <img id="box-score__away-logo" class="box-score__away-logo" src="https://official-flc.com/img/default-club-picture.png">
      <div id="box-score__away-score-wrapper" class="box-score__away-score-wrapper">
        <p id="box-score__away-team" class="box-score__away-team">Away Team</p>
        <p id="box-score__away-score" class="box-score__away-score">0</p>
      </div>
    </div>
  </div>
`;

/** The two scores a box score shows; a `SimResult` or a `GameContext` can be passed as it is. */
export interface BoxScoreScore {
  home_score: number;
  away_score: number;
}

/**
 * A final score: each team's logo, name and score, the winner's panel green and the loser's
 * red (grey both for a tie).
 *
 * Attributes: `home-team`, `away-team`, `home-logo`, `away-logo`. Property: `score`
 * (`{ home_score, away_score }`, as a `SimResult` or fbsim-core `GameContext` holds them), or
 * `null` for no score yet. The host reflects the outcome as `winner="home" | "away" | "tie"`,
 * which the panel colors follow.
 */
export class WACTBoxScore extends WACTElement {
  static readonly tagName = 'wact-box-score' as const;
  static readonly observedAttributes = [
    'home-team',
    'home-logo',
    'away-team',
    'away-logo',
  ] as const;

  private _score: BoxScoreScore | null = null;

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

  get score(): BoxScoreScore | null {
    return this._score;
  }

  set score(value: BoxScoreScore | null) {
    this._score = value ? { home_score: value.home_score, away_score: value.away_score } : null;
    this.renderScore();
  }

  /** The side that won, `tie`, or null without a score. */
  get winner(): 'home' | 'away' | 'tie' | null {
    const score = this._score;
    if (!score) return null;
    if (score.home_score === score.away_score) return 'tie';
    return score.home_score > score.away_score ? 'home' : 'away';
  }

  private renderScore(): void {
    this.el('box-score__home-score').textContent = String(this._score?.home_score ?? 0);
    this.el('box-score__away-score').textContent = String(this._score?.away_score ?? 0);
    const winner = this.winner;
    if (winner) this.setAttribute('winner', winner);
    else this.removeAttribute('winner');
  }

  attributeChangedCallback(
    attribute: (typeof WACTBoxScore.observedAttributes)[number],
    _previousValue: string | null,
    newValue: string | null,
  ): void {
    switch (attribute) {
      case 'home-team':
        this.el('box-score__home-team').textContent = newValue ?? '';
        break;
      case 'away-team':
        this.el('box-score__away-team').textContent = newValue ?? '';
        break;
      case 'home-logo':
        this.el('box-score__home-logo').setAttribute('src', safeImageUrl(newValue));
        break;
      case 'away-logo':
        this.el('box-score__away-logo').setAttribute('src', safeImageUrl(newValue));
        break;
    }
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    this.renderScore();
    this.resolveReady();
  }
}

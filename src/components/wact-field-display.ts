import type { Play, GameContext } from '../services/types.js';
import { COLOR_CSS, LAYOUT_CSS, MOTION_CSS, SHAPE_CSS, TYPEFACE_CSS } from '../styles/index.js';
import { WACTElement } from './wact-element.js';

/** One end zone's label (a team's short name) and color. */
export interface FieldEndzone {
  label: string;
  color: string;
}

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${LAYOUT_CSS}
    ${MOTION_CSS}
    ${SHAPE_CSS}
    ${TYPEFACE_CSS}

    :host {
      display: block;
      font-family: var(--wact-sys-typeface-font-family);
      --wact-comp-field-display-surface-color:          var(--wact-sys-color-field);
      --wact-comp-field-display-outline-color:          var(--wact-sys-color-outline-field);
      --wact-comp-field-display-first-down-color:       var(--wact-sys-color-tertiary);
      --wact-comp-field-display-container-shape:        var(--wact-sys-shape-corner-medium);
      --wact-comp-field-display-on-field-color:         var(--wact-sys-color-on-field);
      --wact-comp-field-display-field-line-color:       var(--wact-sys-color-field-line);
      --wact-comp-field-display-field-label-color:      var(--wact-sys-color-field-label);
      --wact-comp-field-display-ball-color:             var(--wact-sys-color-ball);
      --wact-comp-field-display-ball-outline-color:     var(--wact-sys-color-on-ball);
      --wact-comp-field-display-end-zone-width:         8%;
      --wact-comp-field-display-field-left:             8%;
      --wact-comp-field-display-field-width:            84%;
      --wact-comp-field-display-hash-width:             var(--wact-ref-layout-px-1);
      --wact-comp-field-display-line-width:             var(--wact-ref-layout-px-2);
      --wact-comp-field-display-ball-size:              var(--wact-ref-layout-px-8);
      --wact-comp-field-display-ball-height:            70%;
      --wact-comp-field-display-ball-radius:            var(--wact-sys-shape-corner-micro);
      --wact-comp-field-display-label-font-size:        var(--wact-sys-typeface-title-medium-size);
      --wact-comp-field-display-layer-play:             var(--wact-sys-layer-2);
      --wact-comp-field-display-layer-first-down-line:  var(--wact-sys-layer-3);
      --wact-comp-field-display-layer-ball:             var(--wact-sys-layer-4);
      --wact-comp-field-display-layer-ball-emoji:       var(--wact-sys-layer-5);
    }

    #field__wrapper {
      position: relative;
      width: var(--wact-ref-layout-fit-container);
      height: var(--wact-sys-layout-field-height);
      min-height: var(--wact-sys-layout-field-min-height);
      background-color: var(--wact-comp-field-display-surface-color);
      border-radius: var(--wact-comp-field-display-container-shape);
      overflow: hidden;
      border: 2px solid var(--wact-comp-field-display-outline-color);
    }

    #field__endzone-home {
      position: absolute;
      left: 0;
      top: 0;
      width: var(--wact-comp-field-display-end-zone-width);
      height: var(--wact-ref-layout-fit-container);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: var(--wact-sys-typeface-label-small-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      color: var(--wact-comp-field-display-on-field-color);
      writing-mode: vertical-lr;
      text-orientation: mixed;
    }

    #field__endzone-away {
      position: absolute;
      right: 0;
      top: 0;
      width: var(--wact-comp-field-display-end-zone-width);
      height: var(--wact-ref-layout-fit-container);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: var(--wact-sys-typeface-label-small-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      color: var(--wact-comp-field-display-on-field-color);
      writing-mode: vertical-lr;
      text-orientation: mixed;
    }

    #field__playing-area {
      position: absolute;
      left: var(--wact-comp-field-display-field-left);
      top: 0;
      width: var(--wact-comp-field-display-field-width);
      height: var(--wact-ref-layout-fit-container);
    }

    .field__yard-line {
      position: absolute;
      top: 0;
      width: var(--wact-comp-field-display-hash-width);
      height: var(--wact-ref-layout-fit-container);
      background-color: var(--wact-comp-field-display-field-line-color);
    }

    .field__yard-label {
      position: absolute;
      bottom: 2px;
      font-size: var(--wact-sys-typeface-label-small-size);
      color: var(--wact-comp-field-display-field-label-color);
      transform: translateX(-50%);
    }

    #field__first-down-line {
      position: absolute;
      top: 0;
      width: var(--wact-comp-field-display-line-width);
      height: var(--wact-ref-layout-fit-container);
      background-color: var(--wact-comp-field-display-first-down-color);
      z-index: var(--wact-comp-field-display-layer-first-down-line);
      transition: left var(--wact-sys-motion-duration-medium1) var(--wact-sys-motion-easing-standard);
    }

    [hidden] {
      display: none !important;
    }

    #field__ball-marker {
      position: absolute;
      width: var(--wact-comp-field-display-ball-size);
      height: var(--wact-comp-field-display-ball-size);
      background-color: var(--wact-comp-field-display-ball-color);
      border: 2px solid var(--wact-comp-field-display-ball-outline-color);
      border-radius: var(--wact-sys-shape-corner-full);
      top: 50%;
      transform: translate(-50%, -50%);
      z-index: var(--wact-comp-field-display-layer-ball-emoji);
      transition: left var(--wact-sys-motion-duration-medium1) var(--wact-sys-motion-easing-standard);
    }

    #field__drive-overlay {
      position: absolute;
      top: 0;
      left: 0;
      width: var(--wact-ref-layout-fit-container);
      height: var(--wact-ref-layout-fit-container);
      z-index: var(--wact-comp-field-display-layer-play);
    }

    .field__play-rect {
      position: absolute;
      top: 15%;
      height: var(--wact-comp-field-display-ball-height);
      opacity: 0.5;
      border-radius: var(--wact-comp-field-display-ball-radius);
      transition: opacity var(--wact-sys-motion-duration-short2) var(--wact-sys-motion-easing-standard);
    }

    @keyframes endzoneFlash {
      0%, 100% { opacity: 0; }
      25%, 75% { opacity: 0.6; }
    }

    @keyframes textOverlay {
      0% { opacity: 0; transform: translate(-50%, -50%) scale(0.8); }
      20% { opacity: 1; transform: translate(-50%, -50%) scale(1.1); }
      80% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      100% { opacity: 0; transform: translate(-50%, -50%) scale(1); }
    }

    @keyframes fadeOutRects {
      from { opacity: 0.5; }
      to { opacity: 0; }
    }

    #field__animation-overlay {
      position: absolute;
      top: 0;
      left: 0;
      width: var(--wact-ref-layout-fit-container);
      height: var(--wact-ref-layout-fit-container);
      z-index: var(--wact-comp-field-display-layer-ball);
      pointer-events: none;
    }

    /* A caption that stays (a final game's "FINAL"), unlike the play overlays that fade. */
    #field__caption {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      z-index: var(--wact-comp-field-display-layer-ball-emoji);
      pointer-events: none;
      font-size: var(--wact-comp-field-display-label-font-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      color: var(--wact-comp-field-display-on-field-color);
      text-shadow: 0 2px 4px rgba(0, 0, 0, 0.8);
      white-space: nowrap;
    }

    #field__text-overlay {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      z-index: var(--wact-comp-field-display-layer-ball-emoji);
      pointer-events: none;
      font-size: var(--wact-comp-field-display-label-font-size);
      font-weight: var(--wact-sys-typeface-weight-bold);
      text-shadow: 0 2px 4px rgba(0, 0, 0, 0.8);
      white-space: nowrap;
      opacity: 0;
    }

    .field__endzone-flash {
      position: absolute;
      top: 0;
      height: var(--wact-ref-layout-fit-container);
      animation: endzoneFlash 1.2s ease forwards;
    }

    .field__endzone-flash--home {
      left: 0;
      width: var(--wact-comp-field-display-end-zone-width);
    }

    .field__endzone-flash--away {
      right: 0;
      width: var(--wact-comp-field-display-end-zone-width);
    }

    .field__drive-fade-out {
      animation: fadeOutRects 400ms ease forwards;
    }
  </style>
  <div id="field__wrapper">
    <div id="field__endzone-home">HOME</div>
    <div id="field__playing-area">
      <div id="field__drive-overlay"></div>
      <div id="field__first-down-line" hidden></div>
      <div id="field__ball-marker" hidden></div>
    </div>
    <div id="field__endzone-away">AWAY</div>
    <div id="field__animation-overlay"></div>
    <div id="field__text-overlay"></div>
    <div id="field__caption" hidden></div>
  </div>
`;

export class WACTFieldDisplay extends WACTElement {
  static readonly tagName = 'wact-field-display' as const;

  constructor() {
    super(template);
    this.renderYardLines();
  }

  static readonly observedAttributes = ['home-color', 'away-color', 'caption'] as const;

  private yardLineToPercent(yardLine: number): number {
    return (yardLine / 100) * 100;
  }

  private renderYardLines(): void {
    const playingArea = this.el<HTMLDivElement>('field__playing-area');
    const yardNumbers = [10, 20, 30, 40, 50, 40, 30, 20, 10];

    for (let i = 1; i <= 9; i++) {
      const percent = (i / 10) * 100;

      const line = document.createElement('div');
      line.className = 'field__yard-line';
      line.style.left = `${percent}%`;
      playingArea.appendChild(line);

      const label = document.createElement('div');
      label.className = 'field__yard-label';
      label.style.left = `${percent}%`;
      label.textContent = String(yardNumbers[i - 1]);
      playingArea.appendChild(label);
    }
  }

  setDrive(plays: Play[], context: GameContext): void {
    const overlay = this.el<HTMLDivElement>('field__drive-overlay');
    overlay.replaceChildren();

    const homeColor = this.getAttribute('home-color') ?? '#1a5276';
    const awayColor = this.getAttribute('away-color') ?? '#922b21';

    const resetTypes = new Set(['Kickoff', 'Punt', 'BetweenPlay', 'FieldGoal', 'ExtraPoint']);

    // Determine offense color from the drive's first scrimmage play, not from
    // the post-play context which may already reflect flipped possession after
    // a punt/kickoff.
    const firstScrimmagePlay = plays.find((p) => !resetTypes.has(p.result.type));
    const driveHomePossession = firstScrimmagePlay
      ? firstScrimmagePlay.context.home_possession
      : context.home_possession;
    const offenseColor = driveHomePossession ? homeColor : awayColor;

    const currentDirection = context.home_positive_direction;

    for (let i = 0; i < plays.length; i++) {
      const play = plays[i];
      if (resetTypes.has(play.result.type)) continue;

      // Use the next play in the *unfiltered* array for endYard so that
      // when a reset-type play follows (e.g. Punt), we get the pre-punt
      // yard line (= correct end of this play) instead of context.yard_line
      // which reflects the post-punt position.
      const nextPlay = i < plays.length - 1 ? plays[i + 1] : null;

      // Mirror each yard line independently based on whether its source's
      // direction matches the current field direction.
      let startYard = play.context.yard_line;
      if (play.context.home_positive_direction !== currentDirection) {
        startYard = 100 - startYard;
      }

      let endYard: number;
      if (nextPlay) {
        endYard = nextPlay.context.yard_line;
        if (nextPlay.context.home_positive_direction !== currentDirection) {
          endYard = 100 - endYard;
        }
      } else {
        // context is always in the current direction
        endYard = context.yard_line;
      }

      if (startYard === endYard) continue;

      const isTurnover = play.result_computed.turnover;
      const isLoss = play.result_computed.net_yards < 0;
      const color = isTurnover || isLoss ? '#cc0000' : offenseColor;

      const startPct = this.yardLineToPercent(startYard);
      const endPct = this.yardLineToPercent(endYard);
      const leftPct = Math.min(startPct, endPct);
      const widthPct = Math.abs(endPct - startPct);

      if (widthPct > 0) {
        const rect = document.createElement('div');
        rect.className = 'field__play-rect';
        rect.style.left = `${leftPct}%`;
        rect.style.width = `${Math.max(widthPct, 0.5)}%`;
        rect.style.backgroundColor = color;
        overlay.appendChild(rect);
      }
    }
  }

  updateMarkers(context: GameContext): void {
    this.setBallPosition(context.yard_line, context.home_positive_direction);

    const firstDownLine = this.el<HTMLDivElement>('field__first-down-line');
    if (
      !context.next_play_kickoff &&
      !context.game_over &&
      !context.end_of_half &&
      !context.next_play_extra_point
    ) {
      const firstDownYard =
        context.yard_line +
        (context.home_positive_direction === context.home_possession
          ? context.distance
          : -context.distance);
      this.setFirstDownLine(firstDownYard);
    } else {
      firstDownLine.hidden = true;
    }
  }

  setBallPosition(yardLine: number, _homePositiveDirection: boolean): void {
    const marker = this.el<HTMLDivElement>('field__ball-marker');
    marker.style.left = `${this.yardLineToPercent(yardLine)}%`;
    marker.hidden = false;
  }

  setFirstDownLine(yardLine: number): void {
    const line = this.el<HTMLDivElement>('field__first-down-line');
    if (yardLine <= 0 || yardLine >= 100) {
      line.hidden = true;
      return;
    }
    line.style.left = `${this.yardLineToPercent(yardLine)}%`;
    line.hidden = false;
  }

  showAnimation(
    type: string,
    details: {
      possession?: boolean;
      yardLine?: number;
      fromYard?: number;
      toYard?: number;
      type?: string;
    },
  ): void {
    const homeColor = this.getAttribute('home-color') ?? '#1a5276';
    const awayColor = this.getAttribute('away-color') ?? '#922b21';

    switch (type) {
      case 'touchdown': {
        const isHome = details.possession ?? true;
        const color = isHome ? homeColor : awayColor;
        this.flashEndzone(isHome ? 'away' : 'home', color, 1200);
        this.showTextOverlay('TOUCHDOWN!', '#ffd700', 1200);
        break;
      }
      case 'field-goal-made':
        this.showTextOverlay('Field goal GOOD!', '#00cc44', 1000);
        break;
      case 'field-goal-missed':
        this.showTextOverlay('Field goal NO GOOD!', '#cc4444', 1000);
        break;
      case 'punt':
        this.showTextOverlay('Punt', '#cc4444', 800);
        break;
      case 'extra-point-made':
        this.showTextOverlay('Extra Point GOOD!', '#00cc44', 800);
        break;
      case 'extra-point-missed':
        this.showTextOverlay('Extra Point NO GOOD!', '#cc4444', 800);
        break;
      case 'safety': {
        const safetyIsHome = details.possession ?? true;
        const safetyColor = safetyIsHome ? homeColor : awayColor;
        this.flashEndzone(safetyIsHome ? 'home' : 'away', safetyColor, 1200);
        this.showTextOverlay('SAFETY!', '#ffd700', 1200);
        break;
      }
      case 'turnover': {
        const label = details.type === 'Interception' ? 'INTERCEPTION' : 'FUMBLE';
        this.showTextOverlay(label, '#cc4444', 1000);
        break;
      }
    }
  }

  showTextOverlay(text: string, color: string, duration: number): void {
    const overlay = this.el<HTMLDivElement>('field__text-overlay');
    overlay.textContent = text;
    overlay.style.color = color;
    overlay.style.animation = 'none';
    // Force reflow
    void overlay.offsetWidth;
    overlay.style.animation = `textOverlay ${duration}ms ease forwards`;
  }

  flashEndzone(side: 'home' | 'away', color: string, duration: number): void {
    const animOverlay = this.el<HTMLDivElement>('field__animation-overlay');
    const flash = document.createElement('div');
    flash.className = `field__endzone-flash field__endzone-flash--${side}`;
    flash.style.backgroundColor = color;
    flash.style.animationDuration = `${duration}ms`;
    animOverlay.appendChild(flash);
    setTimeout(() => flash.remove(), duration);
  }

  fadeOutDrive(callback?: () => void): void {
    const overlay = this.el<HTMLDivElement>('field__drive-overlay');
    const rects = overlay.querySelectorAll('.field__play-rect');
    if (rects.length === 0) {
      callback?.();
      return;
    }
    for (const rect of rects) {
      rect.classList.add('field__drive-fade-out');
    }
    setTimeout(() => {
      overlay.replaceChildren();
      callback?.();
    }, 400);
  }

  clearAnimations(): void {
    const textOverlay = this.el<HTMLDivElement>('field__text-overlay');
    textOverlay.style.animation = 'none';
    textOverlay.textContent = '';

    const animOverlay = this.el<HTMLDivElement>('field__animation-overlay');
    animOverlay.replaceChildren();
  }

  clear(): void {
    const overlay = this.el<HTMLDivElement>('field__drive-overlay');
    overlay.replaceChildren();

    const marker = this.el<HTMLDivElement>('field__ball-marker');
    marker.hidden = true;

    const line = this.el<HTMLDivElement>('field__first-down-line');
    line.hidden = true;

    this.clearAnimations();
  }

  /**
   * Labels and colors the two end zones: `left` is the end zone at yard 0, `right` the one at
   * yard 100. `flipEndzones()` swaps them when the teams change ends.
   */
  setEndzones(left: FieldEndzone, right: FieldEndzone): void {
    const zones = [
      ['field__endzone-home', left],
      ['field__endzone-away', right],
    ] as const;
    for (const [id, zone] of zones) {
      const endzone = this.el(id);
      endzone.textContent = zone.label;
      endzone.style.backgroundColor = zone.color;
    }
  }

  flipEndzones(): void {
    const left = this.el<HTMLDivElement>('field__endzone-home');
    const right = this.el<HTMLDivElement>('field__endzone-away');

    const tmpText = left.textContent;
    left.textContent = right.textContent;
    right.textContent = tmpText;

    const tmpColor = left.style.backgroundColor;
    left.style.backgroundColor = right.style.backgroundColor;
    right.style.backgroundColor = tmpColor;
  }

  attributeChangedCallback(
    attribute: string,
    _previousValue: string | null,
    newValue: string | null,
  ): void {
    if (!this.root) return;
    switch (attribute.toLowerCase()) {
      case 'home-color': {
        const homeEndzone = this.el<HTMLDivElement>('field__endzone-home');
        homeEndzone.style.backgroundColor = newValue ?? '#1a5276';
        break;
      }
      case 'away-color': {
        const awayEndzone = this.el<HTMLDivElement>('field__endzone-away');
        awayEndzone.style.backgroundColor = newValue ?? '#922b21';
        break;
      }
      case 'caption': {
        const caption = this.el('field__caption');
        caption.textContent = newValue ?? '';
        caption.hidden = !newValue;
        break;
      }
    }
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    this.resolveReady();
  }
}

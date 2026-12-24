import type { WACTScoreboard } from './wact-scoreboard.js';
import type { WACTGameLog } from './wact-game-log.js';
import { SPACING_CSS } from '../styles/index.js';
import { WACTElement } from './wact-element.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${SPACING_CSS}

    :host {
      display: block;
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
  </div>
`;

export class WACTGameContext extends WACTElement {
  static readonly tagName = 'wact-game-context' as const;

  constructor() {
    super(template);
  }

  get scoreboard(): WACTScoreboard {
    return this.el<WACTScoreboard>('game-context__scoreboard');
  }

  get gameLog(): WACTGameLog {
    return this.el<WACTGameLog>('game-context__game-log');
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    this.resolveReady();
  }
}

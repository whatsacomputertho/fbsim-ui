import type { MatchupInput } from '../services/types.js';
import type { WACTTeamSelect } from './wact-team-select.js';
import { LAYOUT_CSS } from '../styles/index.js';
import { WACTElement } from './wact-element.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${LAYOUT_CSS}

    :host {
      --wact-comp-matchup-column-padding-h: 1%;
    }

    #matchup-select__wrapper {
      display: flex;
    }

    #matchup-select__home {
      width: var(--wact-sys-layout-fit-container);
      padding-right: var(--wact-comp-matchup-column-padding-h);
    }

    #matchup-select__away {
      width: var(--wact-sys-layout-fit-container);
      padding-left: var(--wact-comp-matchup-column-padding-h);
    }

    @media only screen and (max-width: 600px) {
      #matchup-select__wrapper {
        display: block;
      }
    }
  </style>
  <div id="matchup-select__wrapper" class="matchup-select__wrapper">
    <wact-team-select id="matchup-select__home" class="matchup-select__home"></wact-team-select>
    <wact-team-select away id="matchup-select__away" class="matchup-select__away"></wact-team-select>
  </div>
`;

export class WACTMatchupSelect extends WACTElement {
  static readonly tagName = 'wact-matchup-select' as const;

  constructor() {
    super(template);
  }

  get homeLogo(): string {
    return this.el<WACTTeamSelect>('matchup-select__home').logo;
  }

  get awayLogo(): string {
    return this.el<WACTTeamSelect>('matchup-select__away').logo;
  }

  get matchup(): MatchupInput {
    const home = this.el<WACTTeamSelect>('matchup-select__home').team;
    const away = this.el<WACTTeamSelect>('matchup-select__away').team;
    return { home, away };
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    this.resolveReady();
  }
}

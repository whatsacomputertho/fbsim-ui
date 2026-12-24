import type { MatchupConfig } from '../services/types.js';
import type { WACTTeamConfig } from './wact-team-config.js';
import { LAYOUT_CSS } from '../styles/index.js';
import { WACTElement } from './wact-element.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${LAYOUT_CSS}

    :host {
      --wact-comp-matchup-column-padding-h: 1%;
    }

    #matchup-config__wrapper {
      display: flex;
    }

    #matchup-config__home {
      width: var(--wact-sys-layout-fit-container);
      padding-right: var(--wact-comp-matchup-column-padding-h);
    }

    #matchup-config__away {
      width: 100%;
      padding-left: var(--wact-comp-matchup-column-padding-h);
    }

    @media only screen and (max-width: 600px) {
      #matchup-config__wrapper {
        display: flex;
        flex-direction: column;
        gap: var(--wact-sys-spacing-lg);
      }
      #matchup-config__home {
        padding-right: 0;
      }
      #matchup-config__away {
        padding-left: 0;
      }
    }
  </style>
  <div id="matchup-config__wrapper" class="matchup-config__wrapper">
    <wact-team-config id="matchup-config__home" class="matchup-config__home"></wact-team-config>
    <wact-team-config away id="matchup-config__away" class="matchup-config__away"></wact-team-config>
  </div>
`;

export class WACTMatchupConfig extends WACTElement {
  static readonly tagName = 'wact-matchup-config' as const;

  constructor() {
    super(template);
  }

  get homeLogo(): string {
    return this.el<WACTTeamConfig>('matchup-config__home').logo;
  }

  get awayLogo(): string {
    return this.el<WACTTeamConfig>('matchup-config__away').logo;
  }

  get matchupConfig(): MatchupConfig {
    const home = this.el<WACTTeamConfig>('matchup-config__home').teamConfig;
    const away = this.el<WACTTeamConfig>('matchup-config__away').teamConfig;
    return { home, away };
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    this.resolveReady();
  }
}

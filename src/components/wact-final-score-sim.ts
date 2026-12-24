import type { MatchupInput, SimService, SimResult } from '../services/types.js';
import type { WACTMatchupSelect } from './wact-matchup-select.js';
import type { WACTBoxScore } from './wact-box-score.js';
import { DESIGN_TOKENS_CSS } from '../styles/index.js';
import { WACTElement } from './wact-element.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${DESIGN_TOKENS_CSS}

    :host {
      --wact-comp-final-score-sim-button-font-size: var(--wact-sys-typeface-title-large-size);
      --wact-comp-final-score-sim-button-width:     50%;
      --wact-comp-final-score-sim-spacing:          1%;
    }

    #final-score-sim__sim-button-wrapper {
      display: flex;
      align-items: center;
      justify-content: center;
    }

    #final-score-sim__sim-button {
      margin-top: var(--wact-comp-final-score-sim-spacing);
      width: var(--wact-comp-final-score-sim-button-width);
      font-size: var(--wact-comp-final-score-sim-button-font-size);
    }

    [hidden] {
      display: none !important;
    }

    #final-score-sim__result-wrapper {
      margin-top: var(--wact-comp-final-score-sim-spacing);
    }

    #final-score-sim__wrapper {
      margin-bottom: var(--wact-comp-final-score-sim-spacing);
    }
  </style>
  <div id="final-score-sim__wrapper" class="final-score-sim__wrapper">
    <wact-matchup-select id="final-score-sim__select" class="final-score-sim__select"></wact-matchup-select>
    <div id="final-score-sim__sim-button-wrapper" class="final-score-sim__sim-button-wrapper">
      <wact-button id="final-score-sim__sim-button" class="final-score-sim__sim-button" variant="primary">Simulate</wact-button>
    </div>
    <div id="final-score-sim__result-wrapper" class="final-score-sim__result-wrapper" hidden>
      <wact-box-score id="final-score-sim__result" class="final-score-sim__result"></wact-box-score>
    </div>
  </div>
`;

export class WACTFinalScoreSim extends WACTElement {
  static readonly tagName = 'wact-final-score-sim' as const;
  private simService: SimService | null = null;

  constructor() {
    super(template);
  }

  setSimService(service: SimService): void {
    this.simService = service;
  }

  private getMatchup(): MatchupInput | null {
    const matchupSelect = this.root.getElementById(
      'final-score-sim__select',
    ) as WACTMatchupSelect | null;
    return matchupSelect?.matchup ?? null;
  }

  private async getBoxScore(): Promise<void> {
    if (!this.simService) {
      console.error('No simulation service configured for wact-final-score-sim.');
      return;
    }

    if (!this.simService.isReady()) {
      await this.simService.initialize();
    }

    const matchup = this.getMatchup();
    if (!matchup) {
      console.error('Matchup select not yet loaded');
      return;
    }

    try {
      const result = await this.simService.simulateGame(matchup);
      this.displayBoxScore(result);
    } catch (error) {
      console.error('Simulation failed:', error);
    }
  }

  private displayBoxScore(result: SimResult): void {
    const resultWrapper = this.el<HTMLDivElement>('final-score-sim__result-wrapper');
    resultWrapper.hidden = true;

    const matchupSelect = this.el<WACTMatchupSelect>('final-score-sim__select');
    const homeLogo = matchupSelect.homeLogo;
    const awayLogo = matchupSelect.awayLogo;

    const boxScore = this.el<WACTBoxScore>('final-score-sim__result');
    boxScore.setAttribute('home-team', result.home_team);
    boxScore.setAttribute('away-team', result.away_team);
    boxScore.setAttribute('home-logo', homeLogo);
    boxScore.setAttribute('away-logo', awayLogo);
    boxScore.score = result;

    resultWrapper.hidden = false;
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    const simButton = this.el('final-score-sim__sim-button');
    simButton.addEventListener('click', () => void this.getBoxScore());
    this.resolveReady();
  }
}

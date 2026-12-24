import type { FootballTeam, LeagueTeamRecord } from '@whatsacomputertho/fbsim-core/web';
import type { MatchupConfig } from '../services/types.js';
import type { WACTTeamConfig } from './wact-team-config.js';
import type { TeamMark } from './wact-team-mark.js';
import { LAYOUT_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import { WACTElement } from './wact-element.js';
import { bool, recordText, reflect } from './shared.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${LAYOUT_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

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

    #matchup-config__note {
      margin: var(--wact-sys-spacing-sm) 0 0;
      text-align: center;
      color: var(--wact-sys-color-on-surface-muted);
      font-size: var(--wact-sys-typeface-label-small-size);
    }

    #matchup-config__note[hidden] {
      display: none;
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
  <p id="matchup-config__note" hidden>Team settings are locked in season mode — only colors can be changed</p>
`;

/**
 * The two sides of a game, each a `wact-team-config` (home, then away).
 *
 * Attributes:
 * - `locked`: for a season game: both teams are locked (only Color can change, for this game)
 *   and a note says so under them.
 * - `heading-level`: each team's heading level (default 2), passed to both sides.
 * Properties: `homeTeam`, `awayTeam` (fbsim-core's `FootballTeam` with logo and color, to set
 * or read each side), `homeRecord`, `awayRecord` (fbsim-core's `LeagueTeamRecord`, shown beside
 * each side's heading), `matchupConfig` (both teams as the game services take them).
 */
export class WACTMatchupConfig extends WACTElement {
  static readonly tagName = 'wact-matchup-config' as const;
  static readonly observedAttributes = ['locked', 'heading-level'] as const;

  declare locked: boolean;

  static {
    reflect(this, { locked: bool('locked') });
  }

  private _records: { home: LeagueTeamRecord | null; away: LeagueTeamRecord | null } = {
    home: null,
    away: null,
  };

  constructor() {
    super(template);
  }

  get homeTeam(): FootballTeam & TeamMark {
    return this.side('home').team;
  }

  set homeTeam(value: FootballTeam & TeamMark) {
    this.side('home').team = value;
  }

  get awayTeam(): FootballTeam & TeamMark {
    return this.side('away').team;
  }

  set awayTeam(value: FootballTeam & TeamMark) {
    this.side('away').team = value;
  }

  get homeRecord(): LeagueTeamRecord | null {
    return this._records.home ? { ...this._records.home } : null;
  }

  set homeRecord(value: LeagueTeamRecord | null) {
    this.setRecord('home', value);
  }

  get awayRecord(): LeagueTeamRecord | null {
    return this._records.away ? { ...this._records.away } : null;
  }

  set awayRecord(value: LeagueTeamRecord | null) {
    this.setRecord('away', value);
  }

  private side(side: 'home' | 'away'): WACTTeamConfig {
    return this.el<WACTTeamConfig>(`matchup-config__${side}`);
  }

  private setRecord(side: 'home' | 'away', value: LeagueTeamRecord | null): void {
    this._records[side] = value ? { ...value } : null;
    const config = this.side(side);
    if (value) config.setAttribute('record', recordText(value));
    else config.removeAttribute('record');
  }

  attributeChangedCallback(attribute: (typeof WACTMatchupConfig.observedAttributes)[number]): void {
    for (const side of ['home', 'away'] as const) {
      const config = this.side(side);
      if (attribute === 'locked') config.toggleAttribute('locked', this.locked);
      else this.forwardHeadingLevel(config);
    }
    if (attribute === 'locked') this.el('matchup-config__note').hidden = !this.locked;
  }

  private forwardHeadingLevel(config: WACTTeamConfig): void {
    const level = this.getAttribute('heading-level');
    if (level === null) config.removeAttribute('heading-level');
    else config.setAttribute('heading-level', level);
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

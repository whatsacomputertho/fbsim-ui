import type { LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type { StandingsGrouping, WACTStandingsTable } from '../components/wact-standings-table.js';
import type { WACTTabs } from '../components/wact-tabs.js';
import type { TeamMark } from '../components/wact-team-mark.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import {
  SEASON_ACTION_PARTS,
  SEASON_ACTIONS_MENU,
  SEASON_CRUMBS,
  SEASON_VIEW_CSS,
  SeasonView,
  seasonStageText,
} from './season-view.js';
import type { SeasonTeam } from './season-view.js';
import { showsDivisions } from './season-teams.js';
import type { Standings } from './season-teams.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #standings-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
      margin-top: var(--wact-sys-spacing-lg);
    }

    /* The tabs, the tables and the link; hidden until the values are set. */
    .content {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
    }

    #standings-view__picture {
      align-self: center;
      color: var(--wact-sys-color-link);
      font-family: var(--wact-sys-typeface-font-family);
      font-size: var(--wact-sys-typeface-body-medium-size);
    }
  </style>
  <wact-page-header id="standings-view__header" heading="Standings">
    ${SEASON_CRUMBS('standings-view')}
    <wact-breadcrumb>Standings</wact-breadcrumb>
    ${SEASON_ACTIONS_MENU('standings-view')}
  </wact-page-header>
  <div id="standings-view__body" aria-busy="true">
    <wact-feedback-ribbon id="standings-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="standings-view__skeleton" shape="card"></wact-skeleton>
    <div id="standings-view__content" class="content" hidden>
    <wact-tabs id="standings-view__grouping" aria-label="Group the standings by" hidden>
      <wact-tab value="conference" controls="standings-view__tables">Conference</wact-tab>
      <wact-tab value="division" controls="standings-view__tables">Division</wact-tab>
    </wact-tabs>
    <div id="standings-view__tables">
      <wact-section id="standings-view__league" label="League Standings">
        <wact-standings-table id="standings-view__league-table" label="League Standings" columns="full"></wact-standings-table>
      </wact-section>
      <wact-standings-table id="standings-view__table" columns="full" hidden></wact-standings-table>
    </div>
    <a id="standings-view__picture" href="#">View playoff picture <span aria-hidden="true">&#x2192;</span></a>
    </div>
  </div>
  ${SEASON_ACTION_PARTS('standings-view')}
`;

/**
 * A season's standings (layer 4): fbsim-core's ranking in full tables (#, Team, W, L, T, PCT),
 * with the season actions menu in the header and "View playoff picture →" under the tables.
 *
 * - **No conferences**: one "League Standings" table.
 * - **Conferences**: a table per conference under its heading. When a conference shows
 *   divisions (two or more), a Conference / Division tab bar regroups the tables: by division,
 *   each conference heading holds a table per division.
 *
 * Attributes: `year`; `phase` (for the actions menu; without it, it follows the weeks);
 * `grouping` (`conference` or `division`, the tab shown; the view sets it when a tab is chosen).
 * Properties (fbsim-core values, as the page has them): `weeks` (`LeagueSeason.weeks`), `teams`
 * (each `FootballTeam` by id, with its logo and color), `conferences`
 * (`LeagueSeason.conferences`) and `standings` (`LeagueSeason.standings`). Until all are set,
 * placeholders show and the body is `aria-busy`.
 * Method `settleAction(error?)`: as on `wact-week-view`.
 *
 * Events (bubble, composed): `breadcrumb-navigate { route }` from the breadcrumbs, a team's row
 * (its season team view), View playoff picture and the menu's view items; `wact-league-intent`
 * (`SeasonSimIntent`) after a simulate action is confirmed.
 */
export class WACTStandingsView extends SeasonView {
  static readonly tagName = 'wact-standings-view' as const;
  static readonly observedAttributes = ['year', 'phase', 'grouping'] as const;

  private _conferences: ConferenceData[] | null = null;
  private _standings: Standings | null = null;

  constructor() {
    super(template);
    const open = (event: Event): void => {
      event.stopPropagation();
      const { id } = (event as CustomEvent<{ id: number }>).detail;
      this.navigate(`${this.seasonRoute}/teams/${id}`);
    };
    this.byName('league-table').addEventListener('team-open', open);
    this.byName('table').addEventListener('team-open', open);
    this.byName('grouping').addEventListener('tab-change', (event) => {
      event.stopPropagation();
      this.setAttribute('grouping', (event as CustomEvent<{ value: string }>).detail.value);
    });
    this.byName('picture').addEventListener('click', (event) => {
      event.preventDefault();
      this.navigate(`${this.seasonRoute}/playoffs/picture`);
    });
  }

  protected get partPrefix(): string {
    return 'standings-view';
  }

  /** The season's conferences (`LeagueSeason.conferences`). */
  get conferences(): ConferenceData[] | null {
    return this._conferences;
  }

  set conferences(value: ConferenceData[] | null) {
    this._conferences = value;
    this.queueRender();
  }

  /** The season's standings (`LeagueSeason.standings`). */
  get standings(): Standings | null {
    return this._standings;
  }

  set standings(value: Standings | null) {
    this._standings = value;
    this.queueRender();
  }

  /** The grouping shown, as the season's conferences allow it. */
  get grouping(): StandingsGrouping {
    const conferences = this._conferences ?? [];
    if (conferences.length === 0) return 'league';
    const divisions = conferences.some(showsDivisions);
    return divisions && this.getAttribute('grouping') === 'division' ? 'division' : 'conference';
  }

  set grouping(value: StandingsGrouping) {
    this.setAttribute('grouping', value);
  }

  protected get dataReady(): boolean {
    return this._conferences !== null && this._standings !== null;
  }

  protected renderHeader(): void {
    const count = this._conferences?.length ?? 0;
    this.byName('header').setAttribute(
      'subheading',
      [
        count > 0 ? `${count} ${count === 1 ? 'Conference' : 'Conferences'}` : null,
        `${this.year} Season`,
        this.weeks ? seasonStageText(this.phase, this.weeks) : null,
      ]
        .filter(Boolean)
        .join(' · '),
    );
  }

  protected renderBody(_weeks: LeagueSeasonWeek[], teams: ReadonlyMap<number, SeasonTeam>): void {
    const conferences = this._conferences ?? [];
    const standings = this._standings ?? [];
    const grouping = this.grouping;
    const marks = new Map<number, TeamMark>(
      [...teams].map(([id, team]) => [id, { logo: team.logo, color: team.color }]),
    );

    const tabs = this.byName<WACTTabs>('grouping');
    tabs.hidden = !conferences.some(showsDivisions);
    if (grouping !== 'league') tabs.selected = grouping;

    const league = grouping === 'league';
    this.byName('league').hidden = !league;
    const table = this.byName<WACTStandingsTable>(league ? 'league-table' : 'table');
    table.hidden = false;
    this.byName('table').hidden = league;
    if (!league) table.setAttribute('grouping', grouping);
    table.standings = standings.map(([id, record]) => [id, record]);
    table.teams = teams;
    table.conferences = conferences;
    table.marks = marks;

    this.byName('content').hidden = false;
  }
}

import type { LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type {
  TeamListGroupDetail,
  TeamListTeamOpenDetail,
  WACTTeamList,
} from '../components/wact-team-list.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import { setOrRemove } from '../components/shared.js';
import {
  SEASON_ACTION_PARTS,
  SEASON_ACTIONS_MENU,
  SEASON_CRUMBS,
  SEASON_VIEW_CSS,
  SeasonView,
  seasonStageText,
} from './season-view.js';
import type { SeasonTeam } from './season-view.js';
import { conferenceGroups, DEFAULT_GROUP_ID, type Standings } from './season-teams.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #season-teams-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
      margin-top: var(--wact-sys-spacing-lg);
    }
  </style>
  <wact-page-header id="season-teams-view__header" heading="Season">
    ${SEASON_CRUMBS('season-teams-view')}
    <wact-breadcrumb>Teams</wact-breadcrumb>
    ${SEASON_ACTIONS_MENU('season-teams-view')}
  </wact-page-header>
  <div id="season-teams-view__body" aria-busy="true">
    <wact-feedback-ribbon id="season-teams-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="season-teams-view__skeleton" shape="row" lines="4"></wact-skeleton>
    <wact-section id="season-teams-view__section" label="Teams" hidden>
      <a id="season-teams-view__standings" slot="action" href="#" hidden>View standings <span aria-hidden="true">&#x2192;</span></a>
      <wact-team-list id="season-teams-view__list"></wact-team-list>
    </wact-section>
  </div>
  ${SEASON_ACTION_PARTS('season-teams-view')}
`;

/**
 * A season's teams (layer 4), grouped by conference: the page header ("2025 Season", where the
 * season stands, and the season actions menu), then a `wact-team-list` under "Teams".
 *
 * - **Pre-season**: each conference's bar has ✎ (edit the conference) and "+ Add Team", and
 *   "+ Add Conference" follows the list. Before the season has conferences, its teams show
 *   under "Default Conference", the conference fbsim-core creates when it schedules a season
 *   without any. Teams outside every division come last, under "Unassigned", with no buttons.
 * - **Later**: the teams are ranked in each conference in the standings' order, and "View
 *   standings →" sits beside the heading.
 *
 * Attributes: `year`; `phase` (as on the other season views; without it, it follows the weeks).
 *
 * Properties (fbsim-core values, as the page has them): `weeks` (`LeagueSeason.weeks`), `teams`
 * (each `FootballTeam` by id, with its logo and color), `conferences`
 * (`LeagueSeason.conferences`) and `standings` (`LeagueSeason.standings`). Until all are set,
 * placeholders show and the body is `aria-busy`.
 *
 * Method `settleAction(error?)`: as on the other season views.
 *
 * Events (bubble, composed): `breadcrumb-navigate { route }` to a team, the add team form (with
 * the conference: `teams/new?conference=0`), a conference's form, the standings, and from the
 * breadcrumbs and the menu's view items; `wact-league-intent` (`SeasonSimIntent`) after a
 * simulate action is confirmed.
 */
export class WACTSeasonTeamsView extends SeasonView {
  static readonly tagName = 'wact-season-teams-view' as const;
  static readonly observedAttributes = ['year', 'phase'] as const;

  private _conferences: ConferenceData[] | null = null;
  private _standings: Standings | null = null;

  constructor() {
    super(template);
    const list = this.byName('list');
    list.addEventListener('team-open', (event) => {
      event.stopPropagation();
      const { id } = (event as CustomEvent<TeamListTeamOpenDetail>).detail;
      this.navigate(`${this.seasonRoute}/teams/${id}`);
    });
    list.addEventListener('group-action', (event) => {
      event.stopPropagation();
      const { groupId } = (event as CustomEvent<TeamListGroupDetail>).detail;
      const query = groupId === DEFAULT_GROUP_ID ? '' : `?conference=${groupId}`;
      this.navigate(`${this.seasonRoute}/teams/new${query}`);
    });
    list.addEventListener('group-edit', (event) => {
      event.stopPropagation();
      const { groupId } = (event as CustomEvent<TeamListGroupDetail>).detail;
      this.navigate(`${this.seasonRoute}/conferences/${groupId}/edit`);
    });
    list.addEventListener('footer-action', (event) => {
      event.stopPropagation();
      this.navigate(`${this.seasonRoute}/conferences/new`);
    });
    this.byName('standings').addEventListener('click', (event) => {
      event.preventDefault();
      this.navigate(`${this.seasonRoute}/standings`);
    });
  }

  protected get partPrefix(): string {
    return 'season-teams-view';
  }

  /** The season's conferences (`LeagueSeason.conferences`). */
  get conferences(): ConferenceData[] | null {
    return this._conferences;
  }

  set conferences(value: ConferenceData[] | null) {
    this._conferences = value;
    this.queueRender();
  }

  /** The season's standings (`LeagueSeason.standings`), in fbsim-core's order. */
  get standings(): Standings | null {
    return this._standings;
  }

  set standings(value: Standings | null) {
    this._standings = value;
    this.queueRender();
  }

  protected get dataReady(): boolean {
    return this._conferences !== null && this._standings !== null;
  }

  protected renderHeader(): void {
    const header = this.byName('header');
    header.setAttribute('heading', `${this.year} Season`);
    const weeks = this.weeks;
    header.setAttribute('subheading', weeks ? seasonStageText(this.phase, weeks) : '');
  }

  protected renderBody(_weeks: LeagueSeasonWeek[], teams: ReadonlyMap<number, SeasonTeam>): void {
    const conferences = this._conferences ?? [];
    const preSeason = this.phase === 'pre-season';
    const list = this.byName<WACTTeamList>('list');
    const groups = conferenceGroups(conferences, this._standings ?? [], teams);

    list.ranked = !preSeason;
    list.groupEditable = preSeason;
    setOrRemove(list, 'group-action-label', preSeason ? '+ Add Team' : null);
    setOrRemove(list, 'footer-action-label', preSeason ? '+ Add Conference' : null);
    setOrRemove(
      list,
      'group-empty-message',
      groups.length > 1
        ? 'No teams yet. Open a team above to move it here, or add one.'
        : 'No teams added yet',
    );
    list.groups = groups;

    const standings = this.byName<HTMLAnchorElement>('standings');
    standings.href = `${this.seasonRoute}/standings`;
    standings.hidden = preSeason;
    this.byName('section').hidden = false;
  }
}

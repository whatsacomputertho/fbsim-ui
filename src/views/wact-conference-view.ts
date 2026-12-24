import type { LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type {
  TeamListGroup,
  TeamListGroupDetail,
  TeamListTeamOpenDetail,
  WACTTeamList,
} from '../components/wact-team-list.js';
import { conferenceLabel, divisionLabel } from '../components/league-labels.js';
import { setOrRemove } from '../components/shared.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import { listEntries, showsDivisions, type Standings } from './season-teams.js';
import { SEASON_CRUMBS, SEASON_VIEW_CSS, SeasonView, seasonStageText } from './season-view.js';
import type { SeasonTeam } from './season-view.js';

const plural = (count: number, one: string): string => `${count} ${one}${count === 1 ? '' : 's'}`;

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #conference-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
      margin-top: var(--wact-sys-spacing-lg);
    }

    #conference-view__standings {
      align-self: center;
      color: var(--wact-sys-color-primary);
      font-family: var(--wact-sys-typeface-font-family);
      font-size: var(--wact-sys-typeface-body-medium-size);
    }

    #conference-view__standings[hidden] {
      display: none;
    }
  </style>
  <wact-page-header id="conference-view__header" heading="Conference">
    ${SEASON_CRUMBS('conference-view')}
    <wact-breadcrumb id="conference-view__crumb-conferences">Conferences</wact-breadcrumb>
    <wact-breadcrumb id="conference-view__crumb-conference"></wact-breadcrumb>
    <wact-button id="conference-view__edit" slot="actions" hidden><span aria-hidden="true">&#x270E;</span><span id="conference-view__edit-label" class="visually-hidden">Edit conference</span></wact-button>
  </wact-page-header>
  <div id="conference-view__body" aria-busy="true">
    <wact-feedback-ribbon id="conference-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="conference-view__skeleton" shape="row" lines="4"></wact-skeleton>
    <wact-empty-state id="conference-view__missing" message="This conference is not in the season" hidden></wact-empty-state>
    <wact-team-list id="conference-view__list" hidden></wact-team-list>
    <a id="conference-view__standings" href="#" hidden>View full standings <span aria-hidden="true">&#x2192;</span></a>
  </div>
`;

/**
 * One conference of a season (layer 4): its teams in a `wact-team-list`, one group per division
 * when it has two or more (a conference with one division is one group of teams).
 *
 * - **Pre-season**: the header's ✎ opens the conference form; each group's "+ Assign Team"
 *   opens the division assign view for it, and "+ Add Division" under the list opens the
 *   conference form with a new empty division.
 * - **Later**: the teams are ranked in each group in the standings' order, with "View full
 *   standings →" under the list.
 *
 * Attributes: `year`; `conference` (its index in `LeagueSeason.conferences`, as in its route);
 * `phase` (as on the other season views; without it, it follows the weeks).
 *
 * Properties (fbsim-core values, as the page has them): `weeks`, `teams` (by id, with logo and
 * color), `conferences` (`LeagueSeason.conferences`) and `standings` (`LeagueSeason.standings`).
 * Until all are set, placeholders show and the body is `aria-busy`. A conference the season does
 * not have shows an empty state.
 *
 * Events (bubble, composed): `breadcrumb-navigate { route }` to a team, the conference form
 * (`conferences/:conf/edit`, with `?add-division` from "+ Add Division"), a division's assign
 * view (`conferences/:conf/divisions/:division/assign`), the standings, and from the breadcrumbs.
 */
export class WACTConferenceView extends SeasonView {
  static readonly tagName = 'wact-conference-view' as const;
  static readonly observedAttributes = ['year', 'conference', 'phase'] as const;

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
      this.navigate(`${this.conferenceRoute}/divisions/${groupId}/assign`);
    });
    list.addEventListener('footer-action', (event) => {
      event.stopPropagation();
      this.navigate(`${this.conferenceRoute}/edit?add-division`);
    });
    this.byName('edit').addEventListener('click', () =>
      this.navigate(`${this.conferenceRoute}/edit`),
    );
    this.byName('standings').addEventListener('click', (event) => {
      event.preventDefault();
      this.navigate(`${this.seasonRoute}/standings`);
    });
  }

  protected get partPrefix(): string {
    return 'conference-view';
  }

  /** The conference's index in `LeagueSeason.conferences`. */
  get conference(): number {
    return Number(this.getAttribute('conference')) || 0;
  }

  set conference(value: number) {
    this.setAttribute('conference', String(value));
  }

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

  private get conferenceRoute(): string {
    return `${this.seasonRoute}/conferences/${this.conference}`;
  }

  private get data(): ConferenceData | null {
    return this._conferences?.[this.conference] ?? null;
  }

  protected renderHeader(): void {
    const header = this.byName('header');
    const data = this.data;
    const label = data ? conferenceLabel(data.name) : 'Conference';
    header.setAttribute('heading', label);
    const conferences = this.byName('crumb-conferences');
    conferences.setAttribute('href', `${this.seasonRoute}/teams`);
    this.byName('crumb-conference').textContent = data?.name ?? label;
    const edit = this.byName('edit');
    edit.hidden = !data || this.phase !== 'pre-season';
    edit.setAttribute('tooltip', `Edit ${label}`);
    this.byName('edit-label').textContent = `Edit ${label}`;

    const weeks = this.weeks;
    const teams = data ? data.divisions.reduce((sum, d) => sum + d.teams.length, 0) : 0;
    header.setAttribute(
      'subheading',
      [
        data && showsDivisions(data) ? plural(data.divisions.length, 'Division') : null,
        data ? plural(teams, 'Team') : null,
        `${this.year} Season`,
        weeks ? seasonStageText(this.phase, weeks) : null,
      ]
        .filter(Boolean)
        .join(' · '),
    );
  }

  protected renderBody(_weeks: LeagueSeasonWeek[], teams: ReadonlyMap<number, SeasonTeam>): void {
    const data = this.data;
    const list = this.byName<WACTTeamList>('list');
    const standings = this.byName<HTMLAnchorElement>('standings');
    this.byName('missing').hidden = data !== null;
    list.hidden = data === null;
    if (!data) {
      standings.hidden = true;
      return;
    }
    const preSeason = this.phase === 'pre-season';
    const { order, entry } = listEntries(this._standings ?? [], teams);
    const groups: TeamListGroup[] = data.divisions.map((division, index) => {
      const members = new Set(division.teams);
      return {
        id: String(index),
        label: showsDivisions(data) ? divisionLabel(division.name) : 'Teams',
        teams: order.filter((id) => members.has(id)).map(entry),
      };
    });
    list.setAttribute('label', `${conferenceLabel(data.name)} teams`);
    list.ranked = !preSeason;
    setOrRemove(list, 'group-action-label', preSeason ? '+ Assign Team' : null);
    setOrRemove(list, 'footer-action-label', preSeason ? '+ Add Division' : null);
    setOrRemove(list, 'group-empty-message', preSeason ? 'No teams yet. Assign one.' : null);
    list.groups = groups;
    standings.href = `${this.seasonRoute}/standings`;
    standings.hidden = preSeason;
  }
}

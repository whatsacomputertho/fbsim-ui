import type { LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type {
  TeamListGroup,
  TeamListTeamOpenDetail,
  WACTTeamList,
} from '../components/wact-team-list.js';
import { conferenceLabel } from '../components/league-labels.js';
import { emit } from '../components/shared.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import {
  divisionName,
  divisionPlaceText,
  listEntries,
  placementOf,
  showsDivisions,
  UNASSIGNED_GROUP_ID,
  type SeasonTeamIntent,
  type Standings,
} from './season-teams.js';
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

    #division-assign-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
      margin-top: var(--wact-sys-spacing-lg);
    }

    #division-assign-view__hint {
      margin: 0;
      color: var(--wact-sys-color-on-surface-variant);
      font-family: var(--wact-sys-typeface-font-family);
      font-size: var(--wact-sys-typeface-body-small-size);
    }

    #division-assign-view__buttons {
      display: flex;
      justify-content: flex-end;
    }

    /* Full width on compact screens, as the form buttons are. */
    @media (max-width: 599px) {
      #division-assign-view__cancel {
        flex: 1;
      }
    }
  </style>
  <wact-page-header id="division-assign-view__header" heading="Assign Team">
    ${SEASON_CRUMBS('division-assign-view')}
    <wact-breadcrumb id="division-assign-view__crumb-conferences">Conferences</wact-breadcrumb>
    <wact-breadcrumb id="division-assign-view__crumb-conference"></wact-breadcrumb>
    <wact-breadcrumb>Assign Team</wact-breadcrumb>
  </wact-page-header>
  <div id="division-assign-view__body" aria-busy="true">
    <wact-feedback-ribbon id="division-assign-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="division-assign-view__skeleton" shape="row" lines="4"></wact-skeleton>
    <p id="division-assign-view__hint" hidden></p>
    <wact-team-list id="division-assign-view__list" label="Teams to assign" hidden></wact-team-list>
    <wact-empty-state id="division-assign-view__empty" hidden>
      <wact-button id="division-assign-view__add" slot="action" variant="primary">+ Add Team</wact-button>
    </wact-empty-state>
    <div id="division-assign-view__buttons" hidden>
      <wact-button id="division-assign-view__cancel">Cancel</wact-button>
    </div>
  </div>
`;

/**
 * Choosing a team to put in a division, in the pre-season (layer 4): the season's teams
 * outside the division in a `wact-team-list`, grouped by where they are now. Teams outside
 * every division come first, under "Unassigned" (the group the season teams view shows), then
 * one group per conference and division. Before any team is placed, every team is in that one
 * group and the hint says so. Choosing a team sends `season-team-assign` and, once the page has
 * saved it, the page returns to the conference. Cancel returns without a change. When every
 * team is already in the division, an empty state offers "+ Add Team".
 *
 * Attributes: `year`; `conference` and `division` (indexes in `LeagueSeason.conferences`, as in
 * the route); `phase` (as on the other season views).
 *
 * Properties (fbsim-core values, as the page has them): `weeks`, `teams` (by id, with logo and
 * color), `conferences` and `standings`. Until all are set, placeholders show and the body is
 * `aria-busy`.
 *
 * Method `settleAction(error?)`: the assignment the page was asked for is saved, or failed with
 * the message, which shows at the top of the view.
 *
 * Events (bubble, composed): `wact-league-intent` (`SeasonTeamIntent`, `season-team-assign
 * { year, teamId, conference, division }`); `breadcrumb-navigate { route }` to the conference
 * (Cancel), the add team form (`teams/new?conference=0`) and from the breadcrumbs.
 */
export class WACTDivisionAssignView extends SeasonView {
  static readonly tagName = 'wact-division-assign-view' as const;
  static readonly observedAttributes = ['year', 'conference', 'division', 'phase'] as const;

  private _conferences: ConferenceData[] | null = null;
  private _standings: Standings | null = null;
  /** A team chosen and not yet saved: further choices wait for it. */
  private pending = false;

  constructor() {
    super(template);
    this.byName('list').addEventListener('team-open', (event) => {
      event.stopPropagation();
      this.assign((event as CustomEvent<TeamListTeamOpenDetail>).detail.id);
    });
    this.byName('cancel').addEventListener('click', () => this.navigate(this.conferenceRoute));
    this.byName('add').addEventListener('click', () =>
      this.navigate(`${this.seasonRoute}/teams/new?conference=${this.conference}`),
    );
  }

  protected get partPrefix(): string {
    return 'division-assign-view';
  }

  get conference(): number {
    return Number(this.getAttribute('conference')) || 0;
  }

  set conference(value: number) {
    this.setAttribute('conference', String(value));
  }

  get division(): number {
    return Number(this.getAttribute('division')) || 0;
  }

  set division(value: number) {
    this.setAttribute('division', String(value));
  }

  get conferences(): ConferenceData[] | null {
    return this._conferences;
  }

  set conferences(value: ConferenceData[] | null) {
    this._conferences = value;
    this.queueRender();
  }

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

  settleAction(error?: string): void {
    this.pending = false;
    this.byName('body').setAttribute('aria-busy', 'false');
    super.settleAction(error);
  }

  private get conferenceRoute(): string {
    return `${this.seasonRoute}/conferences/${this.conference}`;
  }

  private get data(): ConferenceData | null {
    return this._conferences?.[this.conference] ?? null;
  }

  /** The division's name in text: "North Division", or the conference for its one division. */
  private get target(): string {
    const data = this.data;
    return data ? divisionName(data, this.division) : 'this division';
  }

  private assign(teamId: number): void {
    if (this.pending) return;
    this.pending = true;
    this.byName('error').hidden = true;
    this.byName('body').setAttribute('aria-busy', 'true');
    emit<SeasonTeamIntent>(
      this,
      'wact-league-intent',
      {
        type: 'season-team-assign',
        year: this.year,
        teamId,
        conference: this.conference,
        division: this.division,
      },
      { composed: true },
    );
  }

  protected renderHeader(): void {
    const data = this.data;
    this.byName('crumb-conferences').setAttribute('href', `${this.seasonRoute}/teams`);
    const crumb = this.byName('crumb-conference');
    crumb.textContent = data?.name ?? 'Conference';
    crumb.setAttribute('href', this.conferenceRoute);
    const weeks = this.weeks;
    this.byName('header').setAttribute(
      'subheading',
      [
        data && showsDivisions(data) ? divisionName(data, this.division) : null,
        data ? conferenceLabel(data.name) : null,
        `${this.year} Season`,
        weeks ? seasonStageText(this.phase, weeks) : null,
      ]
        .filter(Boolean)
        .join(' · '),
    );
  }

  protected renderBody(_weeks: LeagueSeasonWeek[], teams: ReadonlyMap<number, SeasonTeam>): void {
    const conferences = this._conferences ?? [];
    const target = this.target;
    const { order, entry } = listEntries(this._standings ?? [], teams);
    const inTarget = new Set(this.data?.divisions[this.division]?.teams ?? []);
    const others = order.filter((id) => !inTarget.has(id));
    const unassigned = others.filter((id) => placementOf(conferences, id) === null);

    const groups: TeamListGroup[] = [];
    if (unassigned.length > 0) {
      groups.push({
        id: UNASSIGNED_GROUP_ID,
        label: 'Unassigned',
        teams: unassigned.map(entry),
        actions: false,
        hint: plural(unassigned.length, 'team'),
      });
    }
    conferences.forEach((conference, c) => {
      conference.divisions.forEach((division, d) => {
        if (c === this.conference && d === this.division) return;
        const members = new Set(division.teams);
        const placed = order.filter((id) => members.has(id));
        if (placed.length === 0) return;
        groups.push({
          id: `${c}-${d}`,
          label: divisionPlaceText(conference, d),
          teams: placed.map(entry),
          actions: false,
        });
      });
    });

    // No team is in any division yet, this one included.
    const freshStart = unassigned.length === order.length;
    const hint = this.byName('hint');
    hint.textContent = freshStart
      ? `No team has a division yet. Choose a team to put it in ${target}.`
      : unassigned.length > 0
        ? `Choose a team to move it into ${target}. Teams not yet in any division are listed first.`
        : `Choose a team to move it into ${target}. Teams already in ${target} are not listed.`;

    const empty = others.length === 0;
    hint.hidden = empty;
    const list = this.byName<WACTTeamList>('list');
    list.hidden = empty;
    list.groups = groups;
    const emptyState = this.byName('empty');
    emptyState.hidden = !empty;
    emptyState.setAttribute('message', `Every team in this season is already in ${target}.`);
    this.byName('buttons').hidden = false;
    // A team chosen is being saved; the body stays busy until the page settles it.
    if (this.pending) this.byName('body').setAttribute('aria-busy', 'true');
  }
}

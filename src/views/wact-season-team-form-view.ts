import type { LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type { WACTSelect } from '../components/wact-select.js';
import type { WACTTeamConfig } from '../components/wact-team-config.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import { initFbsimCore } from '../services/fbsim-core.js';
import { conferenceLabel } from '../components/league-labels.js';
import { emit, teamName } from '../components/shared.js';
import { SEASON_CRUMBS, SEASON_VIEW_CSS, SeasonView, seasonStageText } from './season-view.js';
import type { SeasonTeam } from './season-view.js';
import { DEFAULT_CONFERENCE_LABEL, type SeasonTeamIntent } from './season-teams.js';

const NEW_TEAM = 'new';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #season-team-form-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
      margin-top: var(--wact-sys-spacing-lg);
    }

    #season-team-form-view__fields {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-xl);
    }
  </style>
  <wact-page-header id="season-team-form-view__header" heading="Add Team">
    ${SEASON_CRUMBS('season-team-form-view')}
    <wact-breadcrumb id="season-team-form-view__crumb-teams">Teams</wact-breadcrumb>
    <wact-breadcrumb>Add Team</wact-breadcrumb>
  </wact-page-header>
  <div id="season-team-form-view__body" aria-busy="true">
    <wact-feedback-ribbon id="season-team-form-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="season-team-form-view__skeleton" shape="card"></wact-skeleton>
    <wact-form id="season-team-form-view__form" submit-label="Add Team" hidden>
      <div id="season-team-form-view__fields">
        <wact-section label="League Team">
          <wact-select id="season-team-form-view__league-team" name="leagueTeam" label="Team" placeholder="Choose a team" help="Prefilled from the team's most recent season" empty-label="No league teams yet" required></wact-select>
        </wact-section>
        <wact-team-config id="season-team-form-view__config" heading="Team Info"></wact-team-config>
      </div>
    </wact-form>
  </div>
`;

/**
 * The form that adds a team to a season (layer 4), in the pre-season: the League Team
 * `wact-select` lists the league's teams not yet in the season and ends with "+ New League
 * Team"; choosing a team fills `wact-team-config` (Team Info and skills) from its most recent
 * season, and a new league team starts as fbsim-core's default team named "Team *N*". The new
 * team exists only once the form is submitted, so Cancel leaves nothing behind.
 *
 * Attributes: `year`; `conference` (the conference the team joins, by index in
 * `LeagueSeason.conferences`; without it, the Default Conference); `phase` (as on the other
 * season views).
 *
 * Properties (fbsim-core values, as the page has them): `weeks`, `teams` (the season's teams by
 * id, left out of the menu), `conferences`, and `leagueTeams`: every league team by id, as it
 * was in its most recent season (with its logo and color), or null for one that has played no
 * season. Until all are set, placeholders show and the body is `aria-busy`.
 *
 * Method `settleAction(error?)`: the add the page was asked for is done, or failed with the
 * message, which shows above the form's buttons.
 *
 * Events (bubble, composed): `wact-league-intent` (`SeasonTeamIntent`, `season-team-add
 * { year, teamId, newLeagueTeam, team, conference }`) on submit; `breadcrumb-navigate { route }`
 * back to the teams on Cancel and from the breadcrumbs.
 */
export class WACTSeasonTeamFormView extends SeasonView {
  static readonly tagName = 'wact-season-team-form-view' as const;
  static readonly observedAttributes = ['year', 'conference', 'phase'] as const;

  private _conferences: ConferenceData[] | null = null;
  private _leagueTeams: ReadonlyMap<number, SeasonTeam | null> | null = null;
  /** "+ New League Team" was chosen: the menu holds a "New League Team" entry, selected. */
  private newTeam = false;

  constructor() {
    super(template);
    const select = this.byName<WACTSelect>('league-team');
    select.addEventListener('select-action', (event) => {
      event.stopPropagation();
      this.newTeam = true;
      this.renderOptions();
      select.value = NEW_TEAM;
      void this.prefill();
    });
    select.addEventListener('change', (event) => {
      event.stopPropagation();
      void this.prefill();
    });
    const form = this.byName('form');
    form.addEventListener('form-submit', (event) => {
      event.stopPropagation();
      this.submit();
    });
    form.addEventListener('form-cancel', (event) => {
      event.stopPropagation();
      this.navigate(`${this.seasonRoute}/teams`);
    });
  }

  protected get partPrefix(): string {
    return 'season-team-form-view';
  }

  /** The conference the team joins, by index, or null for the Default Conference. */
  get conference(): number | null {
    const value = this.getAttribute('conference');
    return value === null || value === '' || Number.isNaN(Number(value)) ? null : Number(value);
  }

  set conference(value: number | null) {
    if (value === null) this.removeAttribute('conference');
    else this.setAttribute('conference', String(value));
  }

  /** The season's conferences (`LeagueSeason.conferences`). */
  get conferences(): ConferenceData[] | null {
    return this._conferences;
  }

  set conferences(value: ConferenceData[] | null) {
    this._conferences = value;
    this.queueRender();
  }

  /** Every league team by id, as in its most recent season, or null if it has played none. */
  get leagueTeams(): ReadonlyMap<number, SeasonTeam | null> | null {
    return this._leagueTeams;
  }

  set leagueTeams(value: ReadonlyMap<number, SeasonTeam | null> | null) {
    this._leagueTeams = value;
    this.newTeam = false;
    this.queueRender();
  }

  protected get dataReady(): boolean {
    return this._conferences !== null && this._leagueTeams !== null;
  }

  settleAction(error?: string): void {
    const form = this.byName('form');
    form.removeAttribute('busy');
    if (error) form.setAttribute('error', error);
    else form.removeAttribute('error');
  }

  private get conferenceText(): string {
    const index = this.conference;
    const conference = index === null ? undefined : this._conferences?.[index];
    return conference ? conferenceLabel(conference.name) : DEFAULT_CONFERENCE_LABEL;
  }

  protected renderHeader(): void {
    this.byName('crumb-teams').setAttribute('href', `${this.seasonRoute}/teams`);
    const weeks = this.weeks;
    this.byName('header').setAttribute(
      'subheading',
      [this.conferenceText, `${this.year} Season`, weeks ? seasonStageText(this.phase, weeks) : '']
        .filter(Boolean)
        .join(' · '),
    );
  }

  protected renderBody(_weeks: LeagueSeasonWeek[], _teams: ReadonlyMap<number, SeasonTeam>): void {
    const select = this.byName<WACTSelect>('league-team');
    const before = select.value;
    this.renderOptions();
    // Keep the choice across a re-render; else the first team, as the wireframe shows.
    const first = this.available()[0];
    select.value = this.newTeam ? NEW_TEAM : before || (first ? String(first[0]) : '');
    this.byName('form').hidden = false;
    if (select.value !== before) void this.prefill();
  }

  /** The league teams not yet in the season, by id. */
  private available(): [number, SeasonTeam | null][] {
    const season = this.teams;
    return [...(this._leagueTeams ?? new Map<number, SeasonTeam | null>()).entries()]
      .filter(([id]) => !season?.has(id))
      .sort(([a], [b]) => a - b);
  }

  private renderOptions(): void {
    const option = (value: string, label: string): HTMLElement => {
      const el = document.createElement('wact-option');
      el.setAttribute('value', value);
      el.textContent = label;
      return el;
    };
    const options = this.available().map(([id, team]) =>
      option(String(id), teamName(team?.name, id)),
    );
    if (this.newTeam) options.push(option(NEW_TEAM, 'New League Team'));
    const add = option('add-new', '+ New League Team');
    add.setAttribute('action', '');
    this.byName('league-team').replaceChildren(...options, add);
  }

  /** The generic name of a new league team: "Team 5" in a league of four. */
  private get newTeamName(): string {
    return `Team ${(this._leagueTeams?.size ?? 0) + 1}`;
  }

  /** Fills Team Info and the skills from the chosen team. */
  private async prefill(): Promise<void> {
    const value = this.byName<WACTSelect>('league-team').value;
    const config = this.byName<WACTTeamConfig>('config');
    const chosen = value && value !== NEW_TEAM ? this._leagueTeams?.get(Number(value)) : null;
    if (chosen) {
      config.team = chosen;
      return;
    }
    if (!value) return;
    // A new league team, or one that has played no season: fbsim-core's default team.
    const core = await initFbsimCore();
    const team = new core.FootballTeam();
    try {
      const name = value === NEW_TEAM ? this.newTeamName : teamName(null, Number(value));
      config.team = { ...(team.toJSON() as object), name } as unknown as SeasonTeam;
    } finally {
      team.free();
    }
  }

  private submit(): void {
    const value = this.byName<WACTSelect>('league-team').value;
    const newLeagueTeam = value === NEW_TEAM;
    const form = this.byName('form');
    form.removeAttribute('error');
    form.setAttribute('busy', '');
    emit<SeasonTeamIntent>(
      this,
      'wact-league-intent',
      {
        type: 'season-team-add',
        year: this.year,
        teamId: newLeagueTeam ? null : Number(value),
        newLeagueTeam,
        team: this.byName<WACTTeamConfig>('config').team,
        conference: this.conference,
      },
      { composed: true },
    );
  }
}

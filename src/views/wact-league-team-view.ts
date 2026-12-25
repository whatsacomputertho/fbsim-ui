import type { LeagueTeamRecord } from '@whatsacomputertho/fbsim-core/web';
import type { SeasonData } from '../components/core-stand-ins.js';
import type { BreadcrumbNavigateDetail } from '../components/wact-page-header.js';
import type { WACTTeamSkills } from '../components/wact-team-skills.js';
import { WACTElement } from '../components/wact-element.js';
import { emit, teamName } from '../components/shared.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import {
  allTimeRecord,
  playoffAppearances,
  seasonRecord,
  seasonResult,
} from './league-team-history.js';
import { SEASON_VIEW_CSS } from './season-view.js';
import type { SeasonTeam } from './season-view.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #league-team-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-xl);
      margin-top: var(--wact-sys-spacing-lg);
    }

    #league-team-view__cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(9em, 1fr));
      gap: var(--wact-sys-spacing-sm);
    }

    #league-team-view__content {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-xl);
    }

    .note {
      margin: 0;
      color: var(--wact-sys-color-on-surface-variant);
      font-family: var(--wact-sys-typeface-font-family);
      font-size: var(--wact-sys-typeface-body-medium-size);
    }
  </style>
  <wact-page-header id="league-team-view__header" heading="Team">
    <wact-breadcrumb href="/league/teams">Teams</wact-breadcrumb>
    <wact-breadcrumb id="league-team-view__crumb-team"></wact-breadcrumb>
  </wact-page-header>
  <div id="league-team-view__body" aria-busy="true">
    <wact-skeleton id="league-team-view__skeleton" shape="card"></wact-skeleton>
    <wact-empty-state id="league-team-view__missing" message="This team is not in the league" hidden></wact-empty-state>
    <div id="league-team-view__content" hidden>
      <wact-section label="Team History">
        <div id="league-team-view__cards">
          <wact-card id="league-team-view__championships" subheading="Championship Record"></wact-card>
          <wact-card id="league-team-view__playoff-record" subheading="Playoff Record"></wact-card>
          <wact-card id="league-team-view__appearances" subheading="Playoff Appearances"></wact-card>
        </div>
      </wact-section>
      <wact-section label="Season Log">
        <wact-table id="league-team-view__log" caption="Season log">
          <wact-thead>
            <wact-tr><wact-th>Year</wact-th><wact-th numeric>Record</wact-th><wact-th>Result</wact-th></wact-tr>
          </wact-thead>
          <wact-tbody id="league-team-view__seasons"></wact-tbody>
          <span slot="empty">No seasons yet</span>
        </wact-table>
      </wact-section>
      <wact-section label="Skills">
        <wact-team-skills id="league-team-view__skills" readonly indicator="both" open="offense defense coach"></wact-team-skills>
        <p id="league-team-view__no-skills" class="note" hidden>A team's ratings come from the seasons it plays; it has played none yet.</p>
      </wact-section>
    </div>
  </div>
`;

/** "6-2-0"; a record with no ties is written "2-1" where the wireframes count only W-L. */
const recordText = (record: LeagueTeamRecord, ties = true): string =>
  ties || record.ties > 0
    ? `${record.wins}-${record.losses}-${record.ties}`
    : `${record.wins}-${record.losses}`;

/**
 * A league team across its seasons (layer 4): the header with its name as of its most recent
 * season and its all-time record and championships; Team History cards (Championship Record,
 * Playoff Record, Playoff Appearances); a Season Log table, newest first (Year, Record,
 * Result: "Champion", "Lost in Semifinals", "Missed Playoffs", "In Progress"), each row
 * opening that season's team; and the team's ratings from its most recent season
 * (`wact-team-skills readonly`, each with its bar and letter grade, as in `wact-team-config`).
 *
 * Attribute `team`: the league team's id.
 * Properties (fbsim-core values, as the page has them): `latest` (the team as it was in its
 * most recent season, with its logo and color, or null before its first: request 14);
 * `seasons` (every season of the league, `League.seasons` and `League.currentSeason`);
 * `playoffRecord` (`League.teamPlayoffRecord(id)`); `championshipWins` and
 * `championshipAppearances` (`League.teamChampionshipWins(id)`,
 * `teamChampionshipAppearances(id)`). The all-time record, each season's record and result and
 * the playoff appearances are stand-ins (doc/fbsim-core-requests.md, request 20). Until
 * `seasons` and `playoffRecord` are set, placeholders show and the body is `aria-busy`.
 *
 * Events (bubble, composed): `breadcrumb-navigate { route }` from the breadcrumbs and a season
 * row (`/league/seasons/:year/teams/:id`).
 */
export class WACTLeagueTeamView extends WACTElement {
  static readonly tagName = 'wact-league-team-view' as const;
  static readonly observedAttributes = ['team'] as const;

  private _latest: SeasonTeam | null = null;
  private _seasons: SeasonData[] | null = null;
  private _playoffRecord: LeagueTeamRecord | null = null;
  private _championshipWins = 0;
  private _championshipAppearances = 0;
  private renderQueued = false;

  constructor() {
    super(template);
    this.el('league-team-view__log').addEventListener('row-activate', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const href = (event as CustomEvent<{ href: string | null }>).detail.href;
      if (href) this.navigate(href);
    });
  }

  /** The league team's id. */
  get team(): number {
    return Number(this.getAttribute('team')) || 0;
  }

  set team(value: number) {
    this.setAttribute('team', String(value));
  }

  get latest(): SeasonTeam | null {
    return this._latest;
  }

  set latest(value: SeasonTeam | null) {
    this._latest = value;
    this.queueRender();
  }

  get seasons(): SeasonData[] | null {
    return this._seasons;
  }

  set seasons(value: SeasonData[] | null) {
    this._seasons = value;
    this.queueRender();
  }

  get playoffRecord(): LeagueTeamRecord | null {
    return this._playoffRecord;
  }

  set playoffRecord(value: LeagueTeamRecord | null) {
    this._playoffRecord = value;
    this.queueRender();
  }

  get championshipWins(): number {
    return this._championshipWins;
  }

  set championshipWins(value: number) {
    this._championshipWins = value;
    this.queueRender();
  }

  get championshipAppearances(): number {
    return this._championshipAppearances;
  }

  set championshipAppearances(value: number) {
    this._championshipAppearances = value;
    this.queueRender();
  }

  private navigate(route: string): void {
    emit<BreadcrumbNavigateDetail>(this, 'breadcrumb-navigate', { route }, { composed: true });
  }

  private queueRender(): void {
    if (this.renderQueued) return;
    this.renderQueued = true;
    queueMicrotask(() => {
      this.renderQueued = false;
      if (!this._initialized) return;
      this.render();
      this.resolveReady();
    });
  }

  private render(): void {
    const seasons = this._seasons;
    const playoffs = this._playoffRecord;
    const ready = seasons !== null && playoffs !== null;
    const id = this.team;
    const name = teamName(this._latest?.name, id);
    const header = this.el('league-team-view__header');
    header.setAttribute('heading', name);
    this.el('league-team-view__crumb-team').textContent = name;
    this.el('league-team-view__body').setAttribute('aria-busy', String(!ready));
    this.el('league-team-view__skeleton').hidden = ready;
    if (!ready) {
      header.removeAttribute('subheading');
      return;
    }

    const played = [...seasons]
      .filter((season) => season.teams.has(id))
      .sort((a, b) => b.year - a.year);
    const wins = this._championshipWins;
    header.setAttribute(
      'subheading',
      [
        played.length > 0 ? recordText(allTimeRecord(played, id)) : 'No seasons yet',
        `${wins} ${wins === 1 ? 'Championship' : 'Championships'}`,
      ].join(' · '),
    );
    this.el('league-team-view__content').hidden = false;

    const card = (name: string, value: string): void =>
      this.el(`league-team-view__${name}`).setAttribute('heading', value);
    card('championships', `${wins}-${Math.max(this._championshipAppearances - wins, 0)}`);
    card('playoff-record', recordText(playoffs, false));
    card('appearances', String(playoffAppearances(played, id)));

    this.el('league-team-view__seasons').replaceChildren(
      ...played.map((season) => {
        const row = document.createElement('wact-tr');
        row.setAttribute('href', `/league/seasons/${season.year}/teams/${id}`);
        const result = seasonResult(season, id);
        if (result === 'Missed Playoffs') row.setAttribute('muted', '');
        const record = seasonRecord(season, id);
        const cells: [string, boolean][] = [
          [String(season.year), false],
          [record ? recordText(record) : '—', true],
          [result, false],
        ];
        row.append(
          ...cells.map(([text, numeric]) => {
            const cell = document.createElement('wact-td');
            if (numeric) cell.setAttribute('numeric', '');
            cell.textContent = text;
            return cell;
          }),
        );
        return row;
      }),
    );

    const skills = this.el<WACTTeamSkills>('league-team-view__skills');
    skills.hidden = this._latest === null;
    if (this._latest) skills.value = this._latest;
    this.el('league-team-view__no-skills').hidden = this._latest !== null;
  }

  attributeChangedCallback(): void {
    this.queueRender();
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    this.queueRender();
  }
}

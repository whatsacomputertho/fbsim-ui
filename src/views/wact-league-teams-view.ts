import type { SeasonData } from '../components/core-stand-ins.js';
import type { BreadcrumbNavigateDetail } from '../components/wact-page-header.js';
import type { WACTButton } from '../components/wact-button.js';
import type { TeamListTeam, WACTTeamList } from '../components/wact-team-list.js';
import { WACTElement } from '../components/wact-element.js';
import { emit } from '../components/shared.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import { seasonRecord } from './league-team-history.js';
import { SEASON_VIEW_CSS } from './season-view.js';
import type { SeasonTeam } from './season-view.js';

/** `wact-league-intent` from the league teams view: add a bare league team. */
export interface LeagueTeamCreateIntent {
  type: 'league-team-create';
}

/**
 * The league's teams as `wact-team-list` entries, by id: each named as of its most recent
 * season, its championships as the supporting line, and that season's record (shared with the
 * league dashboard).
 */
export function leagueTeamEntries(
  teams: ReadonlyMap<number, SeasonTeam | null>,
  seasons: readonly SeasonData[],
  championships: ReadonlyMap<number, number>,
): TeamListTeam[] {
  const newestFirst = [...seasons].sort((a, b) => b.year - a.year);
  return [...teams.keys()]
    .sort((a, b) => a - b)
    .map((id) => {
      const team = teams.get(id) ?? null;
      const latest = newestFirst.find((season) => season.teams.has(id));
      const wins = championships.get(id) ?? 0;
      return {
        id,
        team,
        record: latest ? seasonRecord(latest, id) : null,
        supporting: `${wins} ${wins === 1 ? 'championship' : 'championships'}`,
        mark: team ? { logo: team.logo, color: team.color } : null,
      };
    });
}

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #league-teams-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
      margin-top: var(--wact-sys-spacing-lg);
    }

    #league-teams-view__stats {
      display: inline-flex;
      gap: 0.25em;
      align-items: center;
      min-height: 48px;
      color: var(--wact-sys-color-link);
      font-family: var(--wact-sys-typeface-font-family);
      font-size: var(--wact-sys-typeface-body-medium-size);
    }
  </style>
  <wact-page-header id="league-teams-view__header" heading="Teams">
    <wact-breadcrumb href="/league">Dashboard</wact-breadcrumb>
    <wact-breadcrumb>Teams</wact-breadcrumb>
    <a id="league-teams-view__stats" slot="actions" href="#" hidden>All-time stats <span aria-hidden="true">&#x2192;</span></a>
    <wact-button id="league-teams-view__add" slot="actions" variant="primary">+ Add Team</wact-button>
  </wact-page-header>
  <div id="league-teams-view__body" aria-busy="true">
    <wact-feedback-ribbon id="league-teams-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="league-teams-view__skeleton" shape="card"></wact-skeleton>
    <wact-team-list id="league-teams-view__list" layout="grid" label="League teams" empty-message="No teams yet. Add a team to get started." hidden></wact-team-list>
  </div>
`;

/**
 * The league's teams (layer 4): a card for each league team with its name as of its most
 * recent season ("Team N" before its first), its championships and that season's record.
 * "+ Add Team" asks the page for a bare league team (it has no attributes of its own: its name
 * and ratings belong to the seasons it plays), and "All-time stats →" opens the league's team
 * stats once there is a season.
 *
 * Properties (fbsim-core values, as the page has them): `teams` (each league team by id as it
 * was in its most recent season, or null before its first: `League.teams` with
 * doc/fbsim-core-requests.md request 14, each with its logo and color); `seasons` (every season
 * of the league, `League.seasons` and `League.currentSeason`); `championships`
 * (`League.teamChampionshipWins(id)` by id). Until all are set, placeholders show and the body
 * is `aria-busy`.
 * Method `settleAction(error?)`: the team the page was asked for is added, or failed with the
 * message, which shows in a ribbon at the top of the view.
 *
 * Events (bubble, composed): `breadcrumb-navigate { route }` from the breadcrumbs, a team
 * (`/league/teams/:id`) and All-time stats (`/league/teams/stats`); `wact-league-intent`
 * (`LeagueTeamCreateIntent`) on + Add Team.
 */
export class WACTLeagueTeamsView extends WACTElement {
  static readonly tagName = 'wact-league-teams-view' as const;

  private _teams: ReadonlyMap<number, SeasonTeam | null> | null = null;
  private _seasons: SeasonData[] | null = null;
  private _championships: ReadonlyMap<number, number> | null = null;
  private renderQueued = false;
  private adding = false;

  constructor() {
    super(template);
    this.el('league-teams-view__add').addEventListener('click', () => {
      if (this.adding) return;
      this.adding = true;
      this.el<WACTButton>('league-teams-view__add').startLoading();
      emit<LeagueTeamCreateIntent>(
        this,
        'wact-league-intent',
        { type: 'league-team-create' },
        { composed: true },
      );
    });
    this.el('league-teams-view__stats').addEventListener('click', (event) => {
      event.preventDefault();
      this.navigate('/league/teams/stats');
    });
    this.el('league-teams-view__list').addEventListener('team-open', (event) => {
      event.stopPropagation();
      this.navigate(`/league/teams/${(event as CustomEvent<{ id: number }>).detail.id}`);
    });
    this.el('league-teams-view__error').addEventListener('ribbon-dismiss', (event) => {
      event.preventDefault();
      (event.currentTarget as HTMLElement).hidden = true;
    });
  }

  /** Each league team by id as it was in its most recent season, or null before its first. */
  get teams(): ReadonlyMap<number, SeasonTeam | null> | null {
    return this._teams;
  }

  set teams(value: ReadonlyMap<number, SeasonTeam | null> | null) {
    this._teams = value;
    this.queueRender();
  }

  /** Every season of the league, archived and current. */
  get seasons(): SeasonData[] | null {
    return this._seasons;
  }

  set seasons(value: SeasonData[] | null) {
    this._seasons = value;
    this.queueRender();
  }

  /** Each league team's championship wins by id. */
  get championships(): ReadonlyMap<number, number> | null {
    return this._championships;
  }

  set championships(value: ReadonlyMap<number, number> | null) {
    this._championships = value;
    this.queueRender();
  }

  settleAction(error?: string): void {
    this.adding = false;
    this.el<WACTButton>('league-teams-view__add').stopLoading();
    const ribbon = this.el('league-teams-view__error');
    ribbon.textContent = error ?? '';
    ribbon.hidden = !error;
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
    const teams = this._teams;
    const seasons = this._seasons;
    const ready = teams !== null && seasons !== null && this._championships !== null;
    this.el('league-teams-view__body').setAttribute('aria-busy', String(!ready));
    this.el('league-teams-view__skeleton').hidden = ready;
    const list = this.el<WACTTeamList>('league-teams-view__list');
    list.hidden = !ready;
    if (!ready) return;

    this.el('league-teams-view__stats').hidden = seasons.length === 0;
    list.teams = leagueTeamEntries(teams, seasons, this._championships ?? new Map());
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    this.queueRender();
  }
}

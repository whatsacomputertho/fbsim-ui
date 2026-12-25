import type { SeasonData } from '../components/core-stand-ins.js';
import type { BreadcrumbNavigateDetail } from '../components/wact-page-header.js';
import type { WACTButton } from '../components/wact-button.js';
import type { WACTTeamList } from '../components/wact-team-list.js';
import { WACTElement } from '../components/wact-element.js';
import { emit } from '../components/shared.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import {
  SEASON_CREATE_DIALOG,
  SeasonCreateDialog,
  championText,
  seasonCard,
  seasonStatusText,
} from './season-create.js';
import { SEASON_VIEW_CSS, seasonPhase } from './season-view.js';
import type { SeasonTeam } from './season-view.js';
import { leagueTeamEntries } from './wact-league-teams-view.js';

/** `wact-league-intent` from the league dashboard: save the league to its file. */
export interface LeagueSaveIntent {
  type: 'league-save';
}

/** The most teams and past seasons the dashboard shows; the rest are a link away. */
const LIMIT = 4;

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #league-dashboard-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-xl);
      margin-top: var(--wact-sys-spacing-lg);
    }

    #league-dashboard-view__content {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-xl);
    }

    #league-dashboard-view__past-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
      gap: var(--wact-sys-spacing-sm);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    wact-card {
      display: block;
    }

    .more {
      display: inline-flex;
      align-items: center;
      gap: 0.25em;
      min-height: 48px;
      color: var(--wact-sys-color-link);
      font-family: var(--wact-sys-typeface-font-family);
      font-size: var(--wact-sys-typeface-body-medium-size);
    }

    .note {
      margin: 0;
      color: var(--wact-sys-color-on-surface-variant);
      font-family: var(--wact-sys-typeface-font-family);
      font-size: var(--wact-sys-typeface-body-medium-size);
    }
  </style>
  <wact-page-header id="league-dashboard-view__header" heading="Dashboard">
    <wact-button id="league-dashboard-view__save" slot="actions" variant="primary" hidden>Save</wact-button>
  </wact-page-header>
  <div id="league-dashboard-view__body" aria-busy="true">
    <wact-feedback-ribbon id="league-dashboard-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="league-dashboard-view__skeleton" shape="card"></wact-skeleton>
    <div id="league-dashboard-view__content" hidden>
      <wact-section label="Teams">
        <wact-team-list id="league-dashboard-view__teams" layout="grid" limit="${LIMIT}" label="League teams"></wact-team-list>
        <div><a id="league-dashboard-view__all-teams" class="more" href="#">See all teams <span aria-hidden="true">&#x2192;</span></a></div>
      </wact-section>
      <wact-section label="Current Season">
        <wact-card id="league-dashboard-view__current" interactive="link" chevron hidden></wact-card>
        <wact-empty-state id="league-dashboard-view__none" message="No season under way" hidden>
          <wact-button id="league-dashboard-view__new" slot="action" variant="primary">+ Start New Season</wact-button>
        </wact-empty-state>
      </wact-section>
      <wact-section label="Past Seasons">
        <ul id="league-dashboard-view__past-list"></ul>
        <p id="league-dashboard-view__no-past" class="note" hidden>No past seasons</p>
        <div><a id="league-dashboard-view__all-seasons" class="more" href="#">See all past seasons <span aria-hidden="true">&#x2192;</span></a></div>
      </wact-section>
    </div>
  </div>
  ${SEASON_CREATE_DIALOG('league-dashboard-view')}
`;

/**
 * The open league's home (layer 4, route `/league`): its teams (the first four as cards, with
 * championships and their latest season's record, then "See all teams →"), the season under
 * way as a card ("Week 8 of 9 — In Progress"), and the past seasons, newest first, each with
 * its champion (the first four, then "See all past seasons →").
 *
 * With no season under way (none yet, or the current one complete, which then counts as
 * past), Current Season holds "+ Start New Season", which opens the start-season dialog shared
 * with the season list (`SeasonCreateDialog`): when the league has a season, a checkbox
 * (checked by default) copies the newest one.
 *
 * Attribute `saveable`: the page can write the league to a file (`capabilities.fileExport`),
 * so the header shows Save.
 * Properties (fbsim-core values, as the page has them): `teams` (each league team by id as it
 * was in its most recent season, or null before its first: doc/fbsim-core-requests.md request
 * 14), `championships` (`League.teamChampionshipWins(id)` by id), `current`
 * (`League.currentSeason`, or null) and `seasons` (`League.seasons`, the archived ones). Until
 * all are set, placeholders show and the body is `aria-busy`.
 * Method `settleAction(error?)`: the save or new season the page was asked for is done (Save
 * says "Saved"; the dialog closes), or failed with the message, which shows in a ribbon.
 *
 * Events (bubble, composed): `breadcrumb-navigate { route }` from a team (`/league/teams/:id`),
 * a season (`/league/seasons/:year`) and the "See all" links (`/league/teams`,
 * `/league/seasons`); `wact-league-intent`: `LeagueSaveIntent` on Save, `SeasonCreateIntent`
 * on Start Season.
 */
export class WACTLeagueDashboardView extends WACTElement {
  static readonly tagName = 'wact-league-dashboard-view' as const;
  static readonly observedAttributes = ['saveable'] as const;

  private _teams: ReadonlyMap<number, SeasonTeam | null> | null = null;
  private _championships: ReadonlyMap<number, number> | null = null;
  private _current: SeasonData | null | undefined = undefined;
  private _seasons: SeasonData[] | null = null;
  private renderQueued = false;
  private saving = false;
  private readonly dialog: SeasonCreateDialog;

  constructor() {
    super(template);
    this.dialog = new SeasonCreateDialog(
      this,
      this.root,
      'league-dashboard-view',
      () => this.latestYear,
    );
    this.el('league-dashboard-view__new').addEventListener('click', () => this.dialog.open());
    this.el('league-dashboard-view__save').addEventListener('click', () => {
      if (this.saving) return;
      this.saving = true;
      this.el<WACTButton>('league-dashboard-view__save').startLoading();
      emit<LeagueSaveIntent>(
        this,
        'wact-league-intent',
        { type: 'league-save' },
        { composed: true },
      );
    });
    const link = (id: string, route: string): void =>
      this.el(`league-dashboard-view__${id}`).addEventListener('click', (event) => {
        event.preventDefault();
        this.navigate(route);
      });
    link('all-teams', '/league/teams');
    link('all-seasons', '/league/seasons');
    this.el('league-dashboard-view__teams').addEventListener('team-open', (event) => {
      event.stopPropagation();
      this.navigate(`/league/teams/${(event as CustomEvent<{ id: number }>).detail.id}`);
    });
    this.el('league-dashboard-view__body').addEventListener('card-activate', (event) => {
      event.stopPropagation();
      const year = (event.target as HTMLElement).dataset.year;
      if (year) this.navigate(`/league/seasons/${year}`);
    });
    this.el('league-dashboard-view__error').addEventListener('ribbon-dismiss', (event) => {
      event.preventDefault();
      (event.currentTarget as HTMLElement).hidden = true;
    });
  }

  /** Whether the page can save the league to a file (shows Save). */
  get saveable(): boolean {
    return this.hasAttribute('saveable');
  }

  set saveable(value: boolean) {
    this.toggleAttribute('saveable', value);
  }

  /** Each league team by id as it was in its most recent season, or null before its first. */
  get teams(): ReadonlyMap<number, SeasonTeam | null> | null {
    return this._teams;
  }

  set teams(value: ReadonlyMap<number, SeasonTeam | null> | null) {
    this._teams = value;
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

  /** The league's current season (`League.currentSeason`), or null when it has none. */
  get current(): SeasonData | null {
    return this._current ?? null;
  }

  set current(value: SeasonData | null) {
    this._current = value;
    this.queueRender();
  }

  /** The league's archived seasons (`League.seasons`). */
  get seasons(): SeasonData[] | null {
    return this._seasons;
  }

  set seasons(value: SeasonData[] | null) {
    this._seasons = value;
    this.queueRender();
  }

  /** The newest season the league has, the one a new season copies from; null for none. */
  private get latestYear(): number | null {
    const years = this.allSeasons().map((season) => season.year);
    return years.length > 0 ? Math.max(...years) : null;
  }

  private allSeasons(): SeasonData[] {
    return [...(this._seasons ?? []), ...(this._current ? [this._current] : [])];
  }

  settleAction(error?: string): void {
    if (this.saving) {
      this.saving = false;
      this.el<WACTButton>('league-dashboard-view__save').stopLoading(error ? undefined : 'Saved');
    }
    this.dialog.settle(error);
    const ribbon = this.el('league-dashboard-view__error');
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
    this.el('league-dashboard-view__save').hidden = !this.saveable;
    const teams = this._teams;
    const championships = this._championships;
    const ready =
      teams !== null && championships !== null && this._current !== undefined && this._seasons;
    this.el('league-dashboard-view__body').setAttribute('aria-busy', String(!ready));
    this.el('league-dashboard-view__skeleton').hidden = Boolean(ready);
    this.el('league-dashboard-view__content').hidden = !ready;
    if (!ready) return;

    const seasons = this.allSeasons();
    this.el<WACTTeamList>('league-dashboard-view__teams').teams = leagueTeamEntries(
      teams,
      seasons,
      championships,
    );

    // A complete current season is over: it shows with the past ones, and a new one can start.
    const current = this._current ?? null;
    const underWay = current !== null && seasonPhase(current) !== 'complete' ? current : null;
    const card = this.el('league-dashboard-view__current');
    card.hidden = underWay === null;
    this.el('league-dashboard-view__none').hidden = underWay !== null;
    if (underWay) {
      card.setAttribute('heading', String(underWay.year));
      card.setAttribute('subheading', seasonStatusText(underWay));
      card.dataset.year = String(underWay.year);
    }

    const past = seasons.filter((season) => season !== underWay).sort((a, b) => b.year - a.year);
    this.el('league-dashboard-view__no-past').hidden = past.length > 0;
    this.el('league-dashboard-view__all-seasons').parentElement!.hidden = past.length === 0;
    this.el('league-dashboard-view__past-list').replaceChildren(
      ...past.slice(0, LIMIT).map((season) => {
        const item = document.createElement('li');
        item.append(seasonCard(season, championText(season)));
        return item;
      }),
    );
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

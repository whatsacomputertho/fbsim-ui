import type { SeasonData } from '../components/core-stand-ins.js';
import type { BreadcrumbNavigateDetail } from '../components/wact-page-header.js';
import { WACTElement } from '../components/wact-element.js';
import { emit } from '../components/shared.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import {
  SEASON_CREATE_DIALOG,
  SeasonCreateDialog,
  seasonCard,
  seasonStatusText,
} from './season-create.js';
import { SEASON_VIEW_CSS, seasonPhase } from './season-view.js';

export type { SeasonCreateIntent } from './season-create.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #season-list-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-xl);
      margin-top: var(--wact-sys-spacing-lg);
    }

    #season-list-view__previous-list {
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

    .note {
      margin: 0;
      text-align: center;
      color: var(--wact-sys-color-on-surface-variant);
      font-family: var(--wact-sys-typeface-font-family);
      font-size: var(--wact-sys-typeface-body-medium-size);
    }
  </style>
  <wact-page-header id="season-list-view__header" heading="Seasons">
    <wact-breadcrumb href="/league">Dashboard</wact-breadcrumb>
    <wact-breadcrumb>Seasons</wact-breadcrumb>
  </wact-page-header>
  <div id="season-list-view__body" aria-busy="true">
    <wact-feedback-ribbon id="season-list-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="season-list-view__skeleton" shape="card"></wact-skeleton>
    <wact-section id="season-list-view__current-section" label="Current Season" hidden>
      <wact-button id="season-list-view__new-after" slot="action" hidden>+ New Season</wact-button>
      <wact-card id="season-list-view__current" interactive="link" chevron hidden></wact-card>
      <wact-empty-state id="season-list-view__none" message="No current season" hidden>
        <wact-button id="season-list-view__new" slot="action" variant="primary">+ New Season</wact-button>
      </wact-empty-state>
    </wact-section>
    <wact-section id="season-list-view__previous" label="Previous Seasons" hidden>
      <ul id="season-list-view__previous-list"></ul>
      <p id="season-list-view__no-previous" class="note" hidden>No previous seasons yet</p>
    </wact-section>
  </div>
  ${SEASON_CREATE_DIALOG('season-list-view')}
`;

/**
 * The league's seasons (layer 4): the current season as a card (its stage: "Week 8 of 9 — In
 * Progress", "Playoffs · Semifinals — In Progress"), or an empty state with "+ New Season"
 * when there is none; then the previous seasons, newest first, each with its champion. Once the
 * current season is complete, "+ New Season" sits beside its heading.
 *
 * "+ New Season" opens the start-season dialog (`SeasonCreateDialog`, shared with the league
 * dashboard): when the league has a season before, a checkbox (checked by default) copies it.
 *
 * Properties (fbsim-core values, as the page has them): `current` (`League.currentSeason`, or
 * null) and `seasons` (`League.seasons`, the archived ones). Until both are set, placeholders
 * show and the body is `aria-busy`.
 * Method `settleAction(error?)`: the season the page was asked for is created (the dialog
 * closes), or failed with the message, which shows in a ribbon at the top of the view.
 *
 * Events (bubble, composed): `breadcrumb-navigate { route }` from the breadcrumbs and a season
 * card (`/league/seasons/:year`); `wact-league-intent` (`SeasonCreateIntent`, `season-create
 * { copyFrom? }`) on Start Season.
 */
export class WACTSeasonListView extends WACTElement {
  static readonly tagName = 'wact-season-list-view' as const;

  private _current: SeasonData | null | undefined = undefined;
  private _seasons: SeasonData[] | null = null;
  private renderQueued = false;
  private readonly dialog: SeasonCreateDialog;

  constructor() {
    super(template);
    this.dialog = new SeasonCreateDialog(
      this,
      this.root,
      'season-list-view',
      () => this.latestYear,
    );
    for (const id of ['new', 'new-after']) {
      this.el(`season-list-view__${id}`).addEventListener('click', () => this.dialog.open());
    }
    this.el('season-list-view__body').addEventListener('card-activate', (event) => {
      event.stopPropagation();
      const year = (event.target as HTMLElement).dataset.year;
      if (year) this.navigate(`/league/seasons/${year}`);
    });
    this.el('season-list-view__error').addEventListener('ribbon-dismiss', (event) => {
      event.preventDefault();
      (event.currentTarget as HTMLElement).hidden = true;
    });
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
    const years = [...(this._seasons ?? []), ...(this._current ? [this._current] : [])].map(
      (season) => season.year,
    );
    return years.length > 0 ? Math.max(...years) : null;
  }

  settleAction(error?: string): void {
    this.dialog.settle(error);
    const ribbon = this.el('season-list-view__error');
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
    const ready = this._current !== undefined && this._seasons !== null;
    this.el('season-list-view__body').setAttribute('aria-busy', String(!ready));
    this.el('season-list-view__skeleton').hidden = ready;
    this.el('season-list-view__current-section').hidden = !ready;
    this.el('season-list-view__previous').hidden = !ready;
    if (!ready) return;

    const current = this._current ?? null;
    const card = this.el('season-list-view__current');
    card.hidden = current === null;
    this.el('season-list-view__none').hidden = current !== null;
    this.el('season-list-view__new-after').hidden =
      current === null || seasonPhase(current) !== 'complete';
    if (current) {
      card.setAttribute('heading', String(current.year));
      card.setAttribute('subheading', `Current Season · ${seasonStatusText(current)}`);
      card.dataset.year = String(current.year);
    }

    const previous = [...(this._seasons ?? [])].sort((a, b) => b.year - a.year);
    this.el('season-list-view__no-previous').hidden = previous.length > 0;
    this.el('season-list-view__previous-list').replaceChildren(
      ...previous.map((season) => {
        const item = document.createElement('li');
        item.append(seasonCard(season, seasonStatusText(season)));
        return item;
      }),
    );
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    this.queueRender();
  }
}

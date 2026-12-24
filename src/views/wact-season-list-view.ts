import type { SeasonData } from '../components/core-stand-ins.js';
import type { BreadcrumbNavigateDetail } from '../components/wact-page-header.js';
import type { WACTCheckbox } from '../components/wact-checkbox.js';
import { WACTElement } from '../components/wact-element.js';
import { emit } from '../components/shared.js';
import { playoffsChampion } from '../components/core-stand-ins.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import { playoffsLayout, playoffsStageText } from './playoff-bracket-layout.js';
import { SEASON_VIEW_CSS, seasonPhase, weekStageText } from './season-view.js';

/** `wact-league-intent` from the season list: start the league's next season. */
export interface SeasonCreateIntent {
  type: 'season-create';
  /** The season to copy teams, conferences and settings from; without it the season is empty. */
  copyFrom?: number;
}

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
  <wact-dialog id="season-list-view__dialog" heading="Start a New Season?" confirm-label="Start Season">
    <p id="season-list-view__dialog-body"></p>
    <wact-checkbox id="season-list-view__copy" checked></wact-checkbox>
    <span id="season-list-view__dialog-detail" slot="detail"></span>
  </wact-dialog>
`;

/**
 * The league's seasons (layer 4): the current season as a card (its stage: "Week 8 of 9 — In
 * Progress", "Playoffs · Semifinals — In Progress"), or an empty state with "+ New Season"
 * when there is none; then the previous seasons, newest first, each with its champion. Once the
 * current season is complete, "+ New Season" sits beside its heading.
 *
 * "+ New Season" opens a dialog. When the league has a season before, a checkbox (checked by
 * default) copies that season's teams with their latest ratings, conferences, divisions, and
 * schedule and playoff settings; unchecked, the season starts empty. fbsim-core's
 * `League.addSeason()` only starts an empty season (doc/fbsim-core-requests.md, request 19).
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

  constructor() {
    super(template);
    const dialog = this.el('season-list-view__dialog');
    for (const id of ['new', 'new-after']) {
      this.el(`season-list-view__${id}`).addEventListener('click', () => this.openDialog());
    }
    dialog.addEventListener('dialog-confirm', (event) => {
      event.stopPropagation();
      if (dialog.hasAttribute('busy')) return;
      dialog.setAttribute('busy', '');
      const from = this.latestYear;
      const copy = this.el<WACTCheckbox>('season-list-view__copy').checked;
      const intent: SeasonCreateIntent = { type: 'season-create' };
      if (from !== null && copy) intent.copyFrom = from;
      emit<SeasonCreateIntent>(this, 'wact-league-intent', intent, { composed: true });
    });
    dialog.addEventListener('dialog-cancel', (event) => event.stopPropagation());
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
    const dialog = this.el('season-list-view__dialog');
    dialog.removeAttribute('busy');
    if (!error) dialog.removeAttribute('open');
    const ribbon = this.el('season-list-view__error');
    ribbon.textContent = error ?? '';
    ribbon.hidden = !error;
  }

  private openDialog(): void {
    const from = this.latestYear;
    const copy = this.el<WACTCheckbox>('season-list-view__copy');
    copy.hidden = from === null;
    copy.checked = true;
    copy.setAttribute('label', `Copy from the ${from ?? ''} season`);
    const next = from === null ? null : from + 1;
    this.el('season-list-view__dialog').setAttribute(
      'heading',
      next === null ? 'Start a New Season?' : `Start the ${next} Season?`,
    );
    this.el('season-list-view__dialog-body').textContent =
      from === null
        ? 'The season starts empty: add teams from your league to it next.'
        : 'Copying brings over its teams with their latest ratings, its conferences and divisions, and its schedule and playoff settings. Without it, the season starts empty.';
    this.el('season-list-view__dialog-detail').textContent =
      'The season starts in the pre-season, ready for its schedule.';
    this.el('season-list-view__dialog').setAttribute('open', '');
  }

  private navigate(route: string): void {
    emit<BreadcrumbNavigateDetail>(this, 'breadcrumb-navigate', { route }, { composed: true });
  }

  /** Where a season stands, under its year. */
  private statusText(season: SeasonData): string {
    const phase = seasonPhase(season);
    if (phase === 'pre-season') return 'Pre-Season';
    if (phase === 'regular-season') return weekStageText(season.weeks) ?? 'Regular Season';
    if (phase === 'regular-season-complete') return 'Regular Season Complete';
    if (phase === 'playoffs') {
      return `Playoffs · ${playoffsStageText(playoffsLayout(season.playoffs, season.conferences))}`;
    }
    const champion = playoffsChampion(season.playoffs);
    const name = champion === null ? null : season.teams.get(champion)?.name;
    return name ? `Completed · Champion: ${name}` : 'Completed';
  }

  private card(season: SeasonData, current: boolean): HTMLElement {
    const card = document.createElement('wact-card');
    card.setAttribute('interactive', 'link');
    card.setAttribute('chevron', '');
    card.setAttribute('heading', String(season.year));
    card.setAttribute(
      'subheading',
      current ? `Current Season · ${this.statusText(season)}` : this.statusText(season),
    );
    card.dataset.year = String(season.year);
    return card;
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
      const fresh = this.card(current, true);
      for (const name of ['heading', 'subheading']) {
        card.setAttribute(name, fresh.getAttribute(name) ?? '');
      }
      card.dataset.year = String(current.year);
    }

    const previous = [...(this._seasons ?? [])].sort((a, b) => b.year - a.year);
    this.el('season-list-view__no-previous').hidden = previous.length > 0;
    this.el('season-list-view__previous-list').replaceChildren(
      ...previous.map((season) => {
        const item = document.createElement('li');
        item.append(this.card(season, false));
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

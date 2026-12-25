import type {
  FootballTeam,
  LeagueSeasonMatchup,
  LeagueSeasonWeek,
} from '@whatsacomputertho/fbsim-core/web';
import type { TeamMark } from '../components/wact-team-mark.js';
import type { BreadcrumbNavigateDetail } from '../components/wact-page-header.js';
import type { WACTMatchupCard } from '../components/wact-matchup-card.js';
import { WACTElement } from '../components/wact-element.js';
import { emit } from '../components/shared.js';
import {
  currentWeekIndex,
  playoffsChampion,
  weekComplete,
  weekStarted,
} from '../components/core-stand-ins.js';
import type { SeasonData } from '../components/core-stand-ins.js';
import { regularSeasonPhase, seasonActions, SeasonActionsMenu } from './season-actions.js';
import type { SeasonPhase } from './season-actions.js';

/** A season team as the views take it: fbsim-core's team with the UI's logo and color. */
export type SeasonTeam = FootballTeam & TeamMark;

const PHASES: readonly SeasonPhase[] = [
  'pre-season',
  'regular-season',
  'regular-season-complete',
  'playoffs',
  'complete',
];

/** A week's status as the season views show it. */
export function weekStatusText(week: LeagueSeasonWeek): 'Final' | 'In Progress' | 'Pending' {
  if (weekComplete(week)) return 'Final';
  return weekStarted(week) ? 'In Progress' : 'Pending';
}

/**
 * Where the season stands, for a subtitle: "Pre-Season", "Regular Season · Week 8 of 9",
 * "Regular Season · Complete", "Playoffs" or "Complete".
 */
export function seasonStageText(phase: SeasonPhase, weeks: readonly LeagueSeasonWeek[]): string {
  if (phase === 'pre-season') return 'Pre-Season';
  if (phase === 'playoffs') return 'Playoffs';
  if (phase === 'complete') return 'Complete';
  const current = currentWeekIndex([...weeks]);
  return current === null
    ? 'Regular Season · Complete'
    : `Regular Season · Week ${current + 1} of ${weeks.length}`;
}

/**
 * The current week and how it stands: "Week 8 of 9 — In Progress", "Week 1 of 4 — Not
 * Started"; null with no weeks or once every week is complete.
 */
export function weekStageText(weeks: readonly LeagueSeasonWeek[]): string | null {
  const current = currentWeekIndex([...weeks]);
  if (current === null) return null;
  const status = weekStatusText(weeks[current]);
  return `Week ${current + 1} of ${weeks.length} — ${status === 'Pending' ? 'Not Started' : status}`;
}

/**
 * TEMPORARY stand-in for the phase of a season value (`League.seasons`, `League.currentSeason`),
 * which only the `LeagueSeason` class can tell (`started`, `regularSeasonComplete`, `complete`)
 * and a league gives as plain data (doc/fbsim-core-requests.md, request 19).
 */
export function seasonPhase(season: SeasonData): SeasonPhase {
  if (season.weeks.length === 0) return 'pre-season';
  if (season.playoffs.teams.teams.size > 0) {
    return playoffsChampion(season.playoffs) === null ? 'playoffs' : 'complete';
  }
  return currentWeekIndex(season.weeks) === null ? 'regular-season-complete' : 'regular-season';
}

/** "Seasons / 2025 / …": the crumbs every season view starts with. */
export const SEASON_CRUMBS = (prefix: string): string => `
  <wact-breadcrumb href="/league/seasons">Seasons</wact-breadcrumb>
  <wact-breadcrumb id="${prefix}__crumb-season"></wact-breadcrumb>`;

/** The header's season actions menu, its trigger an icon button. */
export const SEASON_ACTIONS_MENU = (prefix: string): string => `
  <wact-menu id="${prefix}__actions" slot="actions" hidden>
    <wact-button slot="trigger" tooltip="Season actions"><span aria-hidden="true">&#x22EF;</span><span class="visually-hidden">Season actions</span></wact-button>
  </wact-menu>`;

/** The simulate actions' confirmation dialog. */
export const SEASON_ACTION_PARTS = (prefix: string): string => `
  <wact-dialog id="${prefix}__dialog"></wact-dialog>`;

export const SEASON_VIEW_CSS = `
  :host {
    display: block;
  }

  [hidden] {
    display: none !important;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;

/**
 * What the season views share (layer 4): the season's `weeks` and `teams` as fbsim-core gives
 * them, the `year` and `phase` attributes, the season actions menu and its dialog, an error
 * ribbon for a simulate action that failed, and one render per batch of property sets.
 *
 * A subclass's template holds, by its id prefix: `__header` (`wact-page-header`, with
 * `SEASON_CRUMBS`), `__crumb-season`, `__error` (a
 * `wact-feedback-ribbon tone="error" removable hidden`), `__body` and `__skeleton`. A view with
 * the season actions menu adds `SEASON_ACTIONS_MENU` to its header and `SEASON_ACTION_PARTS`.
 * A view that needs more values than the weeks and teams says when it has them (`dataReady`).
 */
export abstract class SeasonView extends WACTElement {
  private _weeks: LeagueSeasonWeek[] | null = null;
  private _teams: ReadonlyMap<number, SeasonTeam> | null = null;
  private renderQueued = false;
  private actions: SeasonActionsMenu | null = null;

  /** The id prefix of the subclass's template parts. */
  protected abstract get partPrefix(): string;

  /** Renders the view's own parts once `weeks` and `teams` are set. */
  protected abstract renderBody(
    weeks: LeagueSeasonWeek[],
    teams: ReadonlyMap<number, SeasonTeam>,
  ): void;

  /** Renders the header for what is known so far (`weeks` may still be `null`). */
  protected abstract renderHeader(): void;

  /** Whether the view's own values, beyond the weeks and teams, are set. */
  protected get dataReady(): boolean {
    return true;
  }

  get year(): number {
    return Number(this.getAttribute('year')) || 0;
  }

  set year(value: number) {
    this.setAttribute('year', String(value));
  }

  /** The `phase` attribute, or else the phase the weeks show (`regularSeasonPhase`). */
  get phase(): SeasonPhase {
    const phase = this.getAttribute('phase') as SeasonPhase | null;
    return phase && PHASES.includes(phase) ? phase : regularSeasonPhase(this._weeks ?? []);
  }

  set phase(value: SeasonPhase) {
    this.setAttribute('phase', value);
  }

  /** The season's weeks (`LeagueSeason.weeks`). */
  get weeks(): LeagueSeasonWeek[] | null {
    return this._weeks;
  }

  set weeks(value: LeagueSeasonWeek[] | null) {
    this._weeks = value;
    this.queueRender();
  }

  /** The season's teams by id, each with its logo and color. */
  get teams(): ReadonlyMap<number, SeasonTeam> | null {
    return this._teams;
  }

  set teams(value: ReadonlyMap<number, SeasonTeam> | null) {
    this._teams = value;
    this.queueRender();
  }

  /**
   * The page finished the simulate action it was asked for: closes the dialog. With `error`,
   * it failed, and the message shows in a ribbon at the top of the view.
   */
  settleAction(error?: string): void {
    this.actions?.settle();
    const ribbon = this.byName('error');
    ribbon.textContent = error ?? '';
    ribbon.hidden = !error;
  }

  protected byName<T extends Element = HTMLElement>(name: string): T {
    return this.el<T>(`${this.partPrefix}__${name}`);
  }

  protected get seasonRoute(): string {
    return `/league/seasons/${this.year}`;
  }

  protected navigate(route: string): void {
    emit<BreadcrumbNavigateDetail>(this, 'breadcrumb-navigate', { route }, { composed: true });
  }

  /** A card for a matchup, its teams looked up; it remembers its week and index. */
  protected matchupCard(
    matchup: LeagueSeasonMatchup,
    teams: ReadonlyMap<number, SeasonTeam>,
    week: number,
    index: number,
  ): WACTMatchupCard {
    const card = document.createElement('wact-matchup-card') as WACTMatchupCard;
    const away = teams.get(matchup.away_team) ?? null;
    const home = teams.get(matchup.home_team) ?? null;
    card.matchup = matchup;
    card.awayTeam = away;
    card.homeTeam = home;
    card.awayMark = away ? { logo: away.logo, color: away.color } : null;
    card.homeMark = home ? { logo: home.logo, color: home.color } : null;
    card.dataset.week = String(week);
    card.dataset.index = String(index);
    return card;
  }

  protected queueRender(): void {
    if (this.renderQueued) return;
    this.renderQueued = true;
    // A microtask batches the page's property sets, and lets nested elements upgrade first.
    queueMicrotask(() => {
      this.renderQueued = false;
      if (!this._initialized) return;
      this.render();
      this.resolveReady();
    });
  }

  private render(): void {
    const weeks = this._weeks;
    const teams = this._teams;
    const ready = weeks !== null && teams !== null && this.dataReady;
    this.byName('body').setAttribute('aria-busy', String(!ready));
    this.byName('skeleton').hidden = ready;
    const crumb = this.byName('crumb-season');
    crumb.textContent = String(this.year);
    crumb.setAttribute('href', this.seasonRoute);
    this.renderHeader();
    if (!ready || weeks === null || teams === null) return;
    this.actions?.update(seasonActions(this.phase, { year: this.year, weeks, teams }));
    this.renderBody(weeks, teams);
  }

  attributeChangedCallback(): void {
    this.queueRender();
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    const menu = this.byName('actions') as HTMLElement | null;
    if (menu) {
      this.actions = new SeasonActionsMenu({ host: this, menu, dialog: this.byName('dialog') });
    }
    // A dismissed error only hides, so the next one can show in the same place.
    this.byName('error').addEventListener('ribbon-dismiss', (event) => {
      event.preventDefault();
      (event.currentTarget as HTMLElement).hidden = true;
    });
    this.queueRender();
  }
}

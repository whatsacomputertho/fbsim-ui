import type { LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import type { BreadcrumbNavigateDetail } from '../wact-page-header.js';
import type { WACTMatchupCard } from '../wact-matchup-card.js';
import type { WACTMatchupList } from '../wact-matchup-list.js';
import { SPACING_CSS, TYPEFACE_CSS, COLOR_CSS } from '../../styles/index.js';
import { emit } from '../shared.js';
import {
  SEASON_ACTION_PARTS,
  SEASON_ACTIONS_MENU,
  SEASON_CRUMBS,
  SEASON_VIEW_CSS,
  SeasonView,
  weekStatusText,
} from './season-view.js';
import type { SeasonTeam } from './season-view.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #week-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
      margin-top: var(--wact-sys-spacing-lg);
    }

    #week-view__pager {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: var(--wact-sys-spacing-sm);
    }

    #week-view__prev {
      justify-self: start;
    }

    #week-view__next {
      justify-self: end;
    }

    /* A missing neighbour keeps its place, so the position stays centred. */
    #week-view__pager .absent {
      visibility: hidden;
    }

    #week-view__position {
      color: var(--wact-sys-color-on-surface-variant);
      font-size: var(--wact-sys-typeface-body-small-size);
      text-align: center;
    }
  </style>
  <wact-page-header id="week-view__header" heading="Week">
    ${SEASON_CRUMBS('week-view')}
    <wact-breadcrumb id="week-view__crumb-schedule">Schedule</wact-breadcrumb>
    <wact-breadcrumb id="week-view__crumb-week"></wact-breadcrumb>
    ${SEASON_ACTIONS_MENU('week-view')}
  </wact-page-header>
  <div id="week-view__body" aria-busy="true">
    <wact-feedback-ribbon id="week-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <nav id="week-view__pager" aria-label="Weeks" hidden>
      <wact-button id="week-view__prev"><span aria-hidden="true">&#x2039;</span> <span id="week-view__prev-label"></span></wact-button>
      <span id="week-view__position"></span>
      <wact-button id="week-view__next"><span id="week-view__next-label"></span> <span aria-hidden="true">&#x203A;</span></wact-button>
    </nav>
    <wact-skeleton id="week-view__skeleton" shape="row" lines="2"></wact-skeleton>
    <wact-matchup-list id="week-view__matchups" label="Matchups" hidden></wact-matchup-list>
  </div>
  ${SEASON_ACTION_PARTS('week-view')}
`;

/**
 * One week of the regular season (layer 4): the page header with the season actions menu, a
 * pager to the weeks either side ("‹ Week 7 · Week 8 of 9 · Week 9 ›"), and the week's games
 * as `wact-matchup-card`s in a `wact-matchup-list` ("1 of 2 final").
 *
 * Attributes:
 * - `year`: the season.
 * - `week`: the week's number, as in its route (1 for the first week).
 * - `phase`: the season's phase for the actions menu (`pre-season`, `regular-season`,
 *   `regular-season-complete`, `playoffs`, `complete`); without it, it follows the weeks.
 *
 * Properties (fbsim-core values, as the page has them): `weeks` (`LeagueSeason.weeks`) and
 * `teams` (each `FootballTeam` by id, with its logo and color). Until both are set,
 * placeholders show and the body is `aria-busy`.
 *
 * Method `settleAction(error?)`: the simulate action the page was asked for is done (or failed,
 * with the message to show).
 *
 * Events (bubble, composed): `breadcrumb-navigate { route }` from the breadcrumbs, the pager, a
 * game (its matchup view) and the menu's view items; `wact-league-intent` (`SeasonSimIntent`)
 * after a simulate action is confirmed.
 */
export class WACTWeekView extends SeasonView {
  static readonly tagName = 'wact-week-view' as const;
  static readonly observedAttributes = ['year', 'week', 'phase'] as const;

  constructor() {
    super(template);
    this.byName('prev').addEventListener('click', () =>
      this.navigate(this.weekRoute(this.week - 1)),
    );
    this.byName('next').addEventListener('click', () =>
      this.navigate(this.weekRoute(this.week + 1)),
    );
    this.byName('matchups').addEventListener('matchup-open', (event) => {
      event.stopPropagation();
      const card = event.target as WACTMatchupCard;
      this.navigate(`${this.weekRoute(this.week)}/matchups/${card.dataset.index}`);
    });
  }

  protected get partPrefix(): string {
    return 'week-view';
  }

  get week(): number {
    return Number(this.getAttribute('week')) || 1;
  }

  set week(value: number) {
    this.setAttribute('week', String(value));
  }

  private weekRoute(week: number): string {
    return `${this.seasonRoute}/weeks/${week}`;
  }

  private navigate(route: string): void {
    emit<BreadcrumbNavigateDetail>(this, 'breadcrumb-navigate', { route }, { composed: true });
  }

  /** The week shown, or `undefined` while the weeks are unknown or it does not exist. */
  private get shown(): LeagueSeasonWeek | undefined {
    return this.weeks?.[this.week - 1];
  }

  protected renderHeader(): void {
    const { week } = this;
    this.byName('crumb-schedule').setAttribute('href', `${this.seasonRoute}/schedule`);
    this.byName('crumb-week').textContent = `Week ${week}`;
    const header = this.byName('header');
    header.setAttribute('heading', `Week ${week}`);
    const shown = this.shown;
    const status = shown ? weekStatusText(shown) : null;
    header.setAttribute(
      'subheading',
      [`${this.year} Season`, 'Regular Season', status === 'Final' ? 'Complete' : status]
        .filter(Boolean)
        .join(' · '),
    );
  }

  protected renderBody(weeks: LeagueSeasonWeek[], teams: ReadonlyMap<number, SeasonTeam>): void {
    const { week } = this;
    const count = weeks.length;
    const prev = this.byName('prev');
    const next = this.byName('next');
    this.byName('prev-label').textContent = `Week ${week - 1}`;
    this.byName('next-label').textContent = `Week ${week + 1}`;
    prev.classList.toggle('absent', week <= 1);
    next.classList.toggle('absent', week >= count);
    prev.toggleAttribute('disabled', week <= 1);
    next.toggleAttribute('disabled', week >= count);
    this.byName('position').textContent = `Week ${week} of ${count}`;
    this.byName('pager').hidden = false;

    const list = this.byName<WACTMatchupList>('matchups');
    const matchups = this.shown?.matchups ?? [];
    list.replaceChildren(
      ...matchups.map((matchup, index) => this.matchupCard(matchup, teams, week, index)),
    );
    const finals = matchups.filter((matchup) => matchup.context.game_over).length;
    list.setAttribute('meta', `${finals} of ${matchups.length} final`);
    list.hidden = false;
  }
}

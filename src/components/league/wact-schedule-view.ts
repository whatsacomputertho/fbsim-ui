import type { LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import type { BreadcrumbNavigateDetail } from '../wact-page-header.js';
import type { WACTMatchupCard } from '../wact-matchup-card.js';
import type { WACTMatchupList } from '../wact-matchup-list.js';
import { SPACING_CSS } from '../../styles/index.js';
import { currentWeekIndex, weekComplete } from '../core-stand-ins.js';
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
    ${SPACING_CSS}
    ${SEASON_VIEW_CSS}

    #schedule-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-xl);
      margin-top: var(--wact-sys-spacing-lg);
    }

    #schedule-view__tiles {
      display: grid;
      /* Wide enough for "Week 10" and "In Progress" on one line each at the card's type. */
      grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
      gap: var(--wact-sys-spacing-sm);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    #schedule-view__tiles wact-card {
      display: block;
      min-height: 48px;
      text-align: center;
    }
  </style>
  <wact-page-header id="schedule-view__header" heading="Schedule">
    ${SEASON_CRUMBS('schedule-view')}
    <wact-breadcrumb>Schedule</wact-breadcrumb>
    ${SEASON_ACTIONS_MENU('schedule-view')}
  </wact-page-header>
  <div id="schedule-view__body" aria-busy="true">
    <wact-feedback-ribbon id="schedule-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="schedule-view__skeleton" shape="card"></wact-skeleton>
    <wact-section id="schedule-view__weeks" label="Weeks" hidden>
      <span id="schedule-view__weeks-meta" slot="meta"></span>
      <ul id="schedule-view__tiles"></ul>
    </wact-section>
    <wact-matchup-list id="schedule-view__current" action-label="View week →" hidden></wact-matchup-list>
    <wact-empty-state id="schedule-view__empty" message="No schedule yet" hidden>
      <wact-button id="schedule-view__generate" slot="action" variant="primary">Generate Schedule</wact-button>
    </wact-empty-state>
  </div>
  ${SEASON_ACTION_PARTS('schedule-view')}
`;

/**
 * A season's regular-season schedule (layer 4): the page header with the season actions menu,
 * a tile for every week (`wact-card`: its status as the subheading, the current week `active`,
 * finished weeks `recessed`, weeks to come `subdued`), then the current week's games in a
 * `wact-matchup-list` with "View week →". A season with no schedule yet shows an empty state
 * with Generate Schedule.
 *
 * The current week is the first one not complete (the only one fbsim-core will simulate next),
 * or the last week once all are complete.
 *
 * Attributes: `year`; `phase` (for the actions menu; without it, it follows the weeks).
 * Properties (fbsim-core values, as the page has them): `weeks` (`LeagueSeason.weeks`) and
 * `teams` (each `FootballTeam` by id, with its logo and color). Until both are set,
 * placeholders show and the body is `aria-busy`.
 * Method `settleAction(error?)`: as on `wact-week-view`.
 *
 * Events (bubble, composed): `breadcrumb-navigate { route }` from the breadcrumbs, a week tile,
 * View week, a game (its matchup view), Generate Schedule and the menu's view items;
 * `wact-league-intent` (`SeasonSimIntent`) after a simulate action is confirmed.
 */
export class WACTScheduleView extends SeasonView {
  static readonly tagName = 'wact-schedule-view' as const;
  static readonly observedAttributes = ['year', 'phase'] as const;

  constructor() {
    super(template);
    this.byName('tiles').addEventListener('card-activate', (event) => {
      event.stopPropagation();
      const tile = event.target as HTMLElement;
      this.navigate(this.weekRoute(Number(tile.dataset.week)));
    });
    const current = this.byName('current');
    current.addEventListener('section-action', (event) => {
      event.stopPropagation();
      this.navigate(this.weekRoute(Number(current.dataset.week)));
    });
    current.addEventListener('matchup-open', (event) => {
      event.stopPropagation();
      const card = event.target as WACTMatchupCard;
      this.navigate(`${this.weekRoute(Number(card.dataset.week))}/matchups/${card.dataset.index}`);
    });
    this.byName('generate').addEventListener('click', () =>
      this.navigate(`${this.seasonRoute}/schedule/new`),
    );
  }

  protected get partPrefix(): string {
    return 'schedule-view';
  }

  private weekRoute(week: number): string {
    return `${this.seasonRoute}/weeks/${week}`;
  }

  private navigate(route: string): void {
    emit<BreadcrumbNavigateDetail>(this, 'breadcrumb-navigate', { route }, { composed: true });
  }

  /** The current week's index: the first not complete, else the last; `null` with no weeks. */
  private currentIndex(weeks: LeagueSeasonWeek[]): number | null {
    if (weeks.length === 0) return null;
    return currentWeekIndex(weeks) ?? weeks.length - 1;
  }

  protected renderHeader(): void {
    const weeks = this.weeks;
    const parts = [`${this.year} Season`, 'Regular Season'];
    if (weeks && weeks.length > 0) {
      const current = currentWeekIndex(weeks);
      parts.push(current === null ? 'Complete' : `Week ${current + 1} of ${weeks.length}`);
    }
    this.byName('header').setAttribute('subheading', parts.join(' · '));
  }

  protected renderBody(weeks: LeagueSeasonWeek[], teams: ReadonlyMap<number, SeasonTeam>): void {
    const current = this.currentIndex(weeks);
    const empty = current === null;
    this.byName('empty').hidden = !empty;
    this.byName('weeks').hidden = empty;
    const list = this.byName<WACTMatchupList>('current');
    list.hidden = empty;
    if (current === null) return;

    const complete = weeks.filter(weekComplete).length;
    this.byName('weeks-meta').textContent = `${complete} of ${weeks.length} complete`;
    this.byName('tiles').replaceChildren(
      ...weeks.map((week, index) => {
        const item = document.createElement('li');
        const tile = document.createElement('wact-card');
        const status = weekStatusText(week);
        tile.setAttribute('interactive', 'link');
        tile.setAttribute('heading', `Week ${index + 1}`);
        tile.setAttribute('subheading', status);
        tile.dataset.week = String(index + 1);
        if (index === current) tile.setAttribute('active', '');
        else if (status === 'Final') tile.setAttribute('recessed', '');
        else if (status === 'Pending') tile.setAttribute('subdued', '');
        item.append(tile);
        return item;
      }),
    );

    const week = weeks[current];
    const number = current + 1;
    list.dataset.week = String(number);
    list.setAttribute('label', `Week ${number} — ${weekStatusText(week)}`);
    list.replaceChildren(
      ...week.matchups.map((matchup, index) => this.matchupCard(matchup, teams, number, index)),
    );
    const finals = week.matchups.filter((matchup) => matchup.context.game_over).length;
    list.setAttribute('meta', `${finals} of ${week.matchups.length} final`);
  }
}

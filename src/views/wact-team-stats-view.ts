import type { LeagueSeasonWeek, OffensiveStats } from '@whatsacomputertho/fbsim-core/web';
import type { TabChangeDetail } from '../components/wact-tabs.js';
import type { TableSortChangeDetail } from '../components/wact-table.js';
import type { TableSortDirection } from '../components/wact-th.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import {
  completionRate,
  teamStatTotals,
  weekStarted,
  yardsPerCarry,
} from '../components/core-stand-ins.js';
import { teamName } from '../components/shared.js';
import { WACTElement } from '../components/wact-element.js';
import { SEASON_VIEW_CSS } from './season-view.js';
import type { SeasonTeam } from './season-view.js';

export type TeamStatsScope = 'season' | 'all-time';
export type TeamStatsCategory = 'passing' | 'rushing' | 'receiving';

/** A stat column: its header, what it shows, and the number it sorts by. */
interface Column {
  label: string;
  /** The header read out in full, when the label is short. */
  spoken?: string;
  text: (stats: OffensiveStats) => string;
  key: (stats: OffensiveStats) => number;
}

const number = (value: number): string => value.toLocaleString('en-US');
const count = (pick: (stats: OffensiveStats) => number): Pick<Column, 'text' | 'key'> => ({
  text: (stats) => number(pick(stats)),
  key: pick,
});

const COLUMNS: Record<TeamStatsCategory, Column[]> = {
  passing: [
    {
      label: 'Comp',
      spoken: 'Completions / Attempts',
      text: ({ passing }) => `${passing.completions}/${passing.attempts}`,
      key: ({ passing }) => passing.completions,
    },
    {
      label: 'Pct',
      spoken: 'Completion percentage',
      text: ({ passing }): string => {
        const rate = completionRate(passing);
        return rate === null ? '—' : `${(rate * 100).toFixed(1)}%`;
      },
      key: ({ passing }) => completionRate(passing) ?? -1,
    },
    { label: 'Yds', spoken: 'Yards', ...count(({ passing }) => passing.yards) },
    { label: 'TD', spoken: 'Touchdowns', ...count(({ passing }) => passing.touchdowns) },
    { label: 'Int', spoken: 'Interceptions', ...count(({ passing }) => passing.interceptions) },
  ],
  rushing: [
    { label: 'Att', spoken: 'Attempts', ...count(({ rushing }) => rushing.rushes) },
    { label: 'Yds', spoken: 'Yards', ...count(({ rushing }) => rushing.yards) },
    {
      label: 'YPC',
      spoken: 'Yards per carry',
      text: ({ rushing }) => yardsPerCarry(rushing)?.toFixed(2) ?? '—',
      key: ({ rushing }) => yardsPerCarry(rushing) ?? -Infinity,
    },
    { label: 'TD', spoken: 'Touchdowns', ...count(({ rushing }) => rushing.touchdowns) },
    { label: 'Fum', spoken: 'Fumbles', ...count(({ rushing }) => rushing.fumbles) },
  ],
  receiving: [
    { label: 'Rec', spoken: 'Receptions', ...count(({ receiving }) => receiving.receptions) },
    { label: 'Tgt', spoken: 'Targets', ...count(({ receiving }) => receiving.targets) },
    { label: 'Yds', spoken: 'Yards', ...count(({ receiving }) => receiving.yards) },
    { label: 'TD', spoken: 'Touchdowns', ...count(({ receiving }) => receiving.touchdowns) },
    { label: 'Fum', spoken: 'Fumbles', ...count(({ receiving }) => receiving.fumbles) },
  ],
};

const CATEGORY_LABELS: Record<TeamStatsCategory, string> = {
  passing: 'Passing',
  rushing: 'Rushing',
  receiving: 'Receiving',
};

/** The # and Team columns come before the stats. */
const LEADING = 2;
interface Sort {
  /** The sorted column, counting from #. */
  column: number;
  direction: TableSortDirection;
}

/** Each category starts sorted by yards, the most first. */
function defaultSort(category: TeamStatsCategory): Sort {
  const yards = COLUMNS[category].findIndex((column) => column.label === 'Yds');
  return { column: LEADING + yards, direction: 'descending' };
}

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #team-stats-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
      margin-top: var(--wact-sys-spacing-lg);
    }
  </style>
  <wact-page-header id="team-stats-view__header" heading="Team Stats">
    <wact-breadcrumb id="team-stats-view__crumb-1"></wact-breadcrumb>
    <wact-breadcrumb id="team-stats-view__crumb-2"></wact-breadcrumb>
    <wact-breadcrumb id="team-stats-view__crumb-3"></wact-breadcrumb>
  </wact-page-header>
  <div id="team-stats-view__body" aria-busy="true">
    <wact-tabs id="team-stats-view__tabs" aria-label="Stat category" selected="passing">
      <wact-tab value="passing">Passing</wact-tab>
      <wact-tab value="rushing">Rushing</wact-tab>
      <wact-tab value="receiving">Receiving</wact-tab>
    </wact-tabs>
    <wact-skeleton id="team-stats-view__skeleton" shape="row" lines="4"></wact-skeleton>
    <wact-table id="team-stats-view__table" sticky-first hidden>
      <wact-thead><wact-tr id="team-stats-view__head"></wact-tr></wact-thead>
      <wact-tbody id="team-stats-view__rows"></wact-tbody>
      <wact-empty-state slot="empty" message="No games played yet"></wact-empty-state>
    </wact-table>
  </div>
`;

/**
 * Team stats (layer 4): a `wact-tabs` bar (Passing / Rushing / Receiving) over one sortable
 * `wact-table` of every team's totals in that category, ranked; each tab starts by yards, the
 * most first, and pressing a header sorts by its column (the # column follows the order). The
 * same view serves a season and the league's whole history.
 *
 * Attributes:
 * - `scope`: `season` (default; "Seasons / 2025 / Team Stats", "2025 Season · Through Week 8")
 *   or `all-time` ("Dashboard / Teams / Stats", "4 Seasons · 2022–2025").
 * - `year`: the season, for the `season` scope.
 * - `category`: the selected tab (`passing`, `rushing` or `receiving`); the tabs set it.
 *
 * Properties (fbsim-core values, as the page has them):
 * - `weeks`: the weeks to total, `LeagueSeason.weeks` (for all time, every season's weeks, one
 *   after another). Only finished games count.
 * - `teams`: the teams by id, for their names and marks (with their logo and color).
 * - `years`: for all time, the seasons' years.
 * Until `weeks` and `teams` are set, placeholders show and the body is `aria-busy`.
 *
 * Events (bubble, composed): `breadcrumb-navigate { route }` from the breadcrumbs.
 */
export class WACTTeamStatsView extends WACTElement {
  static readonly tagName = 'wact-team-stats-view' as const;
  static readonly observedAttributes = ['scope', 'year', 'category'] as const;

  private _weeks: LeagueSeasonWeek[] | null = null;
  private _teams: ReadonlyMap<number, SeasonTeam> | null = null;
  private _years: number[] = [];
  /** The sort the user chose, or null for the category's default. */
  private chosenSort: Sort | null = null;
  private renderQueued = false;

  constructor() {
    super(template);
    this.el('team-stats-view__tabs').addEventListener('tab-change', (event) => {
      event.stopPropagation();
      this.chosenSort = null;
      this.category = (event as CustomEvent<TabChangeDetail>).detail.value as TeamStatsCategory;
    });
    this.el('team-stats-view__table').addEventListener('sort-change', (event) => {
      // The view sorts, so the # column can follow the new order.
      event.preventDefault();
      event.stopPropagation();
      const { column, direction } = (event as CustomEvent<TableSortChangeDetail>).detail;
      if (column < LEADING) return;
      this.chosenSort = { column, direction };
      this.queueRender();
    });
  }

  get scope(): TeamStatsScope {
    return this.getAttribute('scope') === 'all-time' ? 'all-time' : 'season';
  }

  set scope(value: TeamStatsScope) {
    this.setAttribute('scope', value);
  }

  get year(): number {
    return Number(this.getAttribute('year')) || 0;
  }

  set year(value: number) {
    this.setAttribute('year', String(value));
  }

  get category(): TeamStatsCategory {
    const value = this.getAttribute('category') as TeamStatsCategory | null;
    return value && value in COLUMNS ? value : 'passing';
  }

  set category(value: TeamStatsCategory) {
    this.setAttribute('category', value);
  }

  get weeks(): LeagueSeasonWeek[] | null {
    return this._weeks;
  }

  set weeks(value: LeagueSeasonWeek[] | null) {
    this._weeks = value;
    this.queueRender();
  }

  get teams(): ReadonlyMap<number, SeasonTeam> | null {
    return this._teams;
  }

  set teams(value: ReadonlyMap<number, SeasonTeam> | null) {
    this._teams = value;
    this.queueRender();
  }

  get years(): number[] {
    return [...this._years];
  }

  set years(value: readonly number[] | null) {
    this._years = [...(value ?? [])];
    this.queueRender();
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
    this.renderHeader();
    const tabs = this.el('team-stats-view__tabs');
    if (tabs.getAttribute('selected') !== this.category)
      tabs.setAttribute('selected', this.category);
    const weeks = this._weeks;
    const teams = this._teams;
    const ready = weeks !== null && teams !== null;
    this.el('team-stats-view__body').setAttribute('aria-busy', String(!ready));
    this.el('team-stats-view__skeleton').hidden = ready;
    const table = this.el('team-stats-view__table');
    table.hidden = !ready;
    if (!ready) return;
    table.setAttribute('caption', `${CATEGORY_LABELS[this.category]} stats`);
    this.renderHead();
    this.renderRows(weeks, teams);
  }

  private renderHeader(): void {
    const crumbs = [1, 2, 3].map((n) => this.el(`team-stats-view__crumb-${n}`));
    const header = this.el('team-stats-view__header');
    if (this.scope === 'all-time') {
      setCrumbs(crumbs, [
        ['Dashboard', '/league'],
        ['Teams', '/league/teams'],
        ['Stats', null],
      ]);
      header.setAttribute('heading', 'All-Time Team Stats');
      const years = [...this._years].sort((a, b) => a - b);
      const span =
        years.length === 0
          ? ''
          : years.length === 1
            ? String(years[0])
            : `${years[0]}–${years[years.length - 1]}`;
      header.setAttribute(
        'subheading',
        years.length === 0
          ? ''
          : `${years.length} Season${years.length === 1 ? '' : 's'} · ${span}`,
      );
      return;
    }
    setCrumbs(crumbs, [
      ['Seasons', '/league/seasons'],
      [String(this.year), `/league/seasons/${this.year}`],
      ['Team Stats', null],
    ]);
    header.setAttribute('heading', 'Team Stats');
    const weeks = this._weeks ?? [];
    let through = -1;
    weeks.forEach((week, index) => {
      if (weekStarted(week)) through = index;
    });
    header.setAttribute(
      'subheading',
      [`${this.year} Season`, through === -1 ? null : `Through Week ${through + 1}`]
        .filter(Boolean)
        .join(' · '),
    );
  }

  private renderHead(): void {
    const head = this.el('team-stats-view__head');
    const columns = COLUMNS[this.category];
    const headers = [header('#', 'Rank'), header('Team')];
    columns.forEach((column, index) => {
      const th = header(column.label, column.spoken);
      th.setAttribute('numeric', '');
      th.setAttribute('sortable', '');
      if (index + LEADING === this.sort.column) th.setAttribute('sort', this.sort.direction);
      headers.push(th);
    });
    head.replaceChildren(...headers);
  }

  private renderRows(weeks: LeagueSeasonWeek[], teams: ReadonlyMap<number, SeasonTeam>): void {
    const columns = COLUMNS[this.category];
    const sort = this.sort;
    const column =
      columns[sort.column - LEADING] ?? columns[defaultSort(this.category).column - LEADING];
    const sign = sort.direction === 'descending' ? -1 : 1;
    const totals = [...teams.keys()]
      .map((id) => ({ id, stats: teamStatTotals(weeks, id) }))
      .filter((entry): entry is { id: number; stats: OffensiveStats } => entry.stats !== null)
      // Equal values keep the teams in id order.
      .sort((a, b) => sign * (column.key(a.stats) - column.key(b.stats)) || a.id - b.id);
    this.el('team-stats-view__rows').replaceChildren(
      ...totals.map(({ id, stats }, index) => {
        const team = teams.get(id);
        const row = document.createElement('wact-tr');
        const rank = document.createElement('wact-td');
        rank.textContent = String(index + 1);
        const name = document.createElement('wact-td');
        const identity = document.createElement('wact-team-identity');
        identity.setAttribute('size', 'sm');
        identity.setAttribute('name', teamName(team?.name, id));
        if (team?.logo) identity.setAttribute('logo', team.logo);
        if (team?.color) identity.setAttribute('color', team.color);
        name.append(identity);
        row.append(rank, name);
        for (const stat of columns) {
          const td = document.createElement('wact-td');
          td.setAttribute('numeric', '');
          td.textContent = stat.text(stats);
          row.append(td);
        }
        return row;
      }),
    );
  }

  private get sort(): Sort {
    return this.chosenSort ?? defaultSort(this.category);
  }

  attributeChangedCallback(name: string, previous: string | null, value: string | null): void {
    // Another category starts from its own default sort.
    if (name === 'category' && previous !== value) this.chosenSort = null;
    this.queueRender();
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    this.queueRender();
  }
}

function header(label: string, spoken?: string): HTMLElement {
  const th = document.createElement('wact-th');
  if (spoken) {
    const shown = document.createElement('span');
    shown.setAttribute('aria-hidden', 'true');
    shown.textContent = label;
    const read = document.createElement('span');
    read.className = 'visually-hidden';
    read.textContent = spoken;
    th.append(shown, read);
  } else {
    th.textContent = label;
  }
  return th;
}

function setCrumbs(crumbs: HTMLElement[], values: [string, string | null][]): void {
  crumbs.forEach((crumb, index) => {
    const [label, href] = values[index];
    crumb.textContent = label;
    if (href) crumb.setAttribute('href', href);
    else crumb.removeAttribute('href');
  });
}

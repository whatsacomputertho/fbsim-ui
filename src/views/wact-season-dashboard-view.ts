import type {
  LeagueSeasonPlayoffs,
  LeagueSeasonWeek,
  PlayoffPicture,
} from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type { WACTButton } from '../components/wact-button.js';
import type { WACTEmptyState } from '../components/wact-empty-state.js';
import type { WACTMatchupCard } from '../components/wact-matchup-card.js';
import type { WACTMatchupList } from '../components/wact-matchup-list.js';
import type { WACTPlayoffPicture } from '../components/wact-playoff-picture.js';
import type { WACTStandingsTable } from '../components/wact-standings-table.js';
import type { WACTTeamList } from '../components/wact-team-list.js';
import type { TeamMark } from '../components/wact-team-mark.js';
import { currentWeekIndex, matchupWinner, playoffsChampion } from '../components/core-stand-ins.js';
import { conferenceLabel } from '../components/league-labels.js';
import { setOrRemove } from '../components/shared.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import {
  conferenceTag,
  fillSlot,
  latestRound,
  playoffsLayout,
  playoffsStageText,
} from './playoff-bracket-layout.js';
import type { BracketLayout, BracketRound, PlayoffsLayout } from './playoff-bracket-layout.js';
import {
  SEASON_ACTION_PARTS,
  SEASON_ACTIONS_MENU,
  SEASON_CRUMBS,
  SEASON_VIEW_CSS,
  SeasonView,
  weekStageText,
  weekStatusText,
} from './season-view.js';
import type { SeasonTeam } from './season-view.js';
import { listEntries, scheduleBlock, shortPlacementText, unplacedTeams } from './season-teams.js';
import type { Standings } from './season-teams.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #season-dashboard-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-xl);
      margin-top: var(--wact-sys-spacing-lg);
    }

    .stack {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-xl);
    }

    .stack[hidden] {
      display: none;
    }

    /* One pane below 840 px; two side by side from there (spec: single pane below 840dp). */
    .columns {
      display: grid;
      gap: var(--wact-sys-spacing-xl);
      align-items: start;
    }

    @media (min-width: 840px) {
      .columns {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      }
    }

    .link {
      display: block;
      margin-top: var(--wact-sys-spacing-md);
      text-align: center;
      color: var(--wact-sys-color-link);
      font-family: var(--wact-sys-typeface-font-family);
      font-size: var(--wact-sys-typeface-body-medium-size);
    }

    .link[hidden] {
      display: none;
    }
  </style>
  <wact-page-header id="season-dashboard-view__header" heading="Season">
    ${SEASON_CRUMBS('season-dashboard-view')}
    ${SEASON_ACTIONS_MENU('season-dashboard-view')}
  </wact-page-header>
  <div id="season-dashboard-view__body" aria-busy="true">
    <wact-feedback-ribbon id="season-dashboard-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="season-dashboard-view__skeleton" shape="card"></wact-skeleton>

    <div id="season-dashboard-view__pre-season" class="stack" hidden>
      <wact-section label="Teams">
        <span id="season-dashboard-view__teams-meta" slot="meta"></span>
        <wact-button id="season-dashboard-view__add-team" slot="action">+ Add Team</wact-button>
        <wact-team-list id="season-dashboard-view__teams" layout="grid" limit="4" heading-level="3" empty-message="No teams yet. Add teams from your league to fill this season."></wact-team-list>
        <a id="season-dashboard-view__all-teams" class="link" href="#">View all teams <span aria-hidden="true">&#x2192;</span></a>
      </wact-section>
      <wact-section label="Schedule">
        <wact-empty-state id="season-dashboard-view__schedule">
          <wact-button id="season-dashboard-view__generate" slot="action" variant="primary">Generate Schedule</wact-button>
        </wact-empty-state>
      </wact-section>
    </div>

    <div id="season-dashboard-view__regular-season" class="columns" hidden>
      <div>
        <wact-matchup-list id="season-dashboard-view__week" stacked></wact-matchup-list>
        <a id="season-dashboard-view__schedule-link" class="link" href="#">View full schedule <span aria-hidden="true">&#x2192;</span></a>
      </div>
      <wact-section label="Standings">
        <wact-standings-table id="season-dashboard-view__standings" columns="compact" heading-level="3"></wact-standings-table>
      </wact-section>
    </div>

    <div id="season-dashboard-view__playoffs" class="columns" hidden>
      <div>
        <div id="season-dashboard-view__round"></div>
        <a id="season-dashboard-view__bracket-link" class="link" href="#">View full bracket <span aria-hidden="true">&#x2192;</span></a>
      </div>
      <wact-playoff-picture id="season-dashboard-view__picture" columns="playoffs"></wact-playoff-picture>
    </div>

    <div id="season-dashboard-view__complete" class="stack" hidden>
      <wact-section label="Champion">
        <wact-card id="season-dashboard-view__champion-card">
          <wact-team-identity id="season-dashboard-view__champion" size="lg"></wact-team-identity>
        </wact-card>
      </wact-section>
      <div class="columns">
        <wact-section label="Final Standings">
          <wact-standings-table id="season-dashboard-view__final-standings" columns="compact" heading-level="3"></wact-standings-table>
        </wact-section>
        <wact-section label="Playoffs">
          <wact-list id="season-dashboard-view__results" aria-label="Playoff results"></wact-list>
        </wact-section>
      </div>
    </div>
  </div>
  ${SEASON_ACTION_PARTS('season-dashboard-view')}
`;

/**
 * A season's dashboard (layer 4), the season's home page, by `phase`:
 *
 * - **pre-season**: the first four teams as cards, each with where it sits ("East · North",
 *   "Default Conference", "Unassigned"), "+ Add Team" and "View all teams →"; then the schedule,
 *   empty, with Generate Schedule. While the season breaks a structure rule (too few teams, a
 *   team in no division, unequal divisions) the reason shows in its place and Generate
 *   Schedule is disabled. A copied season says so (`copied-from`). No season actions menu.
 * - **regular-season** (and `regular-season-complete`): the current week's games with "View
 *   full schedule →", beside compact standings (the top two of each conference when the
 *   season has conferences).
 * - **playoffs**: the latest round's games (one list per conference with conference
 *   brackets) with "View full bracket →", beside the playoff seeding with each team's round.
 * - **complete**: the champion, the final standings and each round's results.
 *
 * Attributes: `year`; `phase` (without it, it follows the weeks); `copied-from` (the year the
 * season was copied from, which fbsim-core does not record: doc/fbsim-core-requests.md,
 * request 19).
 * Properties (fbsim-core values, as the page has them): `weeks` (`LeagueSeason.weeks`), `teams`
 * (each `FootballTeam` by id, with its logo and color), `conferences`
 * (`LeagueSeason.conferences`), `standings` (`LeagueSeason.standings`), and in the playoffs and
 * after them `playoffs` (`LeagueSeason.playoffs`); in the playoffs also `picture`
 * (`LeagueSeason.playoffPicture(n)` for the season's options). Until the phase's values are
 * set, placeholders show and the body is `aria-busy`.
 * Method `settleAction(error?)`: as on `wact-week-view`.
 *
 * Events (bubble, composed): `breadcrumb-navigate { route }` from the breadcrumbs, a team, a
 * game, the links, + Add Team, Generate Schedule and the menu's view items; `wact-league-intent`
 * (`SeasonSimIntent`) after a simulate action is confirmed.
 */
export class WACTSeasonDashboardView extends SeasonView {
  static readonly tagName = 'wact-season-dashboard-view' as const;
  static readonly observedAttributes = ['year', 'phase', 'copied-from'] as const;

  private _conferences: ConferenceData[] | null = null;
  private _standings: Standings | null = null;
  private _playoffs: LeagueSeasonPlayoffs | null = null;
  private _picture: PlayoffPicture | null = null;

  constructor() {
    super(template);
    const link = (name: string, route: () => string): void => {
      this.byName(name).addEventListener('click', (event) => {
        event.preventDefault();
        this.navigate(route());
      });
    };
    link('all-teams', () => `${this.seasonRoute}/teams`);
    link('add-team', () => `${this.seasonRoute}/teams/new`);
    link('generate', () => `${this.seasonRoute}/schedule/new`);
    link('schedule-link', () => `${this.seasonRoute}/schedule`);
    link('bracket-link', () => `${this.seasonRoute}/playoffs/bracket`);

    const openTeam = (event: Event): void => {
      event.stopPropagation();
      const { id } = (event as CustomEvent<{ id: number }>).detail;
      this.navigate(`${this.seasonRoute}/teams/${id}`);
    };
    for (const name of ['teams', 'standings', 'picture', 'final-standings']) {
      this.byName(name).addEventListener('team-open', openTeam);
    }
    const openGame = (event: Event): void => {
      event.stopPropagation();
      const route = (event.target as HTMLElement).dataset.route;
      if (route) this.navigate(route);
    };
    this.byName('week').addEventListener('matchup-open', openGame);
    this.byName('round').addEventListener('matchup-open', openGame);
    this.byName('results').addEventListener('item-activate', openGame);
  }

  protected get partPrefix(): string {
    return 'season-dashboard-view';
  }

  /** The year the season was copied from, or null. */
  get copiedFrom(): number | null {
    const year = Number(this.getAttribute('copied-from'));
    return this.hasAttribute('copied-from') && year > 0 ? year : null;
  }

  set copiedFrom(value: number | null) {
    setOrRemove(this, 'copied-from', value);
  }

  /** The season's conferences (`LeagueSeason.conferences`). */
  get conferences(): ConferenceData[] | null {
    return this._conferences;
  }

  set conferences(value: ConferenceData[] | null) {
    this._conferences = value;
    this.queueRender();
  }

  /** The season's standings (`LeagueSeason.standings`). */
  get standings(): Standings | null {
    return this._standings;
  }

  set standings(value: Standings | null) {
    this._standings = value;
    this.queueRender();
  }

  /** The season's playoffs (`LeagueSeason.playoffs`), from the playoffs on. */
  get playoffs(): LeagueSeasonPlayoffs | null {
    return this._playoffs;
  }

  set playoffs(value: LeagueSeasonPlayoffs | null) {
    this._playoffs = value;
    this.queueRender();
  }

  /** The playoff picture (`LeagueSeason.playoffPicture(n)`), during the playoffs. */
  get picture(): PlayoffPicture | null {
    return this._picture;
  }

  set picture(value: PlayoffPicture | null) {
    this._picture = value;
    this.queueRender();
  }

  protected get dataReady(): boolean {
    if (this._conferences === null || this._standings === null) return false;
    const phase = this.phase;
    if (phase === 'playoffs') return this._playoffs !== null && this._picture !== null;
    return phase !== 'complete' || this._playoffs !== null;
  }

  private layout(): PlayoffsLayout | null {
    if (!this._playoffs || this._conferences === null) return null;
    if (this._playoffs.teams.teams.size === 0) return null;
    return playoffsLayout(this._playoffs, this._conferences);
  }

  protected renderHeader(): void {
    const header = this.byName('header');
    header.setAttribute('heading', `${this.year} Season`);
    const phase = this.phase;
    const weeks = this.weeks ?? [];
    let stage: string[];
    if (phase === 'pre-season') {
      const copied = this.copiedFrom;
      stage = ['Pre-Season', copied ? `Copied from ${copied}` : 'No schedule generated'];
    } else if (phase === 'regular-season') {
      stage = ['Regular Season', weekStageText(weeks) ?? 'Complete'];
    } else if (phase === 'regular-season-complete') {
      stage = ['Regular Season', 'Complete'];
    } else if (phase === 'playoffs') {
      const layout = this.layout();
      stage = ['Playoffs', layout ? playoffsStageText(layout) : 'Not Started'];
    } else {
      stage = ['Season Complete'];
    }
    header.setAttribute('subheading', stage.join(' · '));
  }

  protected renderBody(weeks: LeagueSeasonWeek[], teams: ReadonlyMap<number, SeasonTeam>): void {
    const phase = this.phase;
    const parts = {
      'pre-season': phase === 'pre-season',
      'regular-season': phase === 'regular-season' || phase === 'regular-season-complete',
      playoffs: phase === 'playoffs',
      complete: phase === 'complete',
    };
    for (const [name, shown] of Object.entries(parts)) this.byName(name).hidden = !shown;
    // The wireframes leave the menu out before the schedule exists: Generate Schedule is here.
    if (parts['pre-season']) this.byName('actions').hidden = true;

    const marks = new Map<number, TeamMark>(
      [...teams].map(([id, team]) => [id, { logo: team.logo, color: team.color }]),
    );
    if (parts['pre-season']) this.renderPreSeason(teams);
    else if (parts['regular-season']) this.renderRegularSeason(weeks, teams, marks);
    else if (parts.playoffs) this.renderPlayoffs(teams, marks);
    else this.renderComplete(teams, marks);
  }

  // ── Pre-season ───────────────────────────────────────────────────────────

  private renderPreSeason(teams: ReadonlyMap<number, SeasonTeam>): void {
    const conferences = this._conferences ?? [];
    const { order, entry } = listEntries(this._standings ?? [], teams);
    const list = this.byName<WACTTeamList>('teams');
    list.teams = order.map((id) => ({
      ...entry(id),
      record: null,
      supporting: shortPlacementText(conferences, id),
    }));

    const unplaced = unplacedTeams(teams, conferences).length;
    this.byName('teams-meta').textContent =
      unplaced > 0
        ? `${unplaced} Unassigned`
        : conferences.length > 1
          ? `${conferences.length} Conferences`
          : '';
    this.byName('all-teams').hidden = teams.size === 0;

    const block = scheduleBlock(teams, conferences);
    const copied = this.copiedFrom;
    this.byName<WACTEmptyState>('schedule').setAttribute(
      'message',
      block ?? (copied ? `Schedule and playoff settings copied from ${copied}` : 'No schedule yet'),
    );
    const generate = this.byName<WACTButton>('generate');
    generate.toggleAttribute('disabled', block !== null);
    setOrRemove(generate, 'description', block);
  }

  // ── Regular season ───────────────────────────────────────────────────────

  private standingsTable(
    name: string,
    teams: ReadonlyMap<number, SeasonTeam>,
    marks: ReadonlyMap<number, TeamMark>,
    limit: number | null,
  ): void {
    const conferences = this._conferences ?? [];
    const table = this.byName<WACTStandingsTable>(name);
    table.setAttribute('grouping', conferences.length > 1 ? 'conference' : 'league');
    setOrRemove(table, 'limit', conferences.length > 1 ? limit : null);
    table.standings = (this._standings ?? []).map(([id, record]) => [id, record]);
    table.teams = teams;
    table.conferences = conferences;
    table.marks = marks;
  }

  private renderRegularSeason(
    weeks: LeagueSeasonWeek[],
    teams: ReadonlyMap<number, SeasonTeam>,
    marks: ReadonlyMap<number, TeamMark>,
  ): void {
    const list = this.byName<WACTMatchupList>('week');
    const index = currentWeekIndex(weeks) ?? weeks.length - 1;
    const week = weeks[index];
    if (week) {
      const number = index + 1;
      list.setAttribute('label', `Week ${number}`);
      const finals = week.matchups.filter((matchup) => matchup.context.game_over).length;
      list.setAttribute(
        'meta',
        `${weekStatusText(week)} · ${finals} of ${week.matchups.length} final`,
      );
      list.replaceChildren(
        ...week.matchups.map((matchup, i) => {
          const card = this.matchupCard(matchup, teams, number, i);
          card.dataset.route = `${this.seasonRoute}/weeks/${number}/matchups/${i}`;
          return card;
        }),
      );
    } else {
      list.setAttribute('label', 'This Week');
      list.removeAttribute('meta');
      list.replaceChildren();
    }
    this.standingsTable('standings', teams, marks, 2);
  }

  // ── Playoffs ─────────────────────────────────────────────────────────────

  private roundList(
    round: BracketRound,
    label: string,
    seeds: ReadonlyMap<number, number>,
    teams: ReadonlyMap<number, SeasonTeam>,
    tagOf: (id: number) => string,
    routeOf: (index: number) => string,
  ): WACTMatchupList {
    const list = document.createElement('wact-matchup-list') as WACTMatchupList;
    list.setAttribute('label', label);
    list.setAttribute('stacked', '');
    const games = round.slots.filter((slot) => !slot.bye);
    const final = games.filter((slot) => slot.matchup?.context.game_over).length;
    list.setAttribute('meta', `${final} of ${games.length} final`);
    for (const slot of games) {
      const card = document.createElement('wact-matchup-card') as WACTMatchupCard;
      fillSlot(card, slot, seeds, teams, tagOf, slot.index === null ? null : routeOf(slot.index));
      list.append(card);
    }
    return list;
  }

  private playoffRoute(part: string, round: number, index: number): string {
    return `${this.seasonRoute}/playoffs${part}/rounds/${round + 1}/matchups/${index}`;
  }

  /** The latest round's games: the winners bracket's, or every conference's same round. */
  private currentRound(layout: PlayoffsLayout, teams: ReadonlyMap<number, SeasonTeam>): Element {
    const conferences = this._conferences ?? [];
    const tag = (id: number): string =>
      conferences.length > 1 ? conferenceTag(conferences, id) : '';
    const winners = latestRound(layout.winners);
    if (winners !== -1) {
      const seeds = new Map(layout.brackets.flatMap((bracket) => [...bracket.seeds]));
      const round = layout.winners[winners];
      return this.roundList(round, round.label, seeds, teams, tag, (i) =>
        this.playoffRoute('/winners', winners, i),
      );
    }
    const index = Math.max(0, ...layout.brackets.map((bracket) => latestRound(bracket.rounds)));
    if (layout.brackets.length === 1) {
      const [bracket] = layout.brackets;
      const round = bracket.rounds[index];
      return this.roundList(round, round.label, bracket.seeds, teams, tag, (i) =>
        this.playoffRoute('', index, i),
      );
    }
    let label = layout.brackets[0].rounds[index]?.label ?? 'Playoffs';
    if (label.endsWith('Final')) label += 's';
    const groups = document.createElement('wact-matchup-groups');
    groups.setAttribute('label', label);
    groups.setAttribute('stacked', '');
    for (const bracket of layout.brackets) {
      const round = bracket.rounds[index];
      if (!round) continue;
      groups.append(
        this.roundList(
          round,
          conferenceLabel(bracket.conference ?? ''),
          bracket.seeds,
          teams,
          () => '',
          (i) => this.playoffRoute(`/conferences/${bracket.key}`, index, i),
        ),
      );
    }
    return groups;
  }

  private renderPlayoffs(
    teams: ReadonlyMap<number, SeasonTeam>,
    marks: ReadonlyMap<number, TeamMark>,
  ): void {
    const layout = this.layout();
    this.byName('round').replaceChildren(...(layout ? [this.currentRound(layout, teams)] : []));
    const picture = this.byName<WACTPlayoffPicture>('picture');
    picture.picture = this._picture;
    picture.playoffs = this._playoffs;
    picture.conferences = this._conferences;
    picture.marks = marks;
  }

  // ── Complete ─────────────────────────────────────────────────────────────

  /** "Bears def. Vikings" for each game played, in a group per round. */
  private resultGroup(
    label: string,
    round: BracketRound,
    teams: ReadonlyMap<number, SeasonTeam>,
    routeOf: (index: number) => string,
  ): HTMLElement | null {
    const name = (id: number): string => teams.get(id)?.name ?? `Team ${id}`;
    const items = round.slots.flatMap((slot) => {
      const game = slot.matchup;
      if (!game?.context.game_over || slot.index === null) return [];
      const winner = matchupWinner(game);
      const item = document.createElement('wact-list-item');
      item.setAttribute('interactive', 'link');
      item.setAttribute('chevron', '');
      item.textContent =
        winner === null
          ? `${name(game.away_team)} tied ${name(game.home_team)}`
          : `${name(winner)} def. ${name(winner === game.home_team ? game.away_team : game.home_team)}`;
      item.dataset.route = routeOf(slot.index);
      return [item];
    });
    if (items.length === 0) return null;
    const group = document.createElement('wact-list-group');
    group.setAttribute('label', label);
    group.setAttribute('variant', 'subtle');
    group.append(...items);
    return group;
  }

  private renderComplete(
    teams: ReadonlyMap<number, SeasonTeam>,
    marks: ReadonlyMap<number, TeamMark>,
  ): void {
    const champion = this._playoffs ? playoffsChampion(this._playoffs) : null;
    const identity = this.byName('champion');
    const team = champion === null ? null : (teams.get(champion) ?? null);
    identity.setAttribute('name', team?.name ?? 'No champion');
    setOrRemove(identity, 'logo', team?.logo ?? null);
    setOrRemove(identity, 'color', team?.color ?? null);
    identity.setAttribute('meta', `${this.year} Champion`);

    this.standingsTable('final-standings', teams, marks, null);

    const layout = this.layout();
    const groups: (HTMLElement | null)[] = [];
    if (layout) {
      const conference = layout.brackets.length > 1;
      layout.brackets.forEach((bracket: BracketLayout) =>
        bracket.rounds.forEach((round, r) =>
          groups.push(
            this.resultGroup(
              conference ? `${bracket.conference} · ${round.label}` : round.label,
              round,
              teams,
              (i) => this.playoffRoute(conference ? `/conferences/${bracket.key}` : '', r, i),
            ),
          ),
        ),
      );
      layout.winners.forEach((round, r) =>
        groups.push(
          this.resultGroup(round.label, round, teams, (i) => this.playoffRoute('/winners', r, i)),
        ),
      );
    }
    this.byName('results').replaceChildren(
      ...groups.filter((group): group is HTMLElement => group !== null),
    );
  }
}

import type { LeagueSeasonPlayoffs, LeagueSeasonWeek } from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type { WACTBracket } from '../components/wact-bracket.js';
import type { WACTBracketMatchup } from '../components/wact-bracket-matchup.js';
import type { WACTMatchupCard } from '../components/wact-matchup-card.js';
import type { WACTMatchupList } from '../components/wact-matchup-list.js';
import type { WACTSelect } from '../components/wact-select.js';
import type { WACTTabs } from '../components/wact-tabs.js';
import { weekComplete, weekStarted } from '../components/core-stand-ins.js';
import { conferenceLabel } from '../components/league-labels.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import { conferenceTag, fillSlot, playoffsLayout } from './playoff-bracket-layout.js';
import type { BracketRound, BracketSlot, PlayoffsLayout } from './playoff-bracket-layout.js';
import {
  SEASON_ACTION_PARTS,
  SEASON_ACTIONS_MENU,
  SEASON_CRUMBS,
  SEASON_VIEW_CSS,
  SeasonView,
} from './season-view.js';
import type { SeasonTeam } from './season-view.js';

/** The value the bracket select gives the winners bracket; conference brackets use their key. */
const WINNERS = 'winners';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #playoff-bracket-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
      margin-top: var(--wact-sys-spacing-lg);
    }

    #playoff-bracket-view__compact {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
    }

    #playoff-bracket-view__expanded {
      display: none;
    }

    /* Below 840 px the bracket is one round (or one conference) at a time. */
    @media (min-width: 840px) {
      #playoff-bracket-view__compact {
        display: none;
      }

      #playoff-bracket-view__expanded {
        display: block;
      }
    }
  </style>
  <wact-page-header id="playoff-bracket-view__header" heading="Playoff Bracket">
    ${SEASON_CRUMBS('playoff-bracket-view')}
    <wact-breadcrumb>Playoffs</wact-breadcrumb>
    ${SEASON_ACTIONS_MENU('playoff-bracket-view')}
  </wact-page-header>
  <div id="playoff-bracket-view__body" aria-busy="true">
    <wact-feedback-ribbon id="playoff-bracket-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="playoff-bracket-view__skeleton" shape="card"></wact-skeleton>
    <wact-empty-state id="playoff-bracket-view__empty" message="The playoffs have not started" hidden></wact-empty-state>
    <div id="playoff-bracket-view__expanded" hidden></div>
    <div id="playoff-bracket-view__compact" hidden>
      <wact-select id="playoff-bracket-view__bracket" label="Bracket" hide-label hidden></wact-select>
      <wact-tabs id="playoff-bracket-view__rounds" aria-label="Rounds" hidden></wact-tabs>
      <div id="playoff-bracket-view__lists"></div>
    </div>
  </div>
  ${SEASON_ACTION_PARTS('playoff-bracket-view')}
`;

/**
 * The season's playoff bracket (layer 4), from the first round to the champion. At 840 px and
 * wider it is a `wact-bracket`: rounds of `wact-bracket-matchup`s with connectors and a
 * Champion slot, or with conference brackets one nested `wact-bracket` per conference feeding
 * the Winners Bracket. Narrower, it shows one part at a time over a `wact-matchup-list`: the
 * rounds as `wact-tabs`, or with conference brackets a `wact-select` choosing the bracket (each
 * conference, then Winners Bracket), since a league can have many conferences. Rounds fbsim-core
 * has not generated yet show the teams known to advance, or TBD; a combined bracket in a league
 * with conferences tags each team with its conference.
 *
 * Attributes: `year`; `phase` (`playoffs` or `complete`, for the season actions menu).
 *
 * Properties (fbsim-core values, as the page has them): `weeks`, `teams` (by id, with logo and
 * color), `conferences` (`LeagueSeason.conferences`) and `playoffs` (`LeagueSeason.playoffs`).
 * Until all are set, placeholders show and the body is `aria-busy`.
 *
 * Method `settleAction(error?)`: the simulate action the page was asked for is done (or failed,
 * with the message to show).
 *
 * Events (bubble, composed): `breadcrumb-navigate { route }` from the breadcrumbs, the menu's
 * view items and a game: `…/playoffs/rounds/:round/matchups/:matchup` in a combined bracket,
 * `…/playoffs/conferences/:conference/rounds/:round/…` in a conference bracket and
 * `…/playoffs/winners/rounds/:round/…` in the winners bracket (rounds from 1, matchups from 0,
 * as in the week routes); `wact-league-intent` (`SeasonSimIntent`) after a simulate action is
 * confirmed.
 */
export class WACTPlayoffBracketView extends SeasonView {
  static readonly tagName = 'wact-playoff-bracket-view' as const;
  static readonly observedAttributes = ['year', 'phase'] as const;

  private _conferences: ConferenceData[] | null = null;
  private _playoffs: LeagueSeasonPlayoffs | null = null;
  /** The compact view's choice: a round index (combined) or a bracket (conference brackets). */
  private round: number | null = null;
  private bracket: string | null = null;

  constructor() {
    super(template);
    const open = (event: Event): void => {
      const route = (event.target as HTMLElement).dataset.route;
      if (!route) return;
      event.stopPropagation();
      this.navigate(route);
    };
    this.byName('expanded').addEventListener('matchup-open', open);
    this.byName('lists').addEventListener('matchup-open', open);
    this.byName('rounds').addEventListener('tab-change', (event) => {
      event.stopPropagation();
      this.round = Number((event as CustomEvent<{ value: string }>).detail.value);
      this.queueRender();
    });
    this.byName('bracket').addEventListener('field-change', (event) => {
      event.stopPropagation();
      this.bracket = (event as CustomEvent<{ value: string }>).detail.value;
      this.queueRender();
    });
  }

  protected get partPrefix(): string {
    return 'playoff-bracket-view';
  }

  get conferences(): ConferenceData[] | null {
    return this._conferences;
  }

  set conferences(value: ConferenceData[] | null) {
    this._conferences = value;
    this.queueRender();
  }

  /** The season's playoffs (`LeagueSeason.playoffs`). */
  get playoffs(): LeagueSeasonPlayoffs | null {
    return this._playoffs;
  }

  set playoffs(value: LeagueSeasonPlayoffs | null) {
    this._playoffs = value;
    this.queueRender();
  }

  protected get dataReady(): boolean {
    return this._conferences !== null && this._playoffs !== null;
  }

  private layout(): PlayoffsLayout | null {
    if (!this._playoffs || this._conferences === null) return null;
    if (this._playoffs.teams.teams.size === 0) return null;
    return playoffsLayout(this._playoffs, this._conferences);
  }

  /** "Semifinals — In Progress": the latest round fbsim-core has generated, and how it stands. */
  private stageText(layout: PlayoffsLayout): string {
    const generated = (rounds: BracketRound[]): number =>
      rounds.reduce((last, round, index) => (round.week ? index : last), -1);
    let label: string;
    let weeks: LeagueSeasonWeek[];
    const winners = generated(layout.winners);
    if (winners !== -1) {
      label = layout.winners[winners].label;
      weeks = [layout.winners[winners].week as LeagueSeasonWeek];
    } else {
      const index = Math.max(-1, ...layout.brackets.map((bracket) => generated(bracket.rounds)));
      if (index === -1) return 'Not Started';
      label = layout.brackets[0].rounds[index].label;
      // Every conference plays the same round at once: "Conference Finals".
      if (layout.brackets.length > 1 && label.endsWith('Final')) label += 's';
      weeks = layout.brackets
        .map((bracket) => bracket.rounds[index]?.week)
        .filter((week): week is LeagueSeasonWeek => !!week);
    }
    const status = weeks.every(weekComplete)
      ? 'Complete'
      : weeks.some(weekStarted)
        ? 'In Progress'
        : 'Not Started';
    return `${label} — ${status}`;
  }

  protected renderHeader(): void {
    const count = this._conferences?.length ?? 0;
    const layout = this.layout();
    const combined = layout !== null && layout.winners.length === 0;
    this.byName('header').setAttribute(
      'subheading',
      [
        count > 1 ? `${count} Conferences` : null,
        count > 1 && combined ? 'Combined bracket' : null,
        `${this.year} Season`,
        layout ? this.stageText(layout) : null,
      ]
        .filter(Boolean)
        .join(' · '),
    );
  }

  protected renderBody(_weeks: LeagueSeasonWeek[], teams: ReadonlyMap<number, SeasonTeam>): void {
    const layout = this.layout();
    const expanded = this.byName('expanded');
    const compact = this.byName('compact');
    this.byName('empty').hidden = layout !== null;
    expanded.hidden = layout === null;
    compact.hidden = layout === null;
    if (!layout) {
      expanded.replaceChildren();
      this.byName('lists').replaceChildren();
      return;
    }
    expanded.replaceChildren(this.expandedBracket(layout, teams));
    this.renderCompact(layout, teams);
  }

  // ── Routes and sides ─────────────────────────────────────────────────────

  private route(part: string, round: number, index: number): string {
    return `${this.seasonRoute}/playoffs${part}/rounds/${round + 1}/matchups/${index}`;
  }

  /**
   * The conference tag after a team's name: in a combined bracket of a league with conferences,
   * and in the winners bracket, where the conference champions meet.
   */
  private tag(id: number, layout: PlayoffsLayout, round: BracketRound): string {
    const conferences = this._conferences ?? [];
    if (conferences.length < 2) return '';
    const winners = layout.winners.includes(round);
    if (layout.winners.length > 0 && !winners) return '';
    return conferenceTag(conferences, id);
  }

  /** Fills a box or card with a slot; a game that does not exist yet cannot be opened. */
  private fill(
    element: WACTBracketMatchup | WACTMatchupCard,
    slot: BracketSlot,
    round: BracketRound,
    seeds: ReadonlyMap<number, number>,
    teams: ReadonlyMap<number, SeasonTeam>,
    layout: PlayoffsLayout,
    route: string | null,
  ): void {
    fillSlot(element, slot, seeds, teams, (id) => this.tag(id, layout, round), route);
  }

  /** A winners bracket game's team seeds: each champion's seed in its own conference. */
  private allSeeds(layout: PlayoffsLayout): Map<number, number> {
    return new Map(layout.brackets.flatMap((bracket) => [...bracket.seeds]));
  }

  // ── Expanded ─────────────────────────────────────────────────────────────

  private roundElement(
    round: BracketRound,
    seeds: ReadonlyMap<number, number>,
    teams: ReadonlyMap<number, SeasonTeam>,
    layout: PlayoffsLayout,
    routeOf: (index: number) => string,
  ): HTMLElement {
    const element = document.createElement('wact-bracket-round');
    element.setAttribute('label', round.label);
    for (const slot of round.slots) {
      const box = document.createElement('wact-bracket-matchup') as WACTBracketMatchup;
      if (slot.bye) box.setAttribute('bye', '');
      else {
        const route = slot.index === null ? null : routeOf(slot.index);
        this.fill(box, slot, round, seeds, teams, layout, route);
      }
      element.append(box);
    }
    return element;
  }

  private expandedBracket(
    layout: PlayoffsLayout,
    teams: ReadonlyMap<number, SeasonTeam>,
  ): WACTBracket {
    const outer = document.createElement('wact-bracket') as WACTBracket;
    if (layout.winners.length === 0) {
      const [bracket] = layout.brackets;
      bracket.rounds.forEach((round, r) =>
        outer.append(
          this.roundElement(round, bracket.seeds, teams, layout, (i) => this.route('', r, i)),
        ),
      );
      outer.championLabel = 'Champion';
      return outer;
    }
    for (const bracket of layout.brackets) {
      const nested = document.createElement('wact-bracket') as WACTBracket;
      nested.label = conferenceLabel(bracket.conference ?? '');
      const part = `/conferences/${bracket.key}`;
      bracket.rounds.forEach((round, r) =>
        nested.append(
          this.roundElement(round, bracket.seeds, teams, layout, (i) => this.route(part, r, i)),
        ),
      );
      outer.append(nested);
    }
    const seeds = this.allSeeds(layout);
    layout.winners.forEach((round, r) =>
      outer.append(
        this.roundElement(round, seeds, teams, layout, (i) => this.route('/winners', r, i)),
      ),
    );
    return outer;
  }

  // ── Compact ──────────────────────────────────────────────────────────────

  private list(
    round: BracketRound,
    seeds: ReadonlyMap<number, number>,
    teams: ReadonlyMap<number, SeasonTeam>,
    layout: PlayoffsLayout,
    routeOf: (index: number) => string,
  ): WACTMatchupList {
    const list = document.createElement('wact-matchup-list') as WACTMatchupList;
    list.setAttribute('label', round.label);
    list.setAttribute('stacked', '');
    const games = round.slots.filter((slot) => !slot.bye);
    const final = games.filter((slot) => slot.matchup?.context.game_over);
    if (round.week) list.setAttribute('meta', `${final.length} of ${games.length} final`);
    for (const slot of games) {
      const card = document.createElement('wact-matchup-card') as WACTMatchupCard;
      const route = slot.index === null ? null : routeOf(slot.index);
      this.fill(card, slot, round, seeds, teams, layout, route);
      list.append(card);
    }
    return list;
  }

  /** The round to start the compact view on: the latest one fbsim-core has generated. */
  private currentRound(rounds: BracketRound[]): number {
    const index = rounds.reduce((last, round, i) => (round.week ? i : last), 0);
    return Math.min(index, rounds.length - 1);
  }

  private renderCompact(layout: PlayoffsLayout, teams: ReadonlyMap<number, SeasonTeam>): void {
    const tabs = this.byName<WACTTabs>('rounds');
    const select = this.byName<WACTSelect>('bracket');
    const lists = this.byName('lists');
    const combined = layout.winners.length === 0;
    tabs.hidden = !combined;
    select.hidden = combined;

    if (combined) {
      const [bracket] = layout.brackets;
      const round = this.round ?? this.currentRound(bracket.rounds);
      const chosen = Math.min(round, bracket.rounds.length - 1);
      tabs.replaceChildren(
        ...bracket.rounds.map((r, index) => {
          const tab = document.createElement('wact-tab');
          tab.setAttribute('value', String(index));
          tab.setAttribute('controls', 'playoff-bracket-view__lists');
          tab.textContent = r.label;
          return tab;
        }),
      );
      tabs.setAttribute('selected', String(chosen));
      lists.replaceChildren(
        this.list(bracket.rounds[chosen], bracket.seeds, teams, layout, (i) =>
          this.route('', chosen, i),
        ),
      );
      return;
    }

    select.replaceChildren(
      ...layout.brackets.map((bracket) =>
        option(String(bracket.key), conferenceLabel(bracket.conference ?? '')),
      ),
      option(WINNERS, 'Winners Bracket'),
    );
    const champion = layout.winners.some((round) => round.week);
    const value = this.bracket ?? (champion ? WINNERS : String(layout.brackets[0].key));
    select.value = value;

    if (value === WINNERS) {
      const seeds = this.allSeeds(layout);
      const parts = layout.winners.map((round, r) =>
        this.list(round, seeds, teams, layout, (i) => this.route('/winners', r, i)),
      );
      parts.at(-1)?.append(note('Conference champions meet here.'));
      lists.replaceChildren(...parts);
      return;
    }
    const bracket = layout.brackets.find((b) => String(b.key) === value) ?? layout.brackets[0];
    const part = `/conferences/${bracket.key}`;
    const parts = bracket.rounds.map((round, r) =>
      this.list(round, bracket.seeds, teams, layout, (i) => this.route(part, r, i)),
    );
    parts
      .at(-1)
      ?.append(note(`The ${bracket.conference} champion advances to the winners bracket.`));
    lists.replaceChildren(...parts);
  }
}

function option(value: string, label: string): HTMLElement {
  const element = document.createElement('wact-option');
  element.setAttribute('value', value);
  element.textContent = label;
  return element;
}

function note(text: string): HTMLElement {
  const span = document.createElement('span');
  span.slot = 'note';
  span.textContent = text;
  return span;
}

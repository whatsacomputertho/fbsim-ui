import type {
  FootballTeam,
  LeagueSeasonMatchup,
  LeagueSeasonWeek,
} from '@whatsacomputertho/fbsim-core/web';
import type { BreadcrumbNavigateDetail } from '../components/wact-page-header.js';
import { currentWeekIndex, weekComplete } from '../components/core-stand-ins.js';
import { emit } from '../components/shared.js';

/*
 * The season actions menu (the header's ⋯), shared by every season view: which items each
 * phase lists, what each simulate dialog says, and the wiring from a chosen item to its dialog,
 * intent or route. Not a component: each view puts the menu and dialog in its own template.
 */

/** Where the season stands, which decides the items. */
export type SeasonPhase =
  | 'pre-season'
  | 'regular-season'
  | 'regular-season-complete'
  | 'playoffs'
  | 'complete';

/** `wact-league-intent` from the season actions: simulate part of the season. */
export type SeasonSimIntent =
  | {
      type: 'season-sim-week';
      year: number;
      /** The week's number, as in its route (1 for the first week). */
      week: number;
    }
  | { type: 'season-sim-regular-season'; year: number }
  | { type: 'season-sim-playoff-round'; year: number }
  | { type: 'season-sim-playoffs'; year: number };

/** A simulate action's confirmation dialog. */
export interface SeasonActionConfirm {
  heading: string;
  body: string;
  detail: string;
}

/** One item of the menu: it either opens a view (`route`) or simulates (`confirm` + `intent`). */
export interface SeasonAction {
  value: string;
  label: string;
  route?: string;
  confirm?: SeasonActionConfirm;
  intent?: SeasonSimIntent;
}

/** What the items and dialog text are made from: fbsim-core values as the view has them. */
export interface SeasonActionsContext {
  year: number;
  weeks: LeagueSeasonWeek[];
  teams: ReadonlyMap<number, FootballTeam>;
}

const UNDO_DETAIL = 'Results are saved to the league and cannot be undone.';
/** Games named in a dialog before the rest are counted ("and 3 more"). */
const NAMED_GAMES = 3;

const plural = (count: number, one: string): string => `${count} ${one}${count === 1 ? '' : 's'}`;

function gameName(matchup: LeagueSeasonMatchup, teams: SeasonActionsContext['teams']): string {
  const name = (id: number): string => teams.get(id)?.name ?? `Team ${id}`;
  return `${name(matchup.away_team)} @ ${name(matchup.home_team)}`;
}

function gameList(games: LeagueSeasonMatchup[], teams: SeasonActionsContext['teams']): string {
  const named = games.slice(0, NAMED_GAMES).map((game) => gameName(game, teams));
  const more = games.length - named.length;
  return more > 0 ? `${named.join(', ')} and ${more} more` : named.join(', ');
}

const remaining = (week: LeagueSeasonWeek): LeagueSeasonMatchup[] =>
  week.matchups.filter((matchup) => !matchup.context.game_over);

/**
 * The season actions for a phase, in menu order; `'separator'` marks the rule between the
 * simulate items and the rest. The simulate items carry their dialog text and intent.
 */
export function seasonActions(
  phase: SeasonPhase,
  { year, weeks, teams }: SeasonActionsContext,
): (SeasonAction | 'separator')[] {
  const season = `/league/seasons/${year}`;
  const common: SeasonAction[] = [
    { value: 'team-stats', label: 'Team Stats', route: `${season}/stats` },
    { value: 'settings', label: 'Season Settings', route: `${season}/settings` },
  ];

  switch (phase) {
    case 'pre-season':
      return [
        { value: 'generate-schedule', label: 'Generate Schedule', route: `${season}/schedule/new` },
      ];
    case 'regular-season': {
      const current = currentWeekIndex(weeks);
      if (current === null) return common;
      const number = current + 1;
      const thisWeek = remaining(weeks[current]);
      const rest = weeks.slice(current).flatMap(remaining);
      const lastWeek = weeks.length;
      const span = number === lastWeek ? `Week ${number}` : `Weeks ${number}–${lastWeek}`;
      return [
        {
          value: 'sim-week',
          label: `Simulate Week ${number}…`,
          confirm: {
            heading: `Simulate Week ${number}?`,
            body:
              `The ${plural(thisWeek.length, 'remaining game')} in Week ${number} ` +
              `(${gameList(thisWeek, teams)}) will be simulated instantly.`,
            detail: UNDO_DETAIL,
          },
          intent: { type: 'season-sim-week', year, week: number },
        },
        {
          value: 'sim-season',
          label: 'Simulate Rest of Season…',
          confirm: {
            heading: 'Simulate the rest of the season?',
            body: `The ${plural(rest.length, 'remaining game')} in ${span} will be simulated instantly.`,
            detail: UNDO_DETAIL,
          },
          intent: { type: 'season-sim-regular-season', year },
        },
        'separator',
        ...common,
      ];
    }
    case 'regular-season-complete':
      return [
        { value: 'start-playoffs', label: 'Start Playoffs…', route: `${season}/playoffs/new` },
        'separator',
        ...common,
      ];
    case 'playoffs':
      return [
        {
          value: 'sim-round',
          label: 'Simulate Round…',
          confirm: {
            heading: 'Simulate this round?',
            body: 'The remaining games in the current playoff round will be simulated instantly.',
            detail: UNDO_DETAIL,
          },
          intent: { type: 'season-sim-playoff-round', year },
        },
        {
          value: 'sim-playoffs',
          label: 'Simulate Rest of Playoffs…',
          confirm: {
            heading: 'Simulate the rest of the playoffs?',
            body: 'Every remaining playoff game will be simulated instantly.',
            detail: UNDO_DETAIL,
          },
          intent: { type: 'season-sim-playoffs', year },
        },
        'separator',
        ...common,
      ];
    case 'complete':
      return [common[0]];
  }
}

/**
 * The phase the weeks show on their own: before playoffs, regular season until every week is
 * complete. A view uses it when the page does not set a phase.
 */
export function regularSeasonPhase(weeks: LeagueSeasonWeek[]): SeasonPhase {
  if (weeks.length === 0) return 'pre-season';
  return weeks.every(weekComplete) ? 'regular-season-complete' : 'regular-season';
}

/** The menu and dialog a view has put in its template, as the controller works them. */
export interface SeasonActionsParts {
  /** The view itself: events are fired from it. */
  host: HTMLElement;
  /** A `wact-menu` in the header's `actions` slot, its trigger already in place. */
  menu: HTMLElement;
  /** A `wact-dialog`. */
  dialog: HTMLElement;
}

/**
 * Fills a view's season actions menu and runs it: an item that opens a view fires
 * `breadcrumb-navigate { route }`; a simulate item opens the dialog, and Confirm fires
 * `wact-league-intent` (both composed) and keeps the dialog busy until `settle()`.
 */
export class SeasonActionsMenu {
  private actions: SeasonAction[] = [];
  private chosen: SeasonAction | null = null;

  constructor(private readonly parts: SeasonActionsParts) {
    const { menu, dialog } = parts;
    menu.addEventListener('menu-select', (event) => {
      event.stopPropagation();
      const { value } = (event as CustomEvent<{ value: string }>).detail;
      const action = this.actions.find((a) => a.value === value);
      if (action) this.choose(action);
    });
    dialog.addEventListener('dialog-confirm', (event) => {
      event.stopPropagation();
      if (!this.chosen?.intent) return;
      dialog.setAttribute('busy', '');
      emit<SeasonSimIntent>(this.parts.host, 'wact-league-intent', this.chosen.intent, {
        composed: true,
      });
    });
    dialog.addEventListener('dialog-cancel', (event) => {
      event.stopPropagation();
      this.chosen = null;
    });
  }

  /** Lists these items; the menu is hidden when there are none. */
  update(items: (SeasonAction | 'separator')[]): void {
    this.actions = items.filter((item): item is SeasonAction => item !== 'separator');
    const { menu } = this.parts;
    for (const old of Array.from(menu.children)) {
      if (old.getAttribute('slot') !== 'trigger') old.remove();
    }
    for (const item of items) {
      if (item === 'separator') {
        menu.append(document.createElement('hr'));
        continue;
      }
      const entry = document.createElement('wact-menu-item');
      entry.setAttribute('value', item.value);
      entry.textContent = item.label;
      menu.append(entry);
    }
    menu.hidden = this.actions.length === 0;
  }

  /** Whether a simulate action is waiting for the page. */
  get busy(): boolean {
    return this.parts.dialog.hasAttribute('busy');
  }

  /** The page finished the simulate action: closes the dialog. */
  settle(): void {
    const { dialog } = this.parts;
    dialog.removeAttribute('busy');
    dialog.removeAttribute('open');
    this.chosen = null;
  }

  private choose(action: SeasonAction): void {
    if (action.route) {
      emit<BreadcrumbNavigateDetail>(
        this.parts.host,
        'breadcrumb-navigate',
        { route: action.route },
        { composed: true },
      );
      return;
    }
    if (!action.confirm) return;
    this.chosen = action;
    const { dialog } = this.parts;
    dialog.setAttribute('heading', action.confirm.heading);
    dialog.setAttribute('confirm-label', 'Simulate');
    const body = document.createElement('span');
    body.textContent = action.confirm.body;
    const detail = document.createElement('span');
    detail.slot = 'detail';
    detail.textContent = action.confirm.detail;
    dialog.replaceChildren(body, detail);
    dialog.setAttribute('open', '');
  }
}

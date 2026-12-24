import type { SeasonData } from '../components/core-stand-ins.js';
import type { WACTCheckbox } from '../components/wact-checkbox.js';
import { emit } from '../components/shared.js';
import { playoffsChampion } from '../components/core-stand-ins.js';
import { playoffsLayout, playoffsStageText } from './playoff-bracket-layout.js';
import { seasonPhase, weekStageText } from './season-view.js';

/*
 * What the season list and the league dashboard share: a season's card, with where it stands,
 * and the start-season dialog with its `season-create` intent.
 */

/** `wact-league-intent` from the season list and the league dashboard: start the next season. */
export interface SeasonCreateIntent {
  type: 'season-create';
  /** The season to copy teams, conferences and settings from; without it the season is empty. */
  copyFrom?: number;
}

/**
 * Where a season stands, in a few words: "Pre-Season", "Week 8 of 9 — In Progress", "Regular
 * Season Complete", "Playoffs · Semifinals — In Progress", or "Completed · Champion: Bears".
 */
export function seasonStatusText(season: SeasonData): string {
  const phase = seasonPhase(season);
  if (phase === 'pre-season') return 'Pre-Season';
  if (phase === 'regular-season') return weekStageText(season.weeks) ?? 'Regular Season';
  if (phase === 'regular-season-complete') return 'Regular Season Complete';
  if (phase === 'playoffs') {
    return `Playoffs · ${playoffsStageText(playoffsLayout(season.playoffs, season.conferences))}`;
  }
  const name = championName(season);
  return name ? `Completed · Champion: ${name}` : 'Completed';
}

/** "Champion: Bears", for a past season's card where "Completed" goes without saying. */
export function championText(season: SeasonData): string {
  const name = championName(season);
  return name ? `Champion: ${name}` : 'Completed';
}

function championName(season: SeasonData): string | null {
  const champion = playoffsChampion(season.playoffs);
  return (champion === null ? null : season.teams.get(champion)?.name) ?? null;
}

/**
 * A season as a link card: its year, and `subheading` under it. Activating it fires the card's
 * `card-activate`; the card's `data-year` says which season.
 */
export function seasonCard(season: SeasonData, subheading: string): HTMLElement {
  const card = document.createElement('wact-card');
  card.setAttribute('interactive', 'link');
  card.setAttribute('chevron', '');
  card.setAttribute('heading', String(season.year));
  card.setAttribute('subheading', subheading);
  card.dataset.year = String(season.year);
  return card;
}

/** The start-season dialog's markup, its parts named `${prefix}__dialog`, `__copy`, …. */
export const SEASON_CREATE_DIALOG = (prefix: string): string => `
  <wact-dialog id="${prefix}__dialog" heading="Start a New Season?" confirm-label="Start Season">
    <p id="${prefix}__dialog-body"></p>
    <wact-checkbox id="${prefix}__copy" checked></wact-checkbox>
    <span id="${prefix}__dialog-detail" slot="detail"></span>
  </wact-dialog>
`;

/**
 * The start-season dialog's behaviour, for a view that holds `SEASON_CREATE_DIALOG(prefix)`.
 * When the league has a season, a checkbox (checked by default) copies the newest one's teams
 * with their latest ratings, conferences, divisions, and schedule and playoff settings;
 * fbsim-core's `League.addSeason()` only starts an empty season (doc/fbsim-core-requests.md,
 * request 19). Start Season sets the dialog busy and emits `wact-league-intent`
 * (`SeasonCreateIntent`) from the host, once until `settle()`.
 */
export class SeasonCreateDialog {
  private readonly dialog: HTMLElement;
  private readonly copy: WACTCheckbox;
  private readonly body: HTMLElement;
  private readonly detail: HTMLElement;

  /** `latestYear` gives the newest season the league has (the one to copy), or null. */
  constructor(
    private readonly host: HTMLElement,
    root: ShadowRoot,
    prefix: string,
    private readonly latestYear: () => number | null,
  ) {
    const part = <T extends HTMLElement>(name: string): T =>
      root.getElementById(`${prefix}__${name}`) as T;
    this.dialog = part('dialog');
    this.copy = part<WACTCheckbox>('copy');
    this.body = part('dialog-body');
    this.detail = part('dialog-detail');
    this.dialog.addEventListener('dialog-confirm', (event) => {
      event.stopPropagation();
      if (this.dialog.hasAttribute('busy')) return;
      this.dialog.setAttribute('busy', '');
      const from = this.latestYear();
      const intent: SeasonCreateIntent = { type: 'season-create' };
      if (from !== null && this.copy.checked) intent.copyFrom = from;
      emit<SeasonCreateIntent>(this.host, 'wact-league-intent', intent, { composed: true });
    });
    this.dialog.addEventListener('dialog-cancel', (event) => event.stopPropagation());
  }

  open(): void {
    const from = this.latestYear();
    this.copy.hidden = from === null;
    this.copy.checked = true;
    this.copy.setAttribute('label', `Copy from the ${from ?? ''} season`);
    this.copy.setAttribute(
      'help',
      'Teams (with their latest ratings), conferences, divisions, and schedule and playoff settings.',
    );
    this.dialog.setAttribute(
      'heading',
      from === null ? 'Start a New Season?' : `Start the ${from + 1} Season?`,
    );
    this.body.textContent =
      from === null
        ? 'The league’s first season starts in the pre-season, ready for its teams.'
        : `A new pre-season is created after ${from}.`;
    this.detail.textContent = from === null ? '' : 'Uncheck to start an empty season.';
    this.detail.hidden = from === null;
    this.dialog.setAttribute('open', '');
  }

  /** The season is created (the dialog closes) or failed (it stays open for another try). */
  settle(error?: string): void {
    this.dialog.removeAttribute('busy');
    if (!error) this.dialog.removeAttribute('open');
  }
}

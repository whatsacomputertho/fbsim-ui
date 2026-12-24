import type {
  LeagueSeasonPlayoffOptions,
  LeagueSeasonPlayoffs,
  LeagueSeasonWeek,
  PlayoffPicture,
} from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type { WACTMatchupCard } from '../components/wact-matchup-card.js';
import type { WACTMatchupList } from '../components/wact-matchup-list.js';
import type { WACTPlayoffOptions } from '../components/wact-playoff-options.js';
import type { WACTPlayoffPicture } from '../components/wact-playoff-picture.js';
import type { TeamMark } from '../components/wact-team-mark.js';
import { bracketRounds, conferenceLabel } from '../components/league-labels.js';
import { emit } from '../components/shared.js';
import { COLOR_CSS, SHAPE_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import { conferenceTag, fillSlot, playoffsLayout } from './playoff-bracket-layout.js';
import type { BracketLayout } from './playoff-bracket-layout.js';
import { SEASON_CRUMBS, SEASON_VIEW_CSS, SeasonView, seasonStageText } from './season-view.js';
import type { SeasonTeam } from './season-view.js';

/** The steps of the flow, in order. */
export type PlayoffsStartStep = 'format' | 'seeding' | 'first-round';

const STEPS: readonly { step: PlayoffsStartStep; label: string }[] = [
  { step: 'format', label: 'Format' },
  { step: 'seeding', label: 'Seeding' },
  { step: 'first-round', label: 'First Round' },
];

/**
 * `wact-league-intent` from the start playoffs view: show what these options would give
 * (`playoffs-preview`, answered by setting `picture` and `preview`), or start the playoffs with
 * them (`playoffs-start`: save the options, generate the bracket, then go to it).
 */
export type PlayoffsStartIntent =
  | { type: 'playoffs-preview'; year: number; playoffs: LeagueSeasonPlayoffOptions }
  | { type: 'playoffs-start'; year: number; playoffs: LeagueSeasonPlayoffOptions };

const plural = (count: number, one: string): string => `${count} ${one}${count === 1 ? '' : 's'}`;

/** "None", or "2 (seeds 1–2)": the byes a bracket of `teams` teams has. */
function byesText(teams: number): string {
  const byes = 2 ** bracketRounds(teams) - teams;
  if (byes === 0) return 'None';
  return `${byes} (seed${byes === 1 ? ' 1' : `s 1–${byes}`})`;
}

/**
 * What a format means in rounds and games: the bracket's layout, which is the UI's job (as for
 * the bracket view), worked out from the sizes the options give.
 */
function formatSummary(
  options: LeagueSeasonPlayoffOptions,
  conferences: readonly ConferenceData[],
): [string, string][] {
  if (conferences.length > 1 && options.use_conference_brackets) {
    const perConference = options.playoff_teams_per_conference;
    if (!(perConference >= 2)) return [];
    const count = conferences.length;
    return [
      ['Conference brackets', conferences.map((conference) => conference.name).join(', ')],
      ['Rounds', `${bracketRounds(perConference)} per conference, then the winners bracket`],
      ['Games', String(count * (perConference - 1) + (count - 1))],
    ];
  }
  const teams = options.num_playoff_teams;
  if (!(teams >= 2)) return [];
  return [
    ['Rounds', String(bracketRounds(teams))],
    ['First-round byes', byesText(teams)],
    ['Games', String(teams - 1)],
  ];
}

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SHAPE_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #playoffs-start-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
      margin-top: var(--wact-sys-spacing-lg);
    }

    /* The step indicator: done, current and upcoming steps in a row. */
    .steps {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: var(--wact-sys-spacing-sm);
      margin: 0;
      padding: 0;
      list-style: none;
      font-family: var(--wact-sys-typeface-font-family);
      font-size: var(--wact-sys-typeface-body-small-size);
    }

    .steps li {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--wact-sys-spacing-xs);
      min-height: 32px;
      padding: 0 var(--wact-sys-spacing-sm);
      border: 1px solid var(--wact-sys-color-outline);
      border-radius: var(--wact-sys-shape-corner-small);
      color: var(--wact-sys-color-on-surface-variant);
      text-align: center;
    }

    .steps li:focus-visible {
      outline: 2px solid var(--wact-sys-color-primary);
      outline-offset: 2px;
    }

    .steps li[aria-current='step'] {
      border-color: var(--wact-sys-color-primary);
      background: var(--wact-sys-color-primary);
      color: var(--wact-sys-color-on-primary);
      font-weight: var(--wact-sys-typeface-weight-bold);
    }

    .steps li.done {
      color: var(--wact-sys-color-on-surface);
    }

    .fields {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-xl);
    }

    .note {
      margin: 0;
      color: var(--wact-sys-color-on-surface-variant);
      font-family: var(--wact-sys-typeface-font-family);
      font-size: var(--wact-sys-typeface-body-small-size);
    }
  </style>
  <wact-page-header id="playoffs-start-view__header" heading="Start Playoffs">
    ${SEASON_CRUMBS('playoffs-start-view')}
    <wact-breadcrumb>Playoffs</wact-breadcrumb>
  </wact-page-header>
  <div id="playoffs-start-view__body" aria-busy="true">
    <wact-feedback-ribbon id="playoffs-start-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="playoffs-start-view__skeleton" shape="card"></wact-skeleton>
    <ol id="playoffs-start-view__steps" class="steps" aria-label="Steps" hidden></ol>
    <wact-form id="playoffs-start-view__format" submit-label="Next: Seeding" hidden>
      <div class="fields">
        <wact-playoff-options id="playoffs-start-view__options" name="playoffs" label="Playoff Format">
          <span id="playoffs-start-view__options-note" slot="note"></span>
        </wact-playoff-options>
        <wact-section label="What This Means">
          <wact-table caption="What this format means">
            <wact-thead>
              <wact-tr><wact-th>Detail</wact-th><wact-th numeric>Value</wact-th></wact-tr>
            </wact-thead>
            <wact-tbody id="playoffs-start-view__summary"></wact-tbody>
          </wact-table>
        </wact-section>
        <p class="note">Chosen when the schedule was generated. It can still be changed here, and locks once the playoffs start.</p>
      </div>
    </wact-form>
    <wact-form id="playoffs-start-view__seeding" submit-label="Next: First Round" cancel-label="Back" hidden>
      <div class="fields">
        <wact-playoff-picture id="playoffs-start-view__seeds" columns="seeding"></wact-playoff-picture>
        <p id="playoffs-start-view__seeding-note" class="note"></p>
      </div>
    </wact-form>
    <wact-form id="playoffs-start-view__first-round" submit-label="Start Playoffs" cancel-label="Back" hidden>
      <div class="fields">
        <div id="playoffs-start-view__preview"></div>
        <p id="playoffs-start-view__preview-note" class="note"></p>
        <wact-feedback-ribbon tone="warning">This can't be undone. Starting the playoffs generates the bracket and locks the playoff settings.</wact-feedback-ribbon>
      </div>
    </wact-form>
  </div>
`;

/**
 * Starting the playoffs once the regular season is complete (layer 4): three steps under a
 * step indicator, nothing saved until the last.
 *
 * - **Format:** `wact-playoff-options`, prefilled with the options chosen when the schedule was
 *   generated and still editable, and a summary `wact-table` of what they mean (rounds, byes,
 *   games; with conference brackets, the brackets and rounds per conference). Cancel, or Next.
 * - **Seeding:** the seeds fbsim-core gives those options, as a `wact-playoff-picture
 *   columns="seeding"` (Playoff Seeds, then Missed the Playoffs), split by conference with
 *   conference brackets. Back, or Next.
 * - **First Round:** the first round's games as `preview` cards in a `wact-matchup-list` (with
 *   conference brackets, a `wact-matchup-groups` of one list per conference), and a warning that
 *   starting cannot be undone. Back, or Start Playoffs.
 *
 * fbsim-core has no preview of a bracket it has not generated (doc/fbsim-core-requests.md,
 * request 17), so Next on the format step asks the page (`playoffs-preview`), which answers by
 * setting `picture` and `preview` and calling `settleAction()`.
 *
 * Attributes: `year`; `phase` (as on the other season views); `step` (`format`, the default,
 * `seeding` or `first-round`; the view moves it, and a later step needs its preview).
 *
 * Properties (fbsim-core values, as the page has them): `weeks`, `teams` (by id, with logo and
 * color), `conferences` (`LeagueSeason.conferences`), `playoffOptions` (the options to start
 * from; without them the core's defaults), and the preview of the chosen options: `picture`
 * (`LeagueSeason.playoffPicture` for their team count) and `preview` (the
 * `LeagueSeasonPlayoffs` fbsim-core would generate). Until `weeks`, `teams` and `conferences`
 * are set, placeholders show and the body is `aria-busy`.
 *
 * Method `settleAction(error?)`: the preview or start the page was asked for is done, or failed
 * with the message, which shows above the step's buttons. A preview moves on to Seeding.
 *
 * Events (bubble, composed): `wact-league-intent` (`PlayoffsStartIntent`); `breadcrumb-navigate
 * { route }` to the season on Cancel and from the breadcrumbs.
 */
export class WACTPlayoffsStartView extends SeasonView {
  static readonly tagName = 'wact-playoffs-start-view' as const;
  static readonly observedAttributes = ['year', 'phase', 'step'] as const;

  private _conferences: ConferenceData[] | null = null;
  private _playoffOptions: Partial<LeagueSeasonPlayoffOptions> | null = null;
  private _picture: PlayoffPicture | null = null;
  private _preview: LeagueSeasonPlayoffs | null = null;
  /** The options were filled in for these data; later renders keep what the user chose. */
  private filled = false;
  /** The options the preview was asked for, which Start Playoffs starts with. */
  private chosen: LeagueSeasonPlayoffOptions | null = null;
  /** What the page is doing for the view, if anything. */
  private pending: 'preview' | 'start' | null = null;

  constructor() {
    super(template);
    const on = (name: string, type: string, handler: () => void): void =>
      this.byName(name).addEventListener(type, (event) => {
        event.stopPropagation();
        handler();
      });
    on('format', 'form-submit', () => this.ask('preview'));
    on('format', 'form-cancel', () => this.navigate(this.seasonRoute));
    on('seeding', 'form-submit', () => this.go('first-round'));
    on('seeding', 'form-cancel', () => this.go('format'));
    on('first-round', 'form-submit', () => this.ask('start'));
    on('first-round', 'form-cancel', () => this.go('seeding'));
    this.byName('options').addEventListener('field-change', () => this.renderFormat());
  }

  protected get partPrefix(): string {
    return 'playoffs-start-view';
  }

  get step(): PlayoffsStartStep {
    const step = this.getAttribute('step');
    return STEPS.some((s) => s.step === step) ? (step as PlayoffsStartStep) : 'format';
  }

  set step(value: PlayoffsStartStep) {
    this.setAttribute('step', value);
  }

  get conferences(): ConferenceData[] | null {
    return this._conferences;
  }

  set conferences(value: ConferenceData[] | null) {
    this._conferences = value;
    this.filled = false;
    this.queueRender();
  }

  /** Playoff options to start from, or null for the core's defaults. */
  get playoffOptions(): Partial<LeagueSeasonPlayoffOptions> | null {
    return this._playoffOptions;
  }

  set playoffOptions(value: Partial<LeagueSeasonPlayoffOptions> | null) {
    this._playoffOptions = value;
    this.filled = false;
    this.queueRender();
  }

  /** The playoff picture for the chosen options' team count, for the seeds. */
  get picture(): PlayoffPicture | null {
    return this._picture;
  }

  set picture(value: PlayoffPicture | null) {
    this._picture = value;
    this.queueRender();
  }

  /** The playoffs fbsim-core would generate with the chosen options, for the first round. */
  get preview(): LeagueSeasonPlayoffs | null {
    return this._preview;
  }

  set preview(value: LeagueSeasonPlayoffs | null) {
    this._preview = value;
    this.queueRender();
  }

  protected get dataReady(): boolean {
    return this._conferences !== null;
  }

  settleAction(error?: string): void {
    const pending = this.pending;
    this.pending = null;
    const form = this.byName(pending === 'start' ? 'first-round' : 'format');
    form.removeAttribute('busy');
    if (error) {
      form.setAttribute('error', error);
      return;
    }
    form.removeAttribute('error');
    if (pending === 'preview') this.go('seeding');
  }

  /** Whether the chosen options use conference brackets, as fbsim-core reads them. */
  private get byConference(): boolean {
    const options = this.chosen ?? this.byName<WACTPlayoffOptions>('options').value;
    return (this._conferences?.length ?? 0) > 1 && options.use_conference_brackets;
  }

  /** Moves to a step and puts focus on it in the step indicator, so the change is heard. */
  private go(step: PlayoffsStartStep): void {
    this.step = step;
    queueMicrotask(() => {
      this.byName('steps').querySelector<HTMLElement>('[aria-current="step"]')?.focus();
    });
  }

  private ask(type: 'preview' | 'start'): void {
    if (type === 'preview') this.chosen = this.byName<WACTPlayoffOptions>('options').value;
    if (!this.chosen) return;
    this.pending = type;
    const form = this.byName(type === 'start' ? 'first-round' : 'format');
    form.removeAttribute('error');
    form.setAttribute('busy', '');
    emit<PlayoffsStartIntent>(
      this,
      'wact-league-intent',
      {
        type: type === 'start' ? 'playoffs-start' : 'playoffs-preview',
        year: this.year,
        playoffs: this.chosen,
      },
      { composed: true },
    );
  }

  protected renderHeader(): void {
    const weeks = this.weeks;
    const count = this._conferences?.length ?? 0;
    const index = STEPS.findIndex((s) => s.step === this.shownStep);
    this.byName('header').setAttribute(
      'subheading',
      [
        count > 1 ? `${count} Conferences` : null,
        `${this.year} Season`,
        weeks ? seasonStageText(this.phase, weeks) : null,
        `Step ${index + 1} of ${STEPS.length}`,
      ]
        .filter(Boolean)
        .join(' · '),
    );
  }

  /** The step to show: a later step needs the preview it shows, else the format step. */
  private get shownStep(): PlayoffsStartStep {
    const step = this.step;
    if (step === 'seeding' && !this._picture) return 'format';
    if (step === 'first-round' && !this._preview) return 'format';
    if (step !== 'format' && !this.chosen) return 'format';
    return step;
  }

  protected renderBody(_weeks: LeagueSeasonWeek[], teams: ReadonlyMap<number, SeasonTeam>): void {
    const step = this.shownStep;
    const current = STEPS.findIndex((s) => s.step === step);
    const steps = this.byName('steps');
    steps.hidden = false;
    steps.replaceChildren(
      ...STEPS.map(({ label }, index) => {
        const item = document.createElement('li');
        item.tabIndex = -1;
        if (index < current) {
          item.className = 'done';
          item.innerHTML = `<span aria-hidden="true">&#x2713;</span> `;
          item.append(label);
          const done = document.createElement('span');
          done.className = 'visually-hidden';
          done.textContent = ', done';
          item.append(done);
        } else {
          item.textContent = `${index + 1} ${label}`;
        }
        if (index === current) item.setAttribute('aria-current', 'step');
        return item;
      }),
    );

    const options = this.byName<WACTPlayoffOptions>('options');
    options.conferences = this._conferences ?? [];
    options.setAttribute('team-count', String(teams.size));
    if (!this.filled) {
      this.filled = true;
      options.value = this._playoffOptions ?? {};
    }
    this.renderFormat();

    this.byName('format').hidden = step !== 'format';
    this.byName('seeding').hidden = step !== 'seeding';
    this.byName('first-round').hidden = step !== 'first-round';
    if (step === 'seeding') this.renderSeeding(teams);
    if (step === 'first-round') this.renderFirstRound(teams);
  }

  /** The format step's note and summary, for the options as they stand. */
  private renderFormat(): void {
    const options = this.byName<WACTPlayoffOptions>('options').value;
    const conferences = this._conferences ?? [];
    const brackets = conferences.length > 1 && options.use_conference_brackets;
    this.byName('options-note').textContent =
      brackets && options.division_winners_guaranteed
        ? 'Division winners are seeded first, then the best records.'
        : 'Teams are seeded by regular-season record.';
    this.byName('summary').replaceChildren(
      ...formatSummary(options, conferences).map(([detail, value]) => {
        const row = document.createElement('wact-tr');
        const name = document.createElement('wact-td');
        name.textContent = detail;
        const cell = document.createElement('wact-td');
        cell.setAttribute('numeric', '');
        cell.textContent = value;
        row.append(name, cell);
        return row;
      }),
    );
  }

  private renderSeeding(teams: ReadonlyMap<number, SeasonTeam>): void {
    const seeds = this.byName<WACTPlayoffPicture>('seeds');
    const marks = new Map<number, TeamMark>();
    for (const [id, team] of teams) marks.set(id, { logo: team.logo, color: team.color });
    seeds.conferences = this._conferences ?? [];
    seeds.marks = marks;
    seeds.picture = this._picture;
    seeds.toggleAttribute('split', this.byConference);
    const guaranteed = this.chosen?.division_winners_guaranteed;
    this.byName('seeding-note').textContent = this.byConference
      ? `Seeded within each conference${guaranteed ? '; division winners first' : ''}. Higher seeds host every playoff game.`
      : 'Seeded by regular-season record. Higher seeds host every playoff game.';
  }

  private renderFirstRound(teams: ReadonlyMap<number, SeasonTeam>): void {
    const preview = this._preview;
    const conferences = this._conferences ?? [];
    const area = this.byName('preview');
    if (!preview) return;
    const layout = playoffsLayout(preview, conferences);
    const combined = layout.winners.length === 0;
    const tagOf = (id: number): string =>
      combined && conferences.length > 1 ? conferenceTag(conferences, id) : '';

    const list = (bracket: BracketLayout, label: string): WACTMatchupList => {
      const element = document.createElement('wact-matchup-list') as WACTMatchupList;
      const games = (bracket.rounds[0]?.slots ?? []).filter((slot) => !slot.bye);
      element.setAttribute('label', label);
      element.setAttribute('meta', plural(games.length, 'game'));
      element.setAttribute('preview', '');
      element.setAttribute('stacked', '');
      for (const slot of games) {
        const card = document.createElement('wact-matchup-card') as WACTMatchupCard;
        fillSlot(card, slot, bracket.seeds, teams, tagOf, null);
        element.append(card);
      }
      return element;
    };

    const [first] = layout.brackets;
    const byes = (first?.rounds[0]?.slots ?? []).filter((slot) => slot.bye).length;
    const byeText =
      byes === 0 ? '' : `Seed${byes === 1 ? ' 1 has a bye' : `s 1–${byes} have byes`}`;
    if (combined && first) {
      area.replaceChildren(list(first, first.rounds[0]?.label ?? 'First Round'));
      const next = first.rounds[1]?.label;
      this.byName('preview-note').textContent =
        (byeText ? `${byeText}. ` : '') +
        (next ? `Winners meet in the ${next}.` : 'The winner is the champion.');
      return;
    }
    const groups = document.createElement('wact-matchup-groups');
    groups.setAttribute('label', first?.rounds[0]?.label ?? 'First Round');
    groups.setAttribute('stacked', '');
    for (const bracket of layout.brackets) {
      groups.append(list(bracket, conferenceLabel(bracket.conference ?? '')));
    }
    area.replaceChildren(groups);
    this.byName('preview-note').textContent =
      (byeText ? `${byeText} in each conference. ` : '') +
      'Conference champions meet in the winners bracket.';
  }
}

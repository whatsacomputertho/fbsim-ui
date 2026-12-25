import type {
  LeagueSeasonMatchup,
  LeagueSeasonWeek,
  OffensiveStats,
  PlayoffPictureEntry,
} from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type { WACTSelect } from '../components/wact-select.js';
import type { WACTTeamSkills } from '../components/wact-team-skills.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import { gameStarted, matchupWinner, teamStatTotals } from '../components/core-stand-ins.js';
import {
  conferenceLabel,
  divisionLabel,
  ordinal,
  playoffStatusShort,
} from '../components/league-labels.js';
import { emit, recordText, teamName } from '../components/shared.js';
import { SEASON_CRUMBS, SEASON_VIEW_CSS, SeasonView } from './season-view.js';
import type { SeasonTeam } from './season-view.js';
import {
  DEFAULT_CONFERENCE_LABEL,
  DEFAULT_GROUP_ID,
  divisionPlace,
  placementOf,
  placementText,
  type SeasonTeamIntent,
  type Standings,
} from './season-teams.js';

const ADD_CONFERENCE = 'add-conference';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #season-team-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-xl);
      margin-top: var(--wact-sys-spacing-lg);
    }

    #season-team-view__cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(9em, 1fr));
      gap: var(--wact-sys-spacing-sm);
    }

    /* Schedule and season stats side by side once there is room (spec: two panes from 840 px). */
    #season-team-view__columns {
      display: grid;
      gap: var(--wact-sys-spacing-xl);
      align-items: start;
    }

    @media (min-width: 840px) {
      #season-team-view__columns.split {
        grid-template-columns: 1fr 1fr;
      }
    }

    #season-team-view__stats-body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
    }

    #season-team-view__placement-row {
      display: grid;
      gap: var(--wact-sys-spacing-lg);
    }

    @media (min-width: 600px) {
      #season-team-view__placement-row {
        grid-template-columns: 1fr 1fr;
      }
    }
  </style>
  <wact-page-header id="season-team-view__header" heading="Team">
    ${SEASON_CRUMBS('season-team-view')}
    <wact-breadcrumb id="season-team-view__crumb-teams">Teams</wact-breadcrumb>
    <wact-breadcrumb id="season-team-view__crumb-team"></wact-breadcrumb>
  </wact-page-header>
  <div id="season-team-view__body" aria-busy="true">
    <wact-feedback-ribbon id="season-team-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="season-team-view__skeleton" shape="card"></wact-skeleton>
    <wact-empty-state id="season-team-view__missing" hidden></wact-empty-state>
    <div id="season-team-view__cards" hidden>
      <wact-card id="season-team-view__record" subheading="Record"></wact-card>
      <wact-card id="season-team-view__status" subheading="Playoff Status"></wact-card>
      <wact-card id="season-team-view__magic" subheading="Magic #"></wact-card>
      <wact-card id="season-team-view__left" subheading="Games Left"></wact-card>
    </div>
    <wact-section id="season-team-view__placement" label="Placement" hidden>
      <div id="season-team-view__placement-row">
        <wact-select id="season-team-view__conference" name="conference" label="Conference" help="Saved as soon as you choose · locked once the schedule is generated"></wact-select>
        <wact-select id="season-team-view__division" name="division" label="Division"></wact-select>
      </div>
    </wact-section>
    <div id="season-team-view__columns" hidden>
      <wact-section id="season-team-view__schedule" label="Schedule">
        <wact-table id="season-team-view__schedule-table" caption="Schedule">
          <wact-thead>
            <wact-tr>
              <wact-th>Wk</wact-th>
              <wact-th>Opponent</wact-th>
              <wact-th numeric>Result</wact-th>
            </wact-tr>
          </wact-thead>
          <wact-tbody id="season-team-view__schedule-rows"></wact-tbody>
        </wact-table>
        <wact-empty-state id="season-team-view__no-schedule" message="No schedule generated yet" hidden></wact-empty-state>
      </wact-section>
      <wact-section id="season-team-view__stats" label="Season Stats" hidden>
        <div id="season-team-view__stats-body"></div>
      </wact-section>
    </div>
    <wact-section id="season-team-view__skills" label="Skills" hidden>
      <wact-team-skills id="season-team-view__skills-value" readonly indicator="both" open="offense defense coach"></wact-team-skills>
    </wact-section>
  </div>
`;

/** One row of a season stats table: the stat's name and its value as shown. */
type StatRow = readonly [string, string];

const number = (value: number): string => value.toLocaleString('en-US');

/** The season stats tables, by category, from the team's stat totals. */
function statTables(stats: OffensiveStats): { label: string; rows: StatRow[] }[] {
  const { passing, rushing } = stats;
  return [
    {
      label: 'Passing',
      rows: [
        ['Comp / Att', `${passing.completions}/${passing.attempts}`],
        ['Yards', number(passing.yards)],
        ['TD / INT', `${passing.touchdowns} / ${passing.interceptions}`],
      ],
    },
    {
      label: 'Rushing',
      rows: [
        ['Rushes', number(rushing.rushes)],
        ['Yards', number(rushing.yards)],
        ['TD / Fumbles', `${rushing.touchdowns} / ${rushing.fumbles}`],
      ],
    },
  ];
}

/**
 * One team in a season (layer 4). The header names the team, with its abbreviation, record and
 * place ("CHI · 6-2-0 · 1st in North Division").
 *
 * - **Pre-season**: Placement (Conference and Division `wact-select`s that save as soon as one
 *   is chosen; Division only when the conference has more than one; the Conference menu ends
 *   with "+ Add Conference"), and the schedule's empty state.
 * - **Later**: four text cards (Record, Playoff Status, Magic #, Games Left), the team's
 *   schedule as a `wact-table` whose rows open the matchups, and its season stats, a
 *   `wact-table` per category (Passing, Rushing) under its own heading, side by side with the
 *   schedule from 840 px.
 * - **Always**: the team's skills (`wact-team-skills readonly`, each with its bar and letter
 *   grade, as in `wact-team-config`).
 *
 * Attributes: `year`; `team` (the team's id, as in its route); `phase` (as on the other season
 * views; without it, it follows the weeks).
 *
 * Properties (fbsim-core values, as the page has them): `weeks`, `teams` (each `FootballTeam`
 * by id, with its logo and color), `conferences`, `standings`, and `picture`, the team's
 * `PlayoffPictureEntry` from `LeagueSeason.playoffPicture()` (null before the regular season, or
 * when the page has none; its cards then show "—"). Until `weeks`, `teams`, `conferences` and
 * `standings` are set, placeholders show and the body is `aria-busy`.
 *
 * Method `settleAction(error?)`: the placement change the page was asked to save is done (or
 * failed, with the message to show); the selects are disabled until then.
 *
 * Events (bubble, composed): `breadcrumb-navigate { route }` to a matchup, the conference form
 * ("+ Add Conference") and from the breadcrumbs; `wact-league-intent`
 * (`SeasonTeamIntent`, `season-team-assign { year, teamId, conference, division }`) when a
 * placement is chosen.
 */
export class WACTSeasonTeamView extends SeasonView {
  static readonly tagName = 'wact-season-team-view' as const;
  static readonly observedAttributes = ['year', 'team', 'phase'] as const;

  private _conferences: ConferenceData[] | null = null;
  private _standings: Standings | null = null;
  private _picture: PlayoffPictureEntry | null = null;

  constructor() {
    super(template);
    this.byName('schedule-rows').addEventListener('row-activate', (event) => {
      event.stopPropagation();
      const row = event.target as HTMLElement;
      const { week, index } = row.dataset;
      this.navigate(`${this.seasonRoute}/weeks/${week}/matchups/${index}`);
    });
    const conference = this.byName<WACTSelect>('conference');
    const division = this.byName<WACTSelect>('division');
    conference.addEventListener('select-action', (event) => {
      event.stopPropagation();
      this.navigate(`${this.seasonRoute}/conferences/new`);
    });
    conference.addEventListener('change', (event) => {
      event.stopPropagation();
      if (conference.value === DEFAULT_GROUP_ID) return;
      this.assign(Number(conference.value), 0);
    });
    division.addEventListener('change', (event) => {
      event.stopPropagation();
      this.assign(Number(conference.value), Number(division.value));
    });
  }

  protected get partPrefix(): string {
    return 'season-team-view';
  }

  /** The team's id, as in its route. */
  get team(): number {
    return Number(this.getAttribute('team')) || 0;
  }

  set team(value: number) {
    this.setAttribute('team', String(value));
  }

  /** The season's conferences (`LeagueSeason.conferences`). */
  get conferences(): ConferenceData[] | null {
    return this._conferences;
  }

  set conferences(value: ConferenceData[] | null) {
    this._conferences = value;
    this.queueRender();
  }

  /** The season's standings (`LeagueSeason.standings`), in fbsim-core's order. */
  get standings(): Standings | null {
    return this._standings;
  }

  set standings(value: Standings | null) {
    this._standings = value;
    this.queueRender();
  }

  /** The team's entry in the playoff picture, or null. */
  get picture(): PlayoffPictureEntry | null {
    return this._picture;
  }

  set picture(value: PlayoffPictureEntry | null) {
    this._picture = value;
    this.queueRender();
  }

  protected get dataReady(): boolean {
    return this._conferences !== null && this._standings !== null;
  }

  settleAction(error?: string): void {
    super.settleAction(error);
    for (const name of ['conference', 'division']) this.byName(name).removeAttribute('disabled');
  }

  private assign(conference: number, division: number): void {
    for (const name of ['conference', 'division']) this.byName(name).setAttribute('disabled', '');
    emit<SeasonTeamIntent>(
      this,
      'wact-league-intent',
      { type: 'season-team-assign', year: this.year, teamId: this.team, conference, division },
      { composed: true },
    );
  }

  private get shownTeam(): SeasonTeam | undefined {
    return this.teams?.get(this.team);
  }

  protected renderHeader(): void {
    this.byName('crumb-teams').setAttribute('href', `${this.seasonRoute}/teams`);
    const team = this.shownTeam;
    const name = team ? team.name : teamName(null, this.team);
    this.byName('crumb-team').textContent = name;
    const header = this.byName('header');
    header.setAttribute('heading', name);
    header.setAttribute('subheading', team ? this.subtitle(team) : '');
  }

  /** "CHI · 6-2-0 · 1st in North Division", or its placement in the pre-season. */
  private subtitle(team: SeasonTeam): string {
    const conferences = this._conferences;
    const standings = this._standings;
    if (!conferences || !standings) return team.short_name;
    const record = standings.find(([id]) => id === this.team)?.[1];
    const parts = [team.short_name, record ? recordText(record) : null];
    const at = placementOf(conferences, this.team);
    if (this.phase === 'pre-season') {
      parts.push(at ? placementText(conferences, at) : DEFAULT_CONFERENCE_LABEL);
    } else if (at) {
      const place = divisionPlace(conferences, standings, this.team);
      const division = divisionLabel(conferences[at.conference].divisions[at.division].name);
      parts.push(place === null ? division : `${ordinal(place)} in ${division}`);
    }
    return parts.filter(Boolean).join(' · ');
  }

  protected renderBody(weeks: LeagueSeasonWeek[], teams: ReadonlyMap<number, SeasonTeam>): void {
    const team = teams.get(this.team);
    const missing = this.byName('missing');
    missing.hidden = team !== undefined;
    missing.setAttribute('message', `This team is not in the ${this.year} season`);
    const preSeason = this.phase === 'pre-season';
    const show = (name: string, visible: boolean): void => {
      this.byName(name).hidden = !visible;
    };
    show('cards', team !== undefined && !preSeason);
    show('placement', team !== undefined && preSeason);
    show('columns', team !== undefined);
    show('skills', team !== undefined);
    if (!team) return;

    this.byName<WACTTeamSkills>('skills-value').value = team;
    if (preSeason) {
      this.renderPlacement();
    } else {
      this.renderCards();
    }
    this.renderSchedule(weeks, teams);
    const stats = preSeason ? null : teamStatTotals(weeks, this.team);
    this.renderStats(stats);
    this.byName('columns').classList.toggle('split', stats !== null);
  }

  private renderCards(): void {
    const record = this._standings?.find(([id]) => id === this.team)?.[1];
    const picture = this._picture;
    const set = (name: string, value: string): void => {
      this.byName(name).setAttribute('heading', value);
    };
    set('record', record ? recordText(record) : '—');
    set('status', picture ? playoffStatusShort(picture.status) : '—');
    set('magic', picture?.magic_number != null ? String(picture.magic_number) : '—');
    set('left', picture ? String(picture.remaining_games) : '—');
  }

  private renderPlacement(): void {
    const conferences = this._conferences ?? [];
    const at = placementOf(conferences, this.team);
    const conference = this.byName<WACTSelect>('conference');
    const division = this.byName<WACTSelect>('division');
    const option = (value: string, label: string): HTMLElement => {
      const el = document.createElement('wact-option');
      el.setAttribute('value', value);
      el.textContent = label;
      return el;
    };
    const add = option(ADD_CONFERENCE, '+ Add Conference');
    add.setAttribute('action', '');
    conference.replaceChildren(
      ...(conferences.length === 0
        ? [option(DEFAULT_GROUP_ID, DEFAULT_CONFERENCE_LABEL)]
        : conferences.map((c, index) => option(String(index), conferenceLabel(c.name)))),
      add,
    );
    // A team outside every division chooses one; until then nothing is selected.
    conference.setAttribute('placeholder', 'Choose a conference');
    conference.value = conferences.length === 0 ? DEFAULT_GROUP_ID : String(at?.conference ?? '');
    const divisions = at ? conferences[at.conference].divisions : [];
    division.replaceChildren(
      ...divisions.map((d, index) => option(String(index), divisionLabel(d.name))),
    );
    division.value = String(at?.division ?? '');
    division.hidden = divisions.length < 2;
  }

  private renderSchedule(weeks: LeagueSeasonWeek[], teams: ReadonlyMap<number, SeasonTeam>): void {
    const rows: HTMLElement[] = [];
    weeks.forEach((week, weekIndex) => {
      const index = week.matchups.findIndex(
        (m) => m.home_team === this.team || m.away_team === this.team,
      );
      if (index === -1) return;
      rows.push(this.scheduleRow(week.matchups[index], weekIndex + 1, index, teams));
    });
    this.byName('schedule-table').hidden = rows.length === 0;
    this.byName('no-schedule').hidden = rows.length > 0;
    this.byName('schedule-rows').replaceChildren(...rows);
  }

  private scheduleRow(
    matchup: LeagueSeasonMatchup,
    week: number,
    index: number,
    teams: ReadonlyMap<number, SeasonTeam>,
  ): HTMLElement {
    const home = matchup.home_team === this.team;
    const opponentId = home ? matchup.away_team : matchup.home_team;
    const opponent = teamName(teams.get(opponentId)?.name, opponentId);
    const { context } = matchup;
    let result: string;
    if (context.game_over) {
      const own = home ? context.home_score : context.away_score;
      const their = home ? context.away_score : context.home_score;
      const winner = matchupWinner(matchup);
      const letter = winner === null ? 'T' : winner === this.team ? 'W' : 'L';
      result = `${letter} ${own}-${their}`;
    } else {
      result = gameStarted(context) ? 'In Progress' : 'Pending';
    }
    const row = document.createElement('wact-tr');
    row.setAttribute('interactive', '');
    row.toggleAttribute('muted', result === 'Pending');
    row.dataset.week = String(week);
    row.dataset.index = String(index);
    row.append(
      cell('wact-td', String(week)),
      cell('wact-td', `${home ? 'vs' : '@'} ${opponent}`),
      cell('wact-td', result, true),
    );
    return row;
  }

  private renderStats(stats: OffensiveStats | null): void {
    this.byName('stats').hidden = stats === null;
    if (!stats) return;
    this.byName('stats-body').replaceChildren(
      ...statTables(stats).map(({ label, rows }) => {
        const section = document.createElement('wact-section');
        section.setAttribute('label', label);
        section.setAttribute('heading-level', '3');
        const table = document.createElement('wact-table');
        table.setAttribute('caption', `${label} stats`);
        const head = document.createElement('wact-thead');
        const headRow = document.createElement('wact-tr');
        headRow.append(cell('wact-th', 'Stat'), cell('wact-th', 'Value', true));
        head.append(headRow);
        const body = document.createElement('wact-tbody');
        for (const [name, value] of rows) {
          const row = document.createElement('wact-tr');
          const header = cell('wact-th', name);
          header.setAttribute('scope', 'row');
          row.append(header, cell('wact-td', value, true));
          body.append(row);
        }
        table.append(head, body);
        section.append(table);
        return section;
      }),
    );
  }
}

function cell(tag: 'wact-th' | 'wact-td', text: string, numeric = false): HTMLElement {
  const el = document.createElement(tag);
  el.textContent = text;
  if (numeric) el.setAttribute('numeric', '');
  return el;
}

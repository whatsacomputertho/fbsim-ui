import type { FootballTeam, LeagueTeamRecord } from '@whatsacomputertho/fbsim-core/web';
import { COLOR_CSS, LAYOUT_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import type { ConferenceData } from './core-stand-ins.js';
import { conferenceLabel, divisionLabel } from './league-labels.js';
import {
  FOCUS_KEY,
  VISUALLY_HIDDEN_CSS,
  hiddenFromReaders,
  keepingFocus,
  plainCopy,
  positiveInteger,
  setOrRemove,
  teamName,
  visuallyHidden,
  headingLevel,
  emit,
} from './shared.js';
import { createMark, type TeamMark } from './wact-team-mark.js';
import { WACTElement } from './wact-element.js';

/**
 * TEMPORARY stand-ins for fbsim-core data and logic its WASM module does not expose yet. Delete
 * them and use the core instead once it does (doc/fbsim-core-requests.md): `StandingsEntry`
 * (request 3) and `winPct()` (request 10); `ConferenceData` is shared, in core-stand-ins.ts.
 * Do not add logic here.
 */

/** One entry of `LeagueSeason.standings`: a team id and its record. */
type StandingsEntry = [number, LeagueTeamRecord];

/** Stand-in for the win percentage fbsim-core ranks by: ties count half, no games is 0. */
function winPct(record: LeagueTeamRecord): number {
  const games = record.wins + record.losses + record.ties;
  return games > 0 ? (record.wins + 0.5 * record.ties) / games : 0;
}

/** How a table groups its teams. */
export type StandingsGrouping = 'league' | 'conference' | 'division';

/** Which columns the table shows. */
export type StandingsColumns = 'compact' | 'full';

const GROUPINGS: readonly StandingsGrouping[] = ['league', 'conference', 'division'];
const COLUMNS: readonly StandingsColumns[] = ['compact', 'full'];

/** `team-open` detail: the team whose row was activated. */
export interface StandingsTeamOpenDetail {
  id: number;
}

type Column = 'rank' | 'team' | 'record' | 'wins' | 'losses' | 'ties' | 'pct';

/** Column headers: the shown text, and what a screen reader says when it differs. */
const HEADERS: Record<Column, { text: string; spoken?: string }> = {
  rank: { text: '#', spoken: 'Rank' },
  team: { text: 'Team' },
  record: { text: 'Record' },
  wins: { text: 'W', spoken: 'Wins' },
  losses: { text: 'L', spoken: 'Losses' },
  ties: { text: 'T', spoken: 'Ties' },
  pct: { text: 'PCT', spoken: 'Win percentage' },
};

const COLUMN_SETS: Record<StandingsColumns, readonly Column[]> = {
  compact: ['team', 'record'],
  full: ['rank', 'team', 'wins', 'losses', 'ties', 'pct'],
};

const NUMERIC: ReadonlySet<Column> = new Set(['rank', 'wins', 'losses', 'ties', 'pct']);

const DEFAULT_LABEL = 'Standings';

/** A table of teams, or a heading over nested groups (a conference over its divisions). */
interface Group {
  label: string | null;
  /** The table's accessible name. */
  caption: string;
  entries?: StandingsEntry[];
  groups?: Group[];
}

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${LAYOUT_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    :host {
      /* Layout */
      display: block;
      font-family: var(--wact-sys-typeface-font-family);
      line-height: var(--wact-sys-typeface-line-height-body);
      --wact-comp-standings-table-group-gap:      var(--wact-sys-spacing-xl);
      --wact-comp-standings-table-subgroup-gap:   var(--wact-sys-spacing-lg);
      --wact-comp-standings-table-rank-width:     3.5em;
      --wact-comp-standings-table-count-width:    3.5em;
      --wact-comp-standings-table-pct-width:      5em;
      --wact-comp-standings-table-record-width:   6.5em;
      --wact-comp-standings-table-mark-size:      var(--wact-ref-layout-px-20);
      --wact-comp-standings-table-mark-gap:       var(--wact-sys-spacing-sm);
    }

    :host([hidden]) {
      display: none;
    }

    .groups {
      display: flex;
      flex-direction: column;
      gap: var(--wact-comp-standings-table-group-gap);
    }

    .subgroups {
      display: flex;
      flex-direction: column;
      gap: var(--wact-comp-standings-table-subgroup-gap);
    }

    /* Fixed widths for every column but Team, so the groups' columns line up. */
    .rank { width: var(--wact-comp-standings-table-rank-width); }
    .wins,
    .losses,
    .ties { width: var(--wact-comp-standings-table-count-width); }
    .pct { width: var(--wact-comp-standings-table-pct-width); }
    .record { width: var(--wact-comp-standings-table-record-width); }

    /* The team's mark, as on the matchup card: its logo, or its color in a circle. */
    .mark {
      --wact-comp-team-mark-size: var(--wact-comp-standings-table-mark-size);
      margin-inline-end: var(--wact-comp-standings-table-mark-gap);
    }

    ${VISUALLY_HIDDEN_CSS}
  </style>
  <div id="body" part="body" class="groups"></div>
`;

/**
 * Standings: fbsim-core's ranking shown as tables, one per group.
 *
 * Properties (fbsim-core values, copied in):
 * - `standings`: `LeagueSeason.standings`, `[teamId, record]` pairs in fbsim-core's order (by
 *   win percentage, then wins). Each group keeps that order; ranks restart in each group.
 * - `teams`: `LeagueSeason.teams`, for the names (team data or core `FootballTeam` objects).
 * - `conferences`: `LeagueSeason.conferences`, for the groups and their names.
 * - `marks`: each team's logo and color (`TeamMark`) by team id, drawn before the name
 *   (`wact-team-mark`), until fbsim-core's team holds them (request 4). Without it the rows
 *   have no marks.
 *
 * Attributes:
 * - `grouping`: `league` (default; one table), `conference` (a table per conference under its
 *   heading, "East Conference") or `division` (a conference heading over a table per division,
 *   "North Division"). Without conferences every grouping is one table; teams in no conference
 *   come last, under "Other Teams".
 * - `columns`: `full` (default; #, Team, W, L, T, PCT) or `compact` (Team with its rank, "1.
 *   Bears", and Record).
 * - `limit`: the most rows in each table (the top two per conference on the dashboard).
 * - `label`: the league table's accessible name (default "Standings"); a grouped table is named
 *   by its group.
 * - `heading-level`: the level of the group headings (2 to 6, default 2); divisions are one
 *   level below their conference.
 *
 * Rows are interactive: a click or Enter fires `team-open`. The short headers (#, W, L, T,
 * PCT) are read out in full. A row that has focus when the data changes keeps it.
 *
 * Events (bubble, not composed): `team-open { id }`.
 */
export class WACTStandingsTable extends WACTElement {
  static readonly tagName = 'wact-standings-table' as const;

  private _standings: StandingsEntry[] = [];
  private _teams: Map<number, FootballTeam> = new Map();
  private _conferences: ConferenceData[] = [];
  private _marks: Map<number, TeamMark> | null = null;

  constructor() {
    super(template);
    // A row's activation stays in this shadow root; the host names the team.
    this.root.addEventListener('row-activate', (e) => {
      const row = (e.target as HTMLElement).closest('[data-team-id]') as HTMLElement | null;
      if (!row) return;
      e.preventDefault();
      emit<StandingsTeamOpenDetail>(this, 'team-open', { id: Number(row.dataset.teamId) });
    });
  }

  static readonly observedAttributes = [
    'grouping',
    'columns',
    'limit',
    'label',
    'heading-level',
  ] as const;

  get standings(): StandingsEntry[] {
    return plainCopy(this._standings);
  }

  set standings(value: readonly StandingsEntry[] | null | undefined) {
    this._standings = plainCopy([...(value ?? [])]);
    this.render();
  }

  get teams(): Map<number, FootballTeam> {
    return plainCopy(this._teams);
  }

  set teams(value: ReadonlyMap<number, FootballTeam> | null | undefined) {
    this._teams = plainCopy(new Map(value ?? []));
    this.render();
  }

  get conferences(): ConferenceData[] {
    return plainCopy(this._conferences);
  }

  set conferences(value: readonly ConferenceData[] | null | undefined) {
    this._conferences = plainCopy([...(value ?? [])]);
    this.render();
  }

  get marks(): Map<number, TeamMark> | null {
    return this._marks ? plainCopy(this._marks) : null;
  }

  set marks(value: ReadonlyMap<number, TeamMark> | null | undefined) {
    this._marks = value ? plainCopy(new Map(value)) : null;
    this.render();
  }

  get grouping(): StandingsGrouping {
    const value = this.getAttribute('grouping') as StandingsGrouping | null;
    return value && GROUPINGS.includes(value) ? value : 'league';
  }

  set grouping(value: StandingsGrouping) {
    this.setAttribute('grouping', value);
  }

  get columns(): StandingsColumns {
    const value = this.getAttribute('columns') as StandingsColumns | null;
    return value && COLUMNS.includes(value) ? value : 'full';
  }

  set columns(value: StandingsColumns) {
    this.setAttribute('columns', value);
  }

  /** The most rows in each table, or null for all of them. */
  get limit(): number | null {
    return positiveInteger(this, 'limit');
  }

  set limit(value: number | null) {
    setOrRemove(this, 'limit', value);
  }

  get label(): string {
    return this.getAttribute('label') || DEFAULT_LABEL;
  }

  set label(value: string) {
    this.setAttribute('label', value);
  }

  private get headingLevel(): number {
    return headingLevel(this, { min: 2, fallback: 2 });
  }

  // ── Groups ──────────────────────────────────────────────────────────────

  /** The standings of the given teams, in fbsim-core's order. */
  private entriesOf(teams: readonly number[]): StandingsEntry[] {
    const set = new Set(teams);
    return this._standings.filter(([id]) => set.has(id));
  }

  private groups(): Group[] {
    const grouping = this.grouping;
    if (grouping === 'league' || this._conferences.length === 0) {
      return [{ label: null, caption: this.label, entries: this._standings }];
    }
    const groups: Group[] = this._conferences.map((conference) => {
      const label = conferenceLabel(conference.name);
      if (grouping === 'conference') {
        return {
          label,
          caption: label,
          entries: this.entriesOf(conference.divisions.flatMap((division) => division.teams)),
        };
      }
      return {
        label,
        caption: label,
        groups: conference.divisions.map((division) => {
          const divisionName = divisionLabel(division.name);
          return {
            label: divisionName,
            caption: `${label}, ${divisionName}`,
            entries: this.entriesOf(division.teams),
          };
        }),
      };
    });
    // Teams in no conference still belong in the standings.
    const placed = new Set(
      this._conferences.flatMap((c) => c.divisions.flatMap((division) => division.teams)),
    );
    const others = this._standings.filter(([id]) => !placed.has(id));
    if (others.length > 0)
      groups.push({ label: 'Other Teams', caption: 'Other Teams', entries: others });
    return groups;
  }

  // ── Rendering ───────────────────────────────────────────────────────────

  private render(): void {
    if (!this._initialized) return;
    const body = this.el('body');
    keepingFocus(this.root, () =>
      body.replaceChildren(
        ...this.groups().map((group) => this.renderGroup(group, this.headingLevel)),
      ),
    );
  }

  private renderGroup(group: Group, level: number): HTMLElement {
    const content = group.groups
      ? this.renderSubgroups(group.groups, Math.min(6, level + 1))
      : this.renderTable(group);
    if (group.label === null) return content;
    const section = document.createElement('wact-section');
    section.setAttribute('label', group.label);
    section.setAttribute('heading-level', String(level));
    section.append(content);
    return section;
  }

  private renderSubgroups(groups: Group[], level: number): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'subgroups';
    wrapper.append(...groups.map((group) => this.renderGroup(group, level)));
    return wrapper;
  }

  private renderTable(group: Group): HTMLElement {
    const columns = COLUMN_SETS[this.columns];
    const table = document.createElement('wact-table');
    table.setAttribute('caption', group.caption);

    const head = document.createElement('wact-thead');
    const headRow = document.createElement('wact-tr');
    for (const column of columns) {
      const th = document.createElement('wact-th');
      th.className = column;
      if (NUMERIC.has(column)) th.setAttribute('numeric', '');
      const { text, spoken } = HEADERS[column];
      if (spoken) th.append(hiddenFromReaders(text), visuallyHidden(spoken));
      else th.textContent = text;
      headRow.append(th);
    }
    head.append(headRow);

    const tbody = document.createElement('wact-tbody');
    const entries = (group.entries ?? []).slice(0, this.limit ?? undefined);
    entries.forEach(([id, record], index) => {
      const tr = document.createElement('wact-tr');
      tr.setAttribute('interactive', '');
      tr.dataset.teamId = String(id);
      tr.setAttribute(FOCUS_KEY, `team-${id}`);
      for (const column of columns) {
        const td = document.createElement('wact-td');
        td.className = column;
        if (NUMERIC.has(column)) td.setAttribute('numeric', '');
        if (column === 'team') td.append(...this.teamCell(id, index + 1));
        else td.textContent = cellText(column, record, index + 1);
        tr.append(td);
      }
      tbody.append(tr);
    });

    const empty = document.createElement('span');
    empty.slot = 'empty';
    empty.textContent = 'No teams';
    table.append(head, tbody, empty);
    return table;
  }

  /** The team cell: in compact columns its rank ("1. "), then its mark and its name. */
  private teamCell(id: number, rank: number): Node[] {
    const nodes: Node[] = [];
    if (this.columns === 'compact') nodes.push(document.createTextNode(`${rank}. `));
    if (this._marks) {
      const mark = createMark(this._marks.get(id));
      mark.className = 'mark';
      nodes.push(mark);
    }
    nodes.push(document.createTextNode(teamName(this._teams.get(id)?.name, id)));
    return nodes;
  }

  attributeChangedCallback(_name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    this.render();
  }

  connectedCallback(): void {
    if (!this._initialized) {
      this._initialized = true;
      this.resolveReady();
    }
    this.render();
  }
}

/** ".750", "1.000": three decimals without the leading zero, as standings print it. */
function pctText(record: LeagueTeamRecord): string {
  return winPct(record)
    .toFixed(3)
    .replace(/^0(?=\.)/, '');
}

function cellText(column: Column, record: LeagueTeamRecord, rank: number): string {
  switch (column) {
    case 'rank':
      return String(rank);
    case 'record':
      return `${record.wins}-${record.losses}-${record.ties}`;
    case 'wins':
      return String(record.wins);
    case 'losses':
      return String(record.losses);
    case 'ties':
      return String(record.ties);
    case 'pct':
      return pctText(record);
    default:
      return '';
  }
}

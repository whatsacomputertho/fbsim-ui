import type { FootballTeam, LeagueTeamRecord } from '@whatsacomputertho/fbsim-core/web';
import { COLOR_CSS, LAYOUT_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import { conferenceLabel, divisionLabel } from './league-labels.js';

/**
 * TEMPORARY stand-ins for fbsim-core data and logic its WASM module does not expose yet. Delete
 * them and use the core instead once it does (doc/fbsim-core-requests.md): `StandingsEntry`
 * and `ConferenceData` (request 3) and `winPct()` (request 10). Do not add logic here.
 */

/** One entry of `LeagueSeason.standings`: a team id and its record. */
type StandingsEntry = [number, LeagueTeamRecord];

/** A conference as `LeagueSeason.conferences` lists it; only the parts read here. */
interface ConferenceData {
  name: string;
  divisions: { name: string; teams: number[] }[];
}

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

/** A team's logo and color, which fbsim-core's team does not hold yet (request 4). */
export interface StandingsTeamMark {
  logo?: string | null;
  color?: string | null;
}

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
      --wact-comp-standings-table-swatch-ring-width: var(--wact-ref-layout-px-1);

      /* Color palette */
      --wact-comp-standings-table-swatch-ring-color: var(--wact-sys-color-outline);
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
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--wact-comp-standings-table-mark-size);
      height: var(--wact-comp-standings-table-mark-size);
      margin-inline-end: var(--wact-comp-standings-table-mark-gap);
      vertical-align: middle;
    }

    .logo {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }

    .swatch {
      box-sizing: border-box;
      width: 100%;
      height: 100%;
      border-radius: 50%;
      /* A ring keeps a color close to the surface visible; with no color, only the ring shows. */
      box-shadow: inset 0 0 0 var(--wact-comp-standings-table-swatch-ring-width)
        var(--wact-comp-standings-table-swatch-ring-color);
    }

    @media (forced-colors: active) {
      /* Keep the team color: it identifies the team, as a logo does. */
      .swatch {
        forced-color-adjust: none;
        box-shadow: inset 0 0 0 var(--wact-comp-standings-table-swatch-ring-width) CanvasText;
      }
    }

    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: -1px;
      padding: 0;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
      border: 0;
    }
  </style>
  <div id="body" part="body" class="groups"></div>
`;

/**
 * Standings: fbsim-core's ranking shown as tables, one per group.
 *
 * Properties (fbsim-core values, copied in):
 * - `standings`: `LeagueSeason.standings`, `[teamId, record]` pairs in fbsim-core's order (by
 *   win percentage, then wins). Each group keeps that order; ranks restart in each group.
 * - `teams`: `LeagueSeason.teams`, for the names.
 * - `conferences`: `LeagueSeason.conferences`, for the groups and their names.
 * - `marks`: each team's logo and color by team id, drawn before the name as on the matchup
 *   card, until fbsim-core's team holds them (request 4). Without it the rows have no marks.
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
 * PCT) are read out in full.
 *
 * Events (bubble, not composed): `team-open { id }`.
 */
export class WACTStandingsTable extends HTMLElement {
  static readonly tagName = 'wact-standings-table' as const;

  readonly root: ShadowRoot;

  private _standings: StandingsEntry[] = [];
  private _teams: Map<number, FootballTeam> = new Map();
  private _conferences: ConferenceData[] = [];
  private _marks: Map<number, StandingsTeamMark> | null = null;
  /** Logo URLs that failed to load; their teams show their color instead. */
  private _brokenLogos = new Set<string>();

  private _readyPromise: Promise<void> | null = null;
  private _resolveReady: (() => void) | null = null;
  private _initialized = false;

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.append(template.content.cloneNode(true));
    // A row's activation stays in this shadow root; the host names the team.
    this.root.addEventListener('row-activate', (e) => {
      const row = (e.target as HTMLElement).closest('[data-team-id]') as HTMLElement | null;
      if (!row) return;
      e.preventDefault();
      this.dispatchEvent(
        new CustomEvent<StandingsTeamOpenDetail>('team-open', {
          detail: { id: Number(row.dataset.teamId) },
          bubbles: true,
          composed: false,
        }),
      );
    });
  }

  static get observedAttributes(): string[] {
    return ['grouping', 'columns', 'limit', 'label', 'heading-level'];
  }

  get standings(): StandingsEntry[] {
    return structuredClone(this._standings);
  }

  set standings(value: readonly StandingsEntry[] | null | undefined) {
    this._standings = structuredClone([...(value ?? [])]);
    this.render();
  }

  get teams(): Map<number, FootballTeam> {
    return structuredClone(this._teams);
  }

  set teams(value: ReadonlyMap<number, FootballTeam> | null | undefined) {
    this._teams = new Map(structuredClone([...(value ?? [])]));
    this.render();
  }

  get conferences(): ConferenceData[] {
    return structuredClone(this._conferences);
  }

  set conferences(value: readonly ConferenceData[] | null | undefined) {
    this._conferences = structuredClone([...(value ?? [])]);
    this.render();
  }

  get marks(): Map<number, StandingsTeamMark> | null {
    return this._marks ? structuredClone(this._marks) : null;
  }

  set marks(value: ReadonlyMap<number, StandingsTeamMark> | null | undefined) {
    this._marks = value ? new Map(structuredClone([...value])) : null;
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
    const value = Number(this.getAttribute('limit'));
    return this.hasAttribute('limit') && Number.isInteger(value) && value > 0 ? value : null;
  }

  set limit(value: number | null) {
    if (value === null) this.removeAttribute('limit');
    else this.setAttribute('limit', String(value));
  }

  get label(): string {
    return this.getAttribute('label') || DEFAULT_LABEL;
  }

  set label(value: string) {
    this.setAttribute('label', value);
  }

  private get headingLevel(): number {
    const level = Number(this.getAttribute('heading-level') ?? 2);
    return Number.isInteger(level) ? Math.min(6, Math.max(2, level)) : 2;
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
    const body = this.root.getElementById('body') as HTMLElement;
    body.replaceChildren(
      ...this.groups().map((group) => this.renderGroup(group, this.headingLevel)),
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
    if (this._marks) nodes.push(this.markFor(id));
    nodes.push(document.createTextNode(this._teams.get(id)?.name ?? `Team ${id}`));
    return nodes;
  }

  /** The team's logo, or its color in a circle when it has no logo or the logo fails. */
  private markFor(teamId: number): HTMLElement {
    const { logo, color } = this._marks?.get(teamId) ?? {};
    const mark = document.createElement('span');
    mark.className = 'mark';
    mark.setAttribute('aria-hidden', 'true');
    const url = logo?.trim() || null;
    const swatch = (): HTMLElement => {
      const el = document.createElement('span');
      el.className = 'swatch';
      const value = color?.trim();
      const supports = typeof CSS !== 'undefined' && typeof CSS.supports === 'function';
      if (value && (!supports || CSS.supports('color', value))) el.style.backgroundColor = value;
      return el;
    };
    if (url && !this._brokenLogos.has(url)) {
      const img = document.createElement('img');
      img.className = 'logo';
      img.alt = '';
      img.src = url;
      img.addEventListener('error', () => {
        this._brokenLogos.add(url);
        img.replaceWith(swatch());
      });
      mark.append(img);
    } else {
      mark.append(swatch());
    }
    return mark;
  }

  attributeChangedCallback(_name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    this.render();
  }

  connectedCallback(): void {
    if (!this._initialized) {
      this._initialized = true;
      this._readyPromise ??= new Promise((r) => (this._resolveReady = r));
      this._resolveReady?.();
    }
    this.render();
  }

  whenReady(): Promise<void> {
    if (!this._readyPromise) {
      this._readyPromise = new Promise((resolve) => {
        this._resolveReady = resolve;
      });
    }
    return this._readyPromise;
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

function hiddenFromReaders(text: string): HTMLElement {
  const span = document.createElement('span');
  span.setAttribute('aria-hidden', 'true');
  span.textContent = text;
  return span;
}

function visuallyHidden(text: string): HTMLElement {
  const span = document.createElement('span');
  span.className = 'visually-hidden';
  span.textContent = text;
  return span;
}

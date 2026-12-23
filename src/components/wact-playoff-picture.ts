import type {
  LeagueSeasonMatchup,
  LeagueSeasonPlayoffs,
  LeagueSeasonWeek,
  LeagueTeamRecord,
  PlayoffPicture,
  PlayoffPictureEntry,
  PlayoffStatus,
} from '@whatsacomputertho/fbsim-core/web';
import { COLOR_CSS, LAYOUT_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';

/**
 * TEMPORARY stand-ins for fbsim-core data and logic its WASM module does not expose yet. Delete
 * them and use the core instead once it does (doc/fbsim-core-requests.md): `ConferenceData`
 * (request 3), `winnerOf()` (request 2), `pictureByConference()` (request 8) and
 * `playoffRun()` (request 9). Do not add logic here.
 */

/** A conference as `LeagueSeason.conferences` lists it; only the parts read here. */
interface ConferenceData {
  name: string;
  divisions: { teams: number[] }[];
}

/** Stand-in for `LeagueSeasonMatchup::winner()`: the winning team's id. */
function winnerOf(matchup: LeagueSeasonMatchup): number | null {
  const { context } = matchup;
  if (!context.game_over) return null;
  if (context.home_score > context.away_score) return matchup.home_team;
  if (context.away_score > context.home_score) return matchup.away_team;
  return null;
}

/**
 * Stand-in for the picture saying whether it is by conference. `LeagueSeason.playoffPicture()`
 * passes no options, so fbsim-core builds it by conference whenever the season has two or more.
 */
function pictureByConference(conferences: readonly ConferenceData[]): boolean {
  return conferences.length > 1;
}

/** Where a team stands in the playoffs: the round it is in or lost in (counted over all). */
interface PlayoffRun {
  round: number;
  out: boolean;
  champion: boolean;
}

/**
 * Stand-in for a team's playoff status: the last game it has in its conference bracket and
 * then the winners bracket. A team with no game yet has a first-round bye.
 */
function playoffRun(
  playoffs: LeagueSeasonPlayoffs,
  bracket: number,
  teamId: number,
  totalRounds: number,
): PlayoffRun {
  const rounds: LeagueSeasonWeek[] = [
    ...(playoffs.conference_brackets.get(bracket) ?? []),
    ...(playoffs.winners_bracket ?? []),
  ];
  for (let round = rounds.length - 1; round >= 0; round--) {
    const game = rounds[round].matchups.find(
      (matchup) => matchup.home_team === teamId || matchup.away_team === teamId,
    );
    if (!game) continue;
    const winner = winnerOf(game);
    if (winner === null) return { round, out: false, champion: false };
    if (winner !== teamId) return { round, out: true, champion: false };
    const last = round === totalRounds - 1;
    return { round: last ? round : round + 1, out: false, champion: last };
  }
  return { round: Math.min(1, totalRounds - 1), out: false, champion: false };
}

/** The phase of the season the picture shows. */
export type PlayoffPictureColumns = 'race' | 'seeding' | 'playoffs';

const COLUMNS: readonly PlayoffPictureColumns[] = ['race', 'seeding', 'playoffs'];

/** A clinch letter and what it means. */
type Clinch = 'z' | 'y' | 'x' | 'e';

const CLINCH_MEANING: Record<Clinch, string> = {
  z: 'Clinched #1 seed',
  y: 'Clinched division',
  x: 'Clinched playoff berth',
  e: 'Eliminated',
};

const CLINCH_ORDER: readonly Clinch[] = ['z', 'y', 'x', 'e'];

/** One row, as drawn. */
interface Row {
  teamId: number;
  name: string;
  conference: string | null;
  seed: number | null;
  record: LeagueTeamRecord | null;
  clinch: Clinch | null;
  magic: string;
  gamesBack: string;
  status: string;
  muted: boolean;
}

/** A section of rows: its table's columns and what an empty section says. */
interface Section {
  label: string;
  meta?: string;
  columns: readonly Column[];
  rows: Row[];
  empty: string;
}

type Column = 'seed' | 'team' | 'record' | 'magic' | 'gb' | 'status';

/** Column headers: the shown text, and what a screen reader says when it differs. */
const HEADERS: Record<Column, { text: string; spoken?: string }> = {
  seed: { text: 'Seed' },
  team: { text: 'Team' },
  record: { text: 'Record' },
  magic: { text: 'Magic #', spoken: 'Magic number' },
  gb: { text: 'GB', spoken: 'Games behind' },
  status: { text: 'Status' },
};

const NUMERIC: ReadonlySet<Column> = new Set(['seed', 'magic', 'gb']);

const RACE_LEGEND = 'GB = Games behind cutoff · Magic # = Wins needed to clinch';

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
      --wact-comp-playoff-picture-section-gap:   var(--wact-sys-spacing-xl);
      --wact-comp-playoff-picture-block-gap:     var(--wact-sys-spacing-2xl);
      --wact-comp-playoff-picture-heading-gap:   var(--wact-sys-spacing-sm);
      --wact-comp-playoff-picture-legend-gap:    var(--wact-sys-spacing-md);
      --wact-comp-playoff-picture-seed-width:    4em;
      --wact-comp-playoff-picture-record-width:  6.5em;
      --wact-comp-playoff-picture-number-width:  6.5em;
      --wact-comp-playoff-picture-status-width:  12em;
      --wact-comp-playoff-picture-cell-padding:  var(--wact-sys-spacing-md);
      --wact-comp-playoff-picture-mark-size:     var(--wact-ref-layout-px-20);
      --wact-comp-playoff-picture-mark-gap:      var(--wact-sys-spacing-sm);
      --wact-comp-playoff-picture-swatch-ring-width: var(--wact-ref-layout-px-1);

      /* Typeface */
      --wact-comp-playoff-picture-heading-size:  var(--wact-sys-typeface-title-small-size);
      --wact-comp-playoff-picture-heading-weight: var(--wact-sys-typeface-weight-bold);
      --wact-comp-playoff-picture-small-size:    var(--wact-sys-typeface-body-small-size);

      /* Color palette */
      --wact-comp-playoff-picture-heading-color: var(--wact-sys-color-on-surface);
      --wact-comp-playoff-picture-muted-color:   var(--wact-sys-color-on-surface-variant);
      --wact-comp-playoff-picture-swatch-ring-color: var(--wact-sys-color-outline);
    }

    :host([hidden]) {
      display: none;
    }

    /* The picture's own width decides whether the Status column fits. */
    #body {
      container-type: inline-size;
      display: flex;
      flex-direction: column;
      gap: var(--wact-comp-playoff-picture-block-gap);
    }

    .block,
    .sections {
      display: flex;
      flex-direction: column;
      gap: var(--wact-comp-playoff-picture-section-gap);
    }

    .block-heading {
      margin: 0 0 var(--wact-comp-playoff-picture-heading-gap);
      font-size: var(--wact-comp-playoff-picture-heading-size);
      font-weight: var(--wact-comp-playoff-picture-heading-weight);
      color: var(--wact-comp-playoff-picture-heading-color);
    }

    /* Fixed widths for every column but Team, so the sections' columns line up. */
    .seed { width: var(--wact-comp-playoff-picture-seed-width); }
    .record { width: var(--wact-comp-playoff-picture-record-width); }
    .magic,
    .gb { width: var(--wact-comp-playoff-picture-number-width); }
    .status { width: var(--wact-comp-playoff-picture-status-width); }

    /* A section without seeds starts its Team column where the seeded sections do. */
    .unseeded .team {
      padding-inline-start: calc(
        var(--wact-comp-playoff-picture-seed-width) + var(--wact-comp-playoff-picture-cell-padding)
      );
    }

    /* The race's Status column spells out the position once the picture is wide enough. */
    .race .status {
      display: none;
    }

    @container (min-width: 720px) {
      .race .status {
        display: table-cell;
      }
    }

    .tag,
    .empty,
    #legend {
      color: var(--wact-comp-playoff-picture-muted-color);
    }

    /* The team's mark, as on the matchup card: its logo, or its color in a circle. */
    .mark {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--wact-comp-playoff-picture-mark-size);
      height: var(--wact-comp-playoff-picture-mark-size);
      margin-inline-end: var(--wact-comp-playoff-picture-mark-gap);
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
      box-shadow: inset 0 0 0 var(--wact-comp-playoff-picture-swatch-ring-width)
        var(--wact-comp-playoff-picture-swatch-ring-color);
    }

    @media (forced-colors: active) {
      /* Keep the team color: it identifies the team, as a logo does. */
      .swatch {
        forced-color-adjust: none;
        box-shadow: inset 0 0 0 var(--wact-comp-playoff-picture-swatch-ring-width) CanvasText;
      }
    }

    abbr {
      text-decoration: none;
      cursor: help;
    }

    .empty,
    #legend {
      margin: 0;
      font-size: var(--wact-comp-playoff-picture-small-size);
    }

    #legend {
      margin-top: var(--wact-comp-playoff-picture-legend-gap);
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

    [hidden] {
      display: none !important;
    }
  </style>
  <div id="body" part="body"></div>
  <p id="legend" part="legend" hidden></p>
`;

/**
 * A team's logo and color, which fbsim-core's team does not hold yet
 * (doc/fbsim-core-requests.md, request 4). With neither, the mark is an empty ring.
 */
export interface PlayoffPictureTeamMark {
  logo?: string | null;
  color?: string | null;
}

/** `team-open` detail: the team whose row was activated. */
export interface PlayoffPictureTeamOpenDetail {
  id: number;
}

/**
 * The playoff race in the look of a playoff picture: teams in sections with seeds, records and
 * clinch letters before the name (z- clinched the #1 seed, y- clinched a division, x- clinched a
 * playoff berth, e- eliminated), then a legend of the letters and columns in use.
 *
 * Properties (fbsim-core values, copied in):
 * - `picture`: `LeagueSeason.playoffPicture()`, a `PlayoffPicture`. Gives every row its team,
 *   record, status, magic number and games behind.
 * - `playoffs`: `LeagueSeason.playoffs`, for `columns="playoffs"`: seeds and each team's round.
 * - `conferences`: `LeagueSeason.conferences`, for the conference names: block headings, the
 *   `conference` filter and a tag after each team's name.
 * - `marks`: each team's logo and color by team id (`PlayoffPictureTeamMark`), drawn before the
 *   name as on the matchup card: the logo, or the color in a circle when there is no logo or it
 *   fails to load. Without `marks` the rows have no marks. It stands in until fbsim-core's team
 *   holds a logo and color (request 4); the picture then reads them from `LeagueSeason.teams`.
 *
 * Attributes:
 * - `columns`: the phase. `race` (default; regular season): In Playoff Position (Seed, Team,
 *   Record, Magic #), In the Hunt and Eliminated (Team, Record, GB); a Status column joins once
 *   the picture is 720 px wide. `seeding` (seeds are set): Playoff Seeds ("4 of 6 teams
 *   qualify"), then Missed the Playoffs ("Every team qualified" when empty). `playoffs`: Playoff
 *   Seeding with each team's round ("Semifinals", "Lost in Semifinals"); teams that are out are
 *   muted.
 * - `split`: one block per conference under its name, seeds counted from 1 in each. Data that
 *   is by conference (a picture of a season with conferences, conference-bracket playoffs) is
 *   always split, since its seeds repeat.
 * - `conference`: a conference name: only that conference, without blocks or tags.
 * - `heading-level`: the level of the block headings, or of the sections without blocks (2 to
 *   6, default 2); sections in a block are one level below.
 *
 * With conferences and neither `split` nor `conference`, each team is tagged with its
 * conference. Each letter is an `<abbr>` with its meaning, and the row's team cell reads it out
 * ("Bears, clinched division"). Rows are interactive: a click or Enter fires `team-open`.
 *
 * Events (bubble, not composed): `team-open { id }`.
 */
export class WACTPlayoffPicture extends HTMLElement {
  static readonly tagName = 'wact-playoff-picture' as const;

  readonly root: ShadowRoot;

  private _picture: PlayoffPicture | null = null;
  private _playoffs: LeagueSeasonPlayoffs | null = null;
  private _conferences: ConferenceData[] = [];
  private _marks: Map<number, PlayoffPictureTeamMark> | null = null;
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
        new CustomEvent<PlayoffPictureTeamOpenDetail>('team-open', {
          detail: { id: Number(row.dataset.teamId) },
          bubbles: true,
          composed: false,
        }),
      );
    });
  }

  static get observedAttributes(): string[] {
    return ['columns', 'split', 'conference', 'heading-level'];
  }

  get picture(): PlayoffPicture | null {
    return this._picture ? structuredClone(this._picture) : null;
  }

  set picture(value: PlayoffPicture | null) {
    this._picture = value ? structuredClone(value) : null;
    this.render();
  }

  get playoffs(): LeagueSeasonPlayoffs | null {
    return this._playoffs ? structuredClone(this._playoffs) : null;
  }

  set playoffs(value: LeagueSeasonPlayoffs | null) {
    this._playoffs = value ? structuredClone(value) : null;
    this.render();
  }

  get marks(): Map<number, PlayoffPictureTeamMark> | null {
    return this._marks ? structuredClone(this._marks) : null;
  }

  set marks(value: ReadonlyMap<number, PlayoffPictureTeamMark> | null | undefined) {
    this._marks = value ? new Map(structuredClone([...value])) : null;
    this.render();
  }

  get conferences(): ConferenceData[] {
    return structuredClone(this._conferences);
  }

  set conferences(value: readonly ConferenceData[] | null | undefined) {
    this._conferences = structuredClone([...(value ?? [])]);
    this.render();
  }

  get columns(): PlayoffPictureColumns {
    const value = this.getAttribute('columns') as PlayoffPictureColumns | null;
    return value && COLUMNS.includes(value) ? value : 'race';
  }

  set columns(value: PlayoffPictureColumns) {
    this.setAttribute('columns', value);
  }

  get split(): boolean {
    return this.hasAttribute('split');
  }

  set split(value: boolean) {
    this.toggleAttribute('split', value);
  }

  get conference(): string {
    return this.getAttribute('conference') ?? '';
  }

  set conference(value: string) {
    if (value) this.setAttribute('conference', value);
    else this.removeAttribute('conference');
  }

  private get headingLevel(): number {
    const level = Number(this.getAttribute('heading-level') ?? 2);
    return Number.isInteger(level) ? Math.min(6, Math.max(2, level)) : 2;
  }

  /** The index of each team's conference. */
  private conferenceOf(teamId: number): number | null {
    const index = this._conferences.findIndex((conference) =>
      conference.divisions.some((division) => division.teams.includes(teamId)),
    );
    return index === -1 ? null : index;
  }

  private entryFor(teamId: number): PlayoffPictureEntry | undefined {
    return this._picture?.entries.find((entry) => entry.team_id === teamId);
  }

  // ── Rows ────────────────────────────────────────────────────────────────

  private baseRow(teamId: number, entry: PlayoffPictureEntry | undefined): Row {
    const index = this.conferenceOf(teamId);
    return {
      teamId,
      name: entry?.team_name ?? `Team ${teamId}`,
      conference: index === null ? null : this._conferences[index].name,
      seed: entry ? seedOf(entry.status) : null,
      record: entry?.current_record ?? null,
      clinch: entry ? clinchOf(entry.status) : null,
      magic: '',
      gamesBack: '',
      status: '',
      muted: false,
    };
  }

  private raceRow(entry: PlayoffPictureEntry): Row {
    const row = this.baseRow(entry.team_id, entry);
    row.magic = entry.magic_number === undefined ? '—' : String(entry.magic_number);
    row.gamesBack = entry.games_back.toFixed(1);
    row.status = statusText(entry.status);
    row.muted = entry.status === 'Eliminated';
    return row;
  }

  // ── Sections ────────────────────────────────────────────────────────────

  private raceSections(entries: PlayoffPictureEntry[]): Section[] {
    const rows = entries.map((entry) => this.raceRow(entry));
    const seeded = rows.filter((row) => row.seed !== null).sort(bySeed);
    return [
      {
        label: 'In Playoff Position',
        columns: ['seed', 'team', 'record', 'magic', 'status'],
        rows: seeded,
        empty: 'No teams in playoff position',
      },
      {
        label: 'In the Hunt',
        columns: ['team', 'record', 'gb', 'status'],
        rows: rows.filter((row) => row.seed === null && !row.muted),
        empty: 'No teams in the hunt',
      },
      {
        label: 'Eliminated',
        columns: ['team', 'record', 'gb', 'status'],
        rows: rows.filter((row) => row.muted),
        empty: 'No teams eliminated yet',
      },
    ];
  }

  private seedingSections(entries: PlayoffPictureEntry[]): Section[] {
    const rows = entries.map((entry) => this.baseRow(entry.team_id, entry));
    const seeded = rows.filter((row) => row.seed !== null).sort(bySeed);
    const missed = rows.filter((row) => row.seed === null);
    for (const row of missed) row.muted = true;
    return [
      {
        label: 'Playoff Seeds',
        meta: `${seeded.length} of ${rows.length} teams qualify`,
        columns: ['seed', 'team', 'record'],
        rows: seeded,
        empty: 'No teams qualify',
      },
      {
        label: 'Missed the Playoffs',
        columns: ['team', 'record'],
        rows: missed,
        empty: 'Every team qualified',
      },
    ];
  }

  private playoffSections(bracket: number): Section[] {
    const playoffs = this._playoffs;
    const teams = playoffs?.teams.teams.get(bracket);
    if (!playoffs || !teams) return [];
    const totalRounds = roundCount(playoffs);
    const rows: Row[] = [...teams].map(([teamId, team]) => {
      const row = this.baseRow(teamId, this.entryFor(teamId));
      row.seed = team.seed;
      if (!this.entryFor(teamId)) row.name = team.short_name;
      const run = playoffRun(playoffs, bracket, teamId, totalRounds);
      const name = roundName(run.round, totalRounds);
      row.status = run.champion ? 'Champion' : run.out ? `Lost in ${name}` : name;
      row.muted = run.out;
      return row;
    });
    return [
      {
        label: 'Playoff Seeding',
        columns: ['seed', 'team', 'status', 'record'],
        rows: rows.sort(bySeed),
        empty: 'No playoff teams',
      },
    ];
  }

  /**
   * The picture's blocks: one per conference when split (or when the data is by conference),
   * one for the chosen conference, or a single block without a heading.
   */
  private blocks(): { heading: string | null; sections: Section[] }[] {
    const columns = this.columns;
    const chosen = this.conference
      ? this._conferences.findIndex((conference) => conference.name === this.conference)
      : -1;
    const byConference =
      columns === 'playoffs'
        ? (this._playoffs?.teams.teams.size ?? 0) > 1
        : pictureByConference(this._conferences);

    const sectionsFor = (conference: number | null): Section[] => {
      if (columns === 'playoffs') {
        // Conference-bracket playoffs list each conference's teams under its index; one
        // combined bracket lists them all under 0.
        const sections = this.playoffSections(byConference ? (conference ?? 0) : 0);
        if (!byConference && conference !== null) {
          for (const section of sections) {
            section.rows = section.rows.filter(
              (row) => this.conferenceOf(row.teamId) === conference,
            );
          }
        }
        return sections;
      }
      const entries = (this._picture?.entries ?? []).filter(
        (entry) => conference === null || this.conferenceOf(entry.team_id) === conference,
      );
      return columns === 'seeding' ? this.seedingSections(entries) : this.raceSections(entries);
    };

    if (chosen !== -1) return [{ heading: null, sections: sectionsFor(chosen) }];
    if ((this.split || byConference) && this._conferences.length > 1) {
      return this._conferences.map((conference, index) => ({
        heading: conference.name,
        sections: sectionsFor(index),
      }));
    }
    return [{ heading: null, sections: sectionsFor(null) }];
  }

  // ── Rendering ───────────────────────────────────────────────────────────

  private render(): void {
    if (!this._initialized) return;
    const body = this.root.getElementById('body') as HTMLElement;
    const legend = this.root.getElementById('legend') as HTMLElement;
    body.replaceChildren();

    const hasData = this.columns === 'playoffs' ? this._playoffs !== null : this._picture !== null;
    if (!hasData) {
      legend.hidden = true;
      return;
    }

    const blocks = this.blocks();
    const level = this.headingLevel;
    const tagged =
      this._conferences.length > 1 &&
      blocks.length === 1 &&
      blocks[0].heading === null &&
      !this.conference;
    const letters = new Set<Clinch>();

    for (const block of blocks) {
      const sectionLevel = block.heading === null ? level : Math.min(6, level + 1);
      const wrapper = document.createElement(block.heading === null ? 'div' : 'section');
      wrapper.className = block.heading === null ? 'sections' : 'block';
      if (block.heading !== null) {
        const heading = document.createElement(`h${level}`);
        heading.className = 'block-heading';
        heading.id = `block-${blocks.indexOf(block)}`;
        heading.textContent = block.heading;
        wrapper.setAttribute('aria-labelledby', heading.id);
        wrapper.append(heading);
      }
      const sections = document.createElement('div');
      sections.className = 'sections';
      for (const section of block.sections) {
        for (const row of section.rows) if (row.clinch) letters.add(row.clinch);
        sections.append(this.renderSection(section, sectionLevel, block.heading, tagged));
      }
      wrapper.append(sections);
      body.append(wrapper);
    }

    const parts = CLINCH_ORDER.filter((letter) => letters.has(letter)).map(
      (letter) => `${letter}- ${CLINCH_MEANING[letter]}`,
    );
    if (this.columns === 'race') parts.push(RACE_LEGEND);
    legend.textContent = parts.join(' · ');
    legend.hidden = parts.length === 0;
  }

  private renderSection(
    section: Section,
    level: number,
    block: string | null,
    tagged: boolean,
  ): HTMLElement {
    const el = document.createElement('wact-section');
    el.setAttribute('label', section.label);
    el.setAttribute('heading-level', String(level));
    if (section.meta) {
      const meta = document.createElement('span');
      meta.slot = 'meta';
      meta.textContent = section.meta;
      el.append(meta);
    }
    if (section.rows.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = section.empty;
      el.append(empty);
      return el;
    }

    const table = document.createElement('wact-table');
    table.setAttribute('caption', block ? `${block}, ${section.label}` : section.label);
    table.className = [
      this.columns === 'race' ? 'race' : '',
      section.columns.includes('seed') ? '' : 'unseeded',
    ]
      .filter(Boolean)
      .join(' ');

    const head = document.createElement('wact-thead');
    const headRow = document.createElement('wact-tr');
    for (const column of section.columns) {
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
    for (const row of section.rows) {
      const tr = document.createElement('wact-tr');
      tr.setAttribute('interactive', '');
      tr.dataset.teamId = String(row.teamId);
      if (row.muted) tr.setAttribute('muted', '');
      for (const column of section.columns) {
        const td = document.createElement('wact-td');
        td.className = column;
        if (NUMERIC.has(column)) td.setAttribute('numeric', '');
        if (column === 'team') {
          if (this._marks) td.append(this.markFor(row.teamId));
          td.append(...teamCell(row, tagged));
        } else td.textContent = cellText(row, column);
        tr.append(td);
      }
      tbody.append(tr);
    }
    table.append(head, tbody);
    el.append(table);
    return el;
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

// ── Formatting ────────────────────────────────────────────────────────────

/** The seed a status holds, or null for teams out of position. */
function seedOf(status: PlayoffStatus): number | null {
  if (status === 'ClinchedTopSeed') return 1;
  if (typeof status === 'object' && 'ClinchedPlayoffs' in status) {
    return status.ClinchedPlayoffs.current_seed;
  }
  if (typeof status === 'object' && 'InPlayoffPosition' in status) {
    return status.InPlayoffPosition.current_seed;
  }
  return null;
}

/** The letter a status earns. fbsim-core has no division status yet, so y never shows. */
function clinchOf(status: PlayoffStatus): Clinch | null {
  if (status === 'ClinchedTopSeed') return 'z';
  if (status === 'Eliminated') return 'e';
  if (typeof status === 'object' && 'ClinchedPlayoffs' in status) return 'x';
  return null;
}

function statusText(status: PlayoffStatus): string {
  if (status === 'ClinchedTopSeed') return CLINCH_MEANING.z;
  if (status === 'Eliminated') return CLINCH_MEANING.e;
  if (status === 'InTheHunt') return 'In the hunt';
  if ('ClinchedPlayoffs' in status) return CLINCH_MEANING.x;
  return `In position (seed #${status.InPlayoffPosition.current_seed})`;
}

function bySeed(a: Row, b: Row): number {
  return (a.seed ?? Infinity) - (b.seed ?? Infinity);
}

/**
 * The number of rounds the playoffs will have, generated or not (fbsim-core creates each round
 * as the one before ends): enough to bring each bracket's teams down to one, then the winners
 * bracket's conference champions. Laying out rounds to come is the UI's job.
 */
function roundCount(playoffs: LeagueSeasonPlayoffs): number {
  const brackets = [...playoffs.teams.teams.values()];
  const roundsFor = (teams: number): number => (teams > 1 ? Math.ceil(Math.log2(teams)) : 0);
  const conferenceRounds = Math.max(0, ...brackets.map((teams) => roundsFor(teams.size)));
  return conferenceRounds + (brackets.length > 1 ? roundsFor(brackets.length) : 0);
}

/** A round's name, counted back from the last: Championship, Semifinals, Quarterfinals. */
function roundName(round: number, total: number): string {
  const fromEnd = total - 1 - round;
  if (fromEnd === 0) return 'Championship';
  if (fromEnd === 1) return 'Semifinals';
  if (fromEnd === 2) return 'Quarterfinals';
  return `Round ${round + 1}`;
}

function recordText(record: LeagueTeamRecord | null): string {
  return record ? `${record.wins}-${record.losses}-${record.ties}` : '—';
}

function cellText(row: Row, column: Column): string {
  switch (column) {
    case 'seed':
      return row.seed === null ? '' : String(row.seed);
    case 'record':
      return recordText(row.record);
    case 'magic':
      return row.magic;
    case 'gb':
      return row.gamesBack;
    case 'status':
      return row.status;
    default:
      return '';
  }
}

/**
 * The team cell: the clinch letter (an `<abbr>` shown as "y-"), the name and the conference
 * tag. A screen reader hears "Bears, clinched division" instead of the letter.
 */
function teamCell(row: Row, tagged: boolean): Node[] {
  const nodes: Node[] = [];
  if (row.clinch) {
    const abbr = document.createElement('abbr');
    abbr.title = CLINCH_MEANING[row.clinch];
    abbr.textContent = row.clinch;
    abbr.setAttribute('aria-hidden', 'true');
    nodes.push(abbr, hiddenFromReaders('-'));
  }
  nodes.push(document.createTextNode(row.name));
  if (row.clinch) nodes.push(visuallyHidden(`, ${CLINCH_MEANING[row.clinch].toLowerCase()}`));
  if (tagged && row.conference) {
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = ` (${row.conference})`;
    nodes.push(tag);
  }
  return nodes;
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

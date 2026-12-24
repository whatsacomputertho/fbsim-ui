import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import {
  FootballTeam,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
  Rng,
} from '@whatsacomputertho/fbsim-core/web';
import {
  WACTStandingsTable,
  type StandingsTeamOpenDetail,
} from '../../components/wact-standings-table.js';
import { conferenceLabel, divisionLabel } from '../../components/league-labels.js';
import { WACTSection } from '../../components/wact-section.js';
import { WACTTable } from '../../components/wact-table.js';
import { WACTThead } from '../../components/wact-thead.js';
import { WACTTbody } from '../../components/wact-tbody.js';
import { WACTTr } from '../../components/wact-tr.js';
import { WACTTh } from '../../components/wact-th.js';
import { WACTTd } from '../../components/wact-td.js';
import { WACTTeamMark } from '../../components/wact-team-mark.js';

// Seasons scheduled and played by fbsim-core: eight teams in East and West, each split into
// North and South, or no conferences at all. The standings, teams and conference lists are what
// the component takes. Casts: these bindings return `any` (request 3).
type Standings = WACTStandingsTable['standings'];
type Teams = WACTStandingsTable['teams'];
type Conferences = WACTStandingsTable['conferences'];

const NAMES = ['Bears', 'Lions', 'Packers', 'Vikings', 'Rams', 'Saints', 'Falcons', 'Seahawks'];
const LAYOUT: [string, [string, number[]][]][] = [
  [
    'East',
    [
      ['North', [0, 3]],
      ['South', [1, 2]],
    ],
  ],
  [
    'West',
    [
      ['North', [4, 7]],
      ['South', [5, 6]],
    ],
  ],
];

function newSeason(withConferences: boolean, rng: Rng): LeagueSeason {
  const season = new LeagueSeason();
  NAMES.forEach((name, id) =>
    season.addTeam(id, FootballTeam.fromOveralls(name, name.slice(0, 3), 50 + id * 5, 60)),
  );
  if (withConferences) {
    for (const [conferenceName, divisions] of LAYOUT) {
      const conference = LeagueConference.withName(conferenceName);
      for (const [divisionName, teams] of divisions) {
        const division = LeagueDivision.withName(divisionName);
        teams.forEach((id) => division.addTeam(id));
        conference.addDivision(division);
      }
      season.addConference(conference);
    }
  }
  season.generateSchedule(
    {
      weeks: 7,
      shift: undefined,
      permute: undefined,
      division_games: undefined,
      conference_games: undefined,
      cross_conference_games: undefined,
    },
    rng,
  );
  return season;
}

const rng = Rng.fromSeed(21n);
const season = newSeason(true, rng);
const TEAMS = season.teams as Teams;
const CONFERENCES = season.conferences as Conferences;
const WEEK_ONE = season.standings as Standings;
for (let week = 0; week < 3; week++) season.simWeek(week, rng);
const STANDINGS = season.standings as Standings;
const EAST = season.conferenceStandings(0) as Standings;
const EAST_NORTH = season.divisionStandings(0, 0) as Standings;
season.free();

const flat = newSeason(false, rng);
for (let week = 0; week < 3; week++) flat.simWeek(week, rng);
const FLAT = flat.standings as Standings;
const DEFAULT_CONFERENCES = flat.conferences as Conferences;
flat.free();
rng.free();

const nameOf = (id: number): string => NAMES[id];
const recordText = ([, r]: Standings[number]): string => `${r.wins}-${r.losses}-${r.ties}`;

describe('WACTStandingsTable', () => {
  let el: WACTStandingsTable;

  beforeAll(() => {
    for (const ctor of [
      WACTStandingsTable,
      WACTSection,
      WACTTable,
      WACTThead,
      WACTTbody,
      WACTTr,
      WACTTh,
      WACTTd,
      WACTTeamMark,
    ]) {
      if (!customElements.get(ctor.tagName)) customElements.define(ctor.tagName, ctor);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  const create = async (
    setup: (table: WACTStandingsTable) => void,
  ): Promise<WACTStandingsTable> => {
    el = document.createElement('wact-standings-table') as WACTStandingsTable;
    el.teams = TEAMS;
    el.conferences = CONFERENCES;
    el.standings = STANDINGS;
    setup(el);
    document.body.appendChild(el);
    await el.whenReady();
    return el;
  };

  const tables = (root: ParentNode = el.root): WACTTable[] => [
    ...root.querySelectorAll<WACTTable>('wact-table'),
  ];
  const sections = (): WACTSection[] => [...el.root.querySelectorAll<WACTSection>('wact-section')];
  const section = (label: string): WACTSection =>
    sections().find((s) => s.getAttribute('label') === label) as WACTSection;
  const headers = (table: WACTTable): string[] =>
    [...table.querySelectorAll('wact-th')].map((th) => th.textContent ?? '');
  const rows = (root: ParentNode): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>('wact-tbody wact-tr'),
  ];
  const cells = (row: HTMLElement): string[] =>
    [...row.querySelectorAll('wact-td')].map((td) => td.textContent ?? '');
  const ids = (root: ParentNode): number[] => rows(root).map((r) => Number(r.dataset.teamId));

  it('should have the correct tag name', () => {
    expect(WACTStandingsTable.tagName).toBe('wact-standings-table');
  });

  it('shows one empty table without standings', async () => {
    await create((t) => (t.standings = []));
    expect(tables()).toHaveLength(1);
    expect(rows(el.root)).toHaveLength(0);
    expect(tables()[0].querySelector('[slot="empty"]')?.textContent).toBe('No teams');
  });

  describe('columns', () => {
    it('defaults to full: #, W, L, T and PCT, read out in full', async () => {
      await create(() => {});
      expect(el.columns).toBe('full');
      expect(headers(tables()[0])).toEqual([
        '#Rank',
        'Team',
        'WWins',
        'LLosses',
        'TTies',
        'PCTWin percentage',
      ]);
      for (const th of tables()[0].querySelectorAll('wact-th')) {
        const shown = th.querySelector('[aria-hidden="true"]');
        if (shown) expect(th.querySelector('.visually-hidden')).not.toBeNull();
      }
    });

    it('lists fbsim-core’s standings in order, with counts and PCT', async () => {
      await create(() => {});
      expect(ids(el.root)).toEqual(STANDINGS.map(([id]) => id));
      rows(el.root).forEach((row, index) => {
        const [id, r] = STANDINGS[index];
        const games = r.wins + r.losses + r.ties;
        const pct = games ? (r.wins + r.ties / 2) / games : 0;
        expect(cells(row)).toEqual([
          String(index + 1),
          nameOf(id),
          String(r.wins),
          String(r.losses),
          String(r.ties),
          pct.toFixed(3).replace(/^0/, ''),
        ]);
      });
    });

    it('prints PCT with three decimals and no leading zero', async () => {
      await create((t) => {
        t.standings = [
          [0, { wins: 3, losses: 0, ties: 0 }],
          [1, { wins: 1, losses: 1, ties: 1 }],
          [2, { wins: 0, losses: 3, ties: 0 }],
          [3, { wins: 0, losses: 0, ties: 0 }],
        ];
      });
      expect(rows(el.root).map((r) => cells(r)[5])).toEqual(['1.000', '.500', '.000', '.000']);
    });

    it('compact shows the rank before the name and the record', async () => {
      await create((t) => (t.columns = 'compact'));
      expect(headers(tables()[0])).toEqual(['Team', 'Record']);
      rows(el.root).forEach((row, index) => {
        expect(cells(row)).toEqual([
          `${index + 1}. ${nameOf(STANDINGS[index][0])}`,
          recordText(STANDINGS[index]),
        ]);
      });
    });

    it('marks the number columns as numeric', async () => {
      await create(() => {});
      const numeric = [...tables()[0].querySelectorAll('wact-th')].map((th) =>
        th.hasAttribute('numeric'),
      );
      expect(numeric).toEqual([true, false, true, true, true, true]);
    });

    it('falls back to full for an unknown value', async () => {
      await create((t) => t.setAttribute('columns', 'wide'));
      expect(el.columns).toBe('full');
      expect(headers(tables()[0])).toHaveLength(6);
    });
  });

  describe('grouping', () => {
    it('league is one table named by the label, with no heading', async () => {
      await create(() => {});
      expect(el.grouping).toBe('league');
      expect(sections()).toHaveLength(0);
      expect(tables()).toHaveLength(1);
      expect(tables()[0].getAttribute('caption')).toBe('Standings');
      el.label = 'League standings';
      expect(tables()[0].getAttribute('caption')).toBe('League standings');
    });

    it('conference is a table per conference under its heading', async () => {
      await create((t) => (t.grouping = 'conference'));
      expect(sections().map((s) => s.getAttribute('label'))).toEqual([
        'East Conference',
        'West Conference',
      ]);
      const east = section('East Conference');
      expect(tables(east)[0].getAttribute('caption')).toBe('East Conference');
      // The same order as fbsim-core's conference standings, ranks from 1.
      expect(ids(east)).toEqual(EAST.map(([id]) => id));
      expect(cells(rows(east)[0])[0]).toBe('1');
    });

    it('division nests a table per division under its conference', async () => {
      await create((t) => (t.grouping = 'division'));
      const east = section('East Conference');
      const divisions = [...east.querySelectorAll('wact-section')];
      expect(divisions.map((s) => s.getAttribute('label'))).toEqual([
        'North Division',
        'South Division',
      ]);
      expect(tables(east)).toHaveLength(2);
      expect(tables(divisions[0])[0].getAttribute('caption')).toBe(
        'East Conference, North Division',
      );
      expect(ids(divisions[0])).toEqual(EAST_NORTH.map(([id]) => id));
      // Ranks restart in each division.
      expect(rows(divisions[1]).map((r) => cells(r)[0])).toEqual(['1', '2']);
    });

    it('puts headings at heading-level, divisions one below', async () => {
      await create((t) => {
        t.grouping = 'division';
        t.setAttribute('heading-level', '3');
      });
      expect(section('East Conference').getAttribute('heading-level')).toBe('3');
      expect(section('North Division').getAttribute('heading-level')).toBe('4');
      el.setAttribute('heading-level', '9');
      expect(section('East Conference').getAttribute('heading-level')).toBe('6');
      expect(section('North Division').getAttribute('heading-level')).toBe('6');
    });

    it('is one table when there are no conferences', async () => {
      await create((t) => {
        t.conferences = [];
        t.grouping = 'division';
      });
      expect(sections()).toHaveLength(0);
      expect(ids(el.root)).toEqual(STANDINGS.map(([id]) => id));
    });

    it('lists teams in no conference last, under Other Teams', async () => {
      await create((t) => {
        t.grouping = 'conference';
        t.conferences = CONFERENCES.slice(0, 1);
      });
      expect(sections().map((s) => s.getAttribute('label'))).toEqual([
        'East Conference',
        'Other Teams',
      ]);
      expect(ids(section('Other Teams')).sort()).toEqual([4, 5, 6, 7]);
    });

    it('names fbsim-core’s default conference', async () => {
      await create((t) => {
        t.grouping = 'conference';
        t.conferences = DEFAULT_CONFERENCES;
        t.standings = FLAT;
      });
      expect(sections().map((s) => s.getAttribute('label'))).toEqual(['Default Conference']);
      expect(ids(el.root)).toEqual(FLAT.map(([id]) => id));
    });

    it('keeps every conference before any game, all 0-0-0', async () => {
      await create((t) => {
        t.grouping = 'conference';
        t.columns = 'compact';
        t.standings = WEEK_ONE;
      });
      expect(sections()).toHaveLength(2);
      expect(rows(el.root).map((r) => cells(r)[1])).toEqual(Array(8).fill('0-0-0'));
    });
  });

  describe('limit', () => {
    it('caps the rows in each table', async () => {
      await create((t) => {
        t.grouping = 'conference';
        t.columns = 'compact';
        t.limit = 2;
      });
      expect(el.getAttribute('limit')).toBe('2');
      expect(ids(section('East Conference'))).toEqual(EAST.slice(0, 2).map(([id]) => id));
      expect(rows(section('West Conference'))).toHaveLength(2);
    });

    it('ignores a value that is not a positive whole number', async () => {
      await create((t) => t.setAttribute('limit', '0'));
      expect(el.limit).toBeNull();
      expect(rows(el.root)).toHaveLength(8);
      el.setAttribute('limit', 'two');
      expect(rows(el.root)).toHaveLength(8);
      el.limit = null;
      expect(el.hasAttribute('limit')).toBe(false);
    });
  });

  describe('rows', () => {
    it('are interactive and fire team-open with the team id', async () => {
      await create(() => {});
      const row = rows(el.root)[2];
      expect(row.hasAttribute('interactive')).toBe(true);
      const events: StandingsTeamOpenDetail[] = [];
      el.addEventListener('team-open', (e) => {
        const event = e as CustomEvent<StandingsTeamOpenDetail>;
        expect(event.bubbles).toBe(true);
        expect(event.composed).toBe(false);
        events.push(event.detail);
      });
      row.dispatchEvent(new CustomEvent('row-activate', { bubbles: true, cancelable: true }));
      expect(events).toEqual([{ id: STANDINGS[2][0] }]);
    });

    it('shows "Team N" for a team missing from teams', async () => {
      await create((t) => (t.teams = new Map()));
      expect(cells(rows(el.root)[0])[1]).toBe(`Team ${STANDINGS[0][0]}`);
    });

    it("keeps focus on the same team's row when the standings change", async () => {
      await create(() => {});
      const [first, second] = STANDINGS;
      const row = rows(el.root)[1];
      row.focus();
      expect(el.root.activeElement).toBe(row);
      // A week later the two teams have swapped places.
      el.standings = [second, first, ...STANDINGS.slice(2)];
      const focused = el.root.activeElement as HTMLElement;
      expect(focused).not.toBe(row);
      expect(Number(focused.dataset.teamId)).toBe(second[0]);
      expect(rows(el.root).indexOf(focused)).toBe(0);
    });

    it('moves focus to the first row when the focused team is gone', async () => {
      await create(() => {});
      rows(el.root)[1].focus();
      el.standings = STANDINGS.filter((_, index) => index !== 1);
      expect(el.root.activeElement).toBe(rows(el.root)[0]);
    });
  });

  describe('marks', () => {
    const markOf = (id: number): HTMLElement =>
      el.root.querySelector(`[data-team-id="${id}"] wact-td.team .mark`) as HTMLElement;

    it('draws no marks without them', async () => {
      await create(() => {});
      expect(el.root.querySelector('.mark')).toBeNull();
    });

    it("draws each team's mark with wact-team-mark, after the rank and before the name", async () => {
      await create((t) => {
        t.columns = 'compact';
        t.marks = new Map([
          [0, { logo: '/bears.svg', color: '#1f4e79' }],
          [1, { color: 'rgb(46, 107, 48)' }],
        ]);
      });
      expect(markOf(0).localName).toBe('wact-team-mark');
      expect(markOf(0).getAttribute('logo')).toBe('/bears.svg');
      expect(markOf(1).getAttribute('color')).toBe('rgb(46, 107, 48)');
      // A team the map leaves out gets the empty ring.
      expect(markOf(2).hasAttribute('logo') || markOf(2).hasAttribute('color')).toBe(false);
      const index = STANDINGS.findIndex(([id]) => id === 0);
      expect(cells(rows(el.root)[index])[0]).toBe(`${index + 1}. Bears`);
    });
  });

  describe('properties', () => {
    it('takes fbsim-core team objects as well as team data', async () => {
      const bears = FootballTeam.fromOveralls('Bears', 'CHI', 70, 60);
      await create((t) => (t.teams = new Map([[0, bears]])));
      bears.free();
      const index = STANDINGS.findIndex(([id]) => id === 0);
      expect(cells(rows(el.root)[index])[1]).toBe('Bears');
      expect(el.teams.get(0)?.name).toBe('Bears');
    });

    it('copies what it is given', async () => {
      const standings = structuredClone(STANDINGS);
      await create((t) => (t.standings = standings));
      standings[0][1].wins = 99;
      expect(el.standings[0][1].wins).toBe(STANDINGS[0][1].wins);
      el.standings[0][1].wins = 99;
      expect(el.standings[0][1].wins).toBe(STANDINGS[0][1].wins);
    });

    it('reflects grouping and columns, and re-renders on change', async () => {
      await create(() => {});
      el.grouping = 'conference';
      expect(el.getAttribute('grouping')).toBe('conference');
      expect(sections()).toHaveLength(2);
      el.setAttribute('grouping', 'galaxy');
      expect(el.grouping).toBe('league');
      expect(sections()).toHaveLength(0);
    });
  });

  describe('labels', () => {
    it('adds Conference or Division unless the name has it', () => {
      expect(conferenceLabel('East')).toBe('East Conference');
      expect(conferenceLabel('Eastern Conference')).toBe('Eastern Conference');
      expect(divisionLabel(' North ')).toBe('North Division');
      expect(divisionLabel('North division')).toBe('North division');
    });
  });
});

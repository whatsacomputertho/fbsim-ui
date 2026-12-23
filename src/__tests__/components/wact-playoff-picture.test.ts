import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import {
  FootballTeam,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
  Rng,
} from '@whatsacomputertho/fbsim-core/web';
import type {
  LeagueSeasonPlayoffs,
  PlayoffPicture,
  PlayoffPictureEntry,
} from '@whatsacomputertho/fbsim-core/web';
import {
  WACTPlayoffPicture,
  type PlayoffPictureTeamOpenDetail,
} from '../../components/wact-playoff-picture.js';
import { WACTSection } from '../../components/wact-section.js';
import { WACTTable } from '../../components/wact-table.js';
import { WACTThead } from '../../components/wact-thead.js';
import { WACTTbody } from '../../components/wact-tbody.js';
import { WACTTr } from '../../components/wact-tr.js';
import { WACTTh } from '../../components/wact-th.js';
import { WACTTd } from '../../components/wact-td.js';
import { WACTIcon } from '../../components/wact-icon.js';

// Seasons scheduled and played by fbsim-core: eight teams, with or without two conferences of
// four. The pictures, playoffs and conference lists are what the component takes.
const NAMES = ['Bears', 'Lions', 'Packers', 'Vikings', 'Rams', 'Saints', 'Falcons', 'Seahawks'];
const SCHEDULE = {
  weeks: 7,
  shift: undefined,
  permute: undefined,
  division_games: undefined,
  conference_games: undefined,
  cross_conference_games: undefined,
};

type Conferences = WACTPlayoffPicture['conferences'];

function newSeason(withConferences: boolean, rng: Rng): LeagueSeason {
  const season = new LeagueSeason();
  NAMES.forEach((name, id) =>
    season.addTeam(id, FootballTeam.fromOveralls(name, name.slice(0, 3), 50 + id * 5, 60)),
  );
  if (withConferences) {
    ['East', 'West'].forEach((name, index) => {
      const conference = LeagueConference.withName(name);
      const division = LeagueDivision.withName(name);
      for (let id = index * 4; id < index * 4 + 4; id++) division.addTeam(id);
      conference.addDivision(division);
      season.addConference(conference);
    });
  }
  season.generateSchedule(SCHEDULE, rng);
  return season;
}

const rng = Rng.fromSeed(21n);

// No conferences, four weeks played: a race with teams in every section.
const flat = newSeason(false, rng);
for (let week = 0; week < 4; week++) flat.simWeek(week, rng);
const RACE = flat.playoffPicture(4) as PlayoffPicture;
flat.free();

// Two conferences, three weeks played: fbsim-core builds the picture by conference.
const split = newSeason(true, rng);
for (let week = 0; week < 3; week++) split.simWeek(week, rng);
const SPLIT_RACE = split.playoffPicture(2) as PlayoffPicture;
const CONFERENCES = split.conferences as Conferences;
split.free();

// A complete season without conferences, then a four-team playoff with its semifinals played.
const done = newSeason(false, rng);
done.simRegularSeason(rng);
const FINAL = done.playoffPicture(4) as PlayoffPicture;
done.generatePlayoffs(
  {
    num_playoff_teams: 4,
    use_conference_brackets: false,
    playoff_teams_per_conference: 2,
    division_winners_guaranteed: false,
  },
  rng,
);
const SEEDED = done.playoffs as LeagueSeasonPlayoffs;
done.simPlayoffRound(0, rng);
const SEMIS_PLAYED = done.playoffs as LeagueSeasonPlayoffs;
done.generateNextPlayoffRound(rng);
done.simPlayoffRound(1, rng);
const CHAMPIONSHIP_PLAYED = done.playoffs as LeagueSeasonPlayoffs;
done.free();

// A complete two-conference season with conference brackets, two teams in each.
const confDone = newSeason(true, rng);
confDone.simRegularSeason(rng);
const CONF_FINAL = confDone.playoffPicture(2) as PlayoffPicture;
confDone.generatePlayoffs(
  {
    num_playoff_teams: 4,
    use_conference_brackets: true,
    playoff_teams_per_conference: 2,
    division_winners_guaranteed: false,
  },
  rng,
);
const CONF_PLAYOFFS = confDone.playoffs as LeagueSeasonPlayoffs;
confDone.free();
rng.free();

const seedOf = (entry: PlayoffPictureEntry): number | null => {
  const { status } = entry;
  if (status === 'ClinchedTopSeed') return 1;
  if (typeof status === 'object' && 'ClinchedPlayoffs' in status) {
    return status.ClinchedPlayoffs.current_seed;
  }
  if (typeof status === 'object' && 'InPlayoffPosition' in status) {
    return status.InPlayoffPosition.current_seed;
  }
  return null;
};
const recordOf = (entry: PlayoffPictureEntry): string =>
  `${entry.current_record.wins}-${entry.current_record.losses}-${entry.current_record.ties}`;

describe('WACTPlayoffPicture', () => {
  let el: WACTPlayoffPicture;

  beforeAll(() => {
    for (const ctor of [
      WACTPlayoffPicture,
      WACTSection,
      WACTTable,
      WACTThead,
      WACTTbody,
      WACTTr,
      WACTTh,
      WACTTd,
      WACTIcon,
    ]) {
      if (!customElements.get(ctor.tagName)) customElements.define(ctor.tagName, ctor);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  const create = async (
    setup: (picture: WACTPlayoffPicture) => void,
  ): Promise<WACTPlayoffPicture> => {
    el = document.createElement('wact-playoff-picture') as WACTPlayoffPicture;
    setup(el);
    document.body.appendChild(el);
    await el.whenReady();
    return el;
  };

  const sections = (): WACTSection[] => [...el.root.querySelectorAll<WACTSection>('wact-section')];
  const labels = (): (string | null)[] => sections().map((s) => s.getAttribute('label'));
  const section = (label: string, index = 0): WACTSection =>
    sections().filter((s) => s.getAttribute('label') === label)[index];
  const headers = (s: WACTSection): string[] =>
    [...s.querySelectorAll('wact-th')].map((th) => th.textContent ?? '');
  const rows = (s: WACTSection): HTMLElement[] => [
    ...s.querySelectorAll<HTMLElement>('wact-tbody wact-tr'),
  ];
  const cells = (row: HTMLElement): string[] =>
    [...row.querySelectorAll('wact-td')].map((td) => td.textContent ?? '');
  /** What the team cell shows, without the text only screen readers get. */
  const shownTeam = (row: HTMLElement): string => {
    const td = row.querySelector('wact-td.team') as HTMLElement;
    return [...td.childNodes]
      .filter(
        (node) => !(node instanceof HTMLElement && node.classList.contains('visually-hidden')),
      )
      .map((node) => node.textContent)
      .join('');
  };
  const legend = (): HTMLElement => el.root.getElementById('legend') as HTMLElement;

  it('should have the correct tag name', () => {
    expect(WACTPlayoffPicture.tagName).toBe('wact-playoff-picture');
  });

  it('shows nothing without a picture', async () => {
    await create(() => {});
    expect(sections()).toHaveLength(0);
    expect(legend().hidden).toBe(true);
  });

  describe('columns="race"', () => {
    beforeAll(() => {
      // The race needs teams in every section, which four weeks give with this seed.
      expect(RACE.entries.some((e) => seedOf(e) !== null)).toBe(true);
    });

    it('defaults to the race, in three sections', async () => {
      await create((p) => (p.picture = RACE));
      expect(el.columns).toBe('race');
      expect(labels()).toEqual(['In Playoff Position', 'In the Hunt', 'Eliminated']);
    });

    it('lists the teams in position by seed, with record and magic number', async () => {
      await create((p) => (p.picture = RACE));
      const seeded = RACE.entries
        .filter((e) => seedOf(e) !== null)
        .sort((a, b) => (seedOf(a) ?? 0) - (seedOf(b) ?? 0));
      const position = section('In Playoff Position');
      expect(headers(position)).toEqual([
        'Seed',
        'Team',
        'Record',
        'Magic #Magic number',
        'Status',
      ]);
      expect(rows(position)).toHaveLength(seeded.length);
      rows(position).forEach((row, i) => {
        const entry = seeded[i];
        const [seed, , record, magic, status] = cells(row);
        expect(seed).toBe(String(seedOf(entry)));
        expect(shownTeam(row)).toContain(entry.team_name);
        expect(record).toBe(recordOf(entry));
        expect(magic).toBe(entry.magic_number === undefined ? '—' : String(entry.magic_number));
        expect(status).not.toBe('');
      });
    });

    it('lists the rest with games behind, muting eliminated teams', async () => {
      await create((p) => (p.picture = RACE));
      const hunt = RACE.entries.filter((e) => e.status === 'InTheHunt');
      const out = RACE.entries.filter((e) => e.status === 'Eliminated');
      for (const [label, entries, muted] of [
        ['In the Hunt', hunt, false],
        ['Eliminated', out, true],
      ] as const) {
        const s = section(label);
        if (entries.length === 0) {
          expect(s.querySelector('.empty')).not.toBeNull();
          continue;
        }
        expect(headers(s)).toEqual(['Team', 'Record', 'GBGames behind', 'Status']);
        rows(s).forEach((row, i) => {
          expect(cells(row)[2]).toBe(entries[i].games_back.toFixed(1));
          expect(row.hasAttribute('muted')).toBe(muted);
        });
      }
    });

    it('lines up the sections without seeds under the Team column', async () => {
      await create((p) => (p.picture = RACE));
      expect(section('In Playoff Position').querySelector('wact-table')?.className).toBe('race');
      expect(section('In the Hunt').querySelector('wact-table')?.className).toBe('race unseeded');
    });

    it('names the race columns for screen readers', async () => {
      await create((p) => (p.picture = RACE));
      const magic = section('In Playoff Position').querySelector('wact-th.magic') as HTMLElement;
      expect(magic.querySelector('[aria-hidden="true"]')?.textContent).toBe('Magic #');
      expect(magic.querySelector('.visually-hidden')?.textContent).toBe('Magic number');
    });

    it('spells out each status', async () => {
      await create((p) => (p.picture = RACE));
      const texts = sections()
        .flatMap((s) => rows(s))
        .map((row) => (row.querySelector('wact-td.status') as HTMLElement).textContent);
      for (const text of texts) {
        expect(text).toMatch(
          /^(Clinched #1 seed|Clinched playoff berth|In position \(seed #\d+\)|In the hunt|Eliminated)$/,
        );
      }
    });

    it('ends with a legend of the letters in use and the race columns', async () => {
      await create((p) => (p.picture = RACE));
      expect(legend().hidden).toBe(false);
      expect(legend().textContent).toContain(
        'GB = Games behind cutoff · Magic # = Wins needed to clinch',
      );
      const letters = new Set(
        sections()
          .flatMap((s) => rows(s))
          .map((row) => row.querySelector('abbr')?.textContent)
          .filter(Boolean),
      );
      for (const [letter, meaning] of [
        ['z', 'Clinched #1 seed'],
        ['x', 'Clinched playoff berth'],
        ['e', 'Eliminated'],
      ]) {
        expect(legend().textContent?.includes(`${letter}- ${meaning}`)).toBe(letters.has(letter));
      }
      expect(legend().textContent).not.toContain('y-');
    });
  });

  describe('clinch letters', () => {
    // A finished season: every team has clinched or is out.
    it('puts the letter before the name as an abbr, read out after the name', async () => {
      await create((p) => (p.picture = FINAL));
      const row = rows(section('In Playoff Position'))[0];
      const abbr = row.querySelector('abbr') as HTMLElement;
      expect(abbr.textContent).toBe('z');
      expect(abbr.title).toBe('Clinched #1 seed');
      expect(abbr.getAttribute('aria-hidden')).toBe('true');
      const top = FINAL.entries.find((e) => e.status === 'ClinchedTopSeed') as PlayoffPictureEntry;
      expect(shownTeam(row)).toBe(`z-${top.team_name}`);
      expect(row.querySelector('wact-td.team .visually-hidden')?.textContent).toBe(
        ', clinched #1 seed',
      );
    });

    it('marks eliminated teams e-', async () => {
      await create((p) => (p.picture = FINAL));
      for (const row of rows(section('Eliminated'))) {
        expect(row.querySelector('abbr')?.textContent).toBe('e');
      }
    });
  });

  describe('by conference', () => {
    it('splits a picture of a season with conferences into blocks named for them', async () => {
      await create((p) => {
        p.picture = SPLIT_RACE;
        p.conferences = CONFERENCES;
      });
      const headings = [...el.root.querySelectorAll('.block-heading')];
      expect(headings.map((h) => h.textContent)).toEqual(['East', 'West']);
      expect(headings[0].localName).toBe('h2');
      expect(section('In Playoff Position', 0).getAttribute('heading-level')).toBe('3');
      expect(labels()).toHaveLength(6);
    });

    it('counts seeds from 1 in each conference and keeps each team in its own', async () => {
      await create((p) => {
        p.picture = SPLIT_RACE;
        p.conferences = CONFERENCES;
      });
      [0, 1].forEach((block) => {
        const position = rows(section('In Playoff Position', block));
        expect(cells(position[0])[0]).toBe('1');
        const ids = sections()
          .slice(block * 3, block * 3 + 3)
          .flatMap((s) => rows(s))
          .map((row) => Number(row.dataset.teamId));
        expect(ids.sort()).toEqual(CONFERENCES[block].divisions[0].teams.slice().sort());
      });
    });

    it('names each table for its conference and section', async () => {
      await create((p) => {
        p.picture = SPLIT_RACE;
        p.conferences = CONFERENCES;
      });
      expect(
        section('In Playoff Position', 1).querySelector('wact-table')?.getAttribute('caption'),
      ).toBe('West, In Playoff Position');
    });

    it('shows one conference without blocks or tags', async () => {
      await create((p) => {
        p.picture = SPLIT_RACE;
        p.conferences = CONFERENCES;
        p.conference = 'West';
      });
      expect(el.root.querySelectorAll('.block-heading')).toHaveLength(0);
      expect(labels()).toEqual(['In Playoff Position', 'In the Hunt', 'Eliminated']);
      const ids = sections()
        .flatMap((s) => rows(s))
        .map((row) => Number(row.dataset.teamId));
      expect(ids.every((id) => CONFERENCES[1].divisions[0].teams.includes(id))).toBe(true);
      expect(el.root.querySelector('.tag')).toBeNull();
    });

    it('keeps an empty section with a short line', async () => {
      await create((p) => {
        p.picture = SPLIT_RACE;
        p.conferences = CONFERENCES;
        p.conference = 'East';
      });
      for (const s of sections()) {
        if (rows(s).length === 0) {
          expect(s.querySelector('.empty')?.textContent).toMatch(/^No teams /);
          expect(s.querySelector('wact-table')).toBeNull();
        }
      }
    });

    it('tags each team with its conference in a picture that is not split', async () => {
      await create((p) => {
        p.columns = 'playoffs';
        p.picture = FINAL;
        p.playoffs = SEEDED;
        p.conferences = [
          { name: 'East', divisions: [{ teams: [0, 1, 2, 3] }] },
          { name: 'West', divisions: [{ teams: [4, 5, 6, 7] }] },
        ];
      });
      for (const row of rows(section('Playoff Seeding'))) {
        const id = Number(row.dataset.teamId);
        expect(row.querySelector('.tag')?.textContent).toBe(id < 4 ? ' (East)' : ' (West)');
      }
    });

    it('splits a combined picture by conference when asked', async () => {
      await create((p) => {
        p.columns = 'playoffs';
        p.picture = FINAL;
        p.playoffs = SEEDED;
        p.split = true;
        p.conferences = [
          { name: 'East', divisions: [{ teams: [0, 1, 2, 3] }] },
          { name: 'West', divisions: [{ teams: [4, 5, 6, 7] }] },
        ];
      });
      expect([...el.root.querySelectorAll('.block-heading')].map((h) => h.textContent)).toEqual([
        'East',
        'West',
      ]);
      expect(el.root.querySelector('.tag')).toBeNull();
    });
  });

  describe('columns="seeding"', () => {
    it('lists the playoff seeds, then the teams that missed', async () => {
      await create((p) => {
        p.columns = 'seeding';
        p.picture = FINAL;
      });
      expect(labels()).toEqual(['Playoff Seeds', 'Missed the Playoffs']);
      const seeds = section('Playoff Seeds');
      expect(seeds.querySelector('[slot="meta"]')?.textContent).toBe('4 of 8 teams qualify');
      expect(headers(seeds)).toEqual(['Seed', 'Team', 'Record']);
      expect(rows(seeds).map((row) => cells(row)[0])).toEqual(['1', '2', '3', '4']);
      const missed = section('Missed the Playoffs');
      expect(headers(missed)).toEqual(['Team', 'Record']);
      expect(rows(missed)).toHaveLength(4);
      expect(rows(missed).every((row) => row.hasAttribute('muted'))).toBe(true);
    });

    it('says when every team qualified', async () => {
      const everyone: PlayoffPicture = {
        ...FINAL,
        entries: FINAL.entries.slice(0, 4).map((entry, i) => ({
          ...entry,
          status: i === 0 ? 'ClinchedTopSeed' : { ClinchedPlayoffs: { current_seed: i + 1 } },
        })),
      };
      await create((p) => {
        p.columns = 'seeding';
        p.picture = everyone;
      });
      expect(section('Playoff Seeds').querySelector('[slot="meta"]')?.textContent).toBe(
        '4 of 4 teams qualify',
      );
      expect(section('Missed the Playoffs').querySelector('.empty')?.textContent).toBe(
        'Every team qualified',
      );
    });

    it('lists only the letters in its legend, without the race columns', async () => {
      await create((p) => {
        p.columns = 'seeding';
        p.picture = FINAL;
      });
      expect(legend().textContent).not.toContain('GB');
      expect(legend().textContent).toContain('z- Clinched #1 seed');
    });

    it('splits seeds by conference, counted from 1 in each', async () => {
      await create((p) => {
        p.columns = 'seeding';
        p.picture = CONF_FINAL;
        p.conferences = CONFERENCES;
      });
      expect(labels()).toEqual([
        'Playoff Seeds',
        'Missed the Playoffs',
        'Playoff Seeds',
        'Missed the Playoffs',
      ]);
      for (const block of [0, 1]) {
        expect(rows(section('Playoff Seeds', block)).map((row) => cells(row)[0])).toEqual([
          '1',
          '2',
        ]);
      }
    });
  });

  describe('columns="playoffs"', () => {
    it('lists the playoff teams by seed with their round and record', async () => {
      await create((p) => {
        p.columns = 'playoffs';
        p.picture = FINAL;
        p.playoffs = SEEDED;
      });
      expect(labels()).toEqual(['Playoff Seeding']);
      const s = section('Playoff Seeding');
      expect(headers(s)).toEqual(['Seed', 'Team', 'Status', 'Record']);
      const seeds = SEEDED.teams.teams.get(0) as Map<number, { seed: number }>;
      rows(s).forEach((row, i) => {
        const id = Number(row.dataset.teamId);
        expect(seeds.get(id)?.seed).toBe(i + 1);
        const entry = FINAL.entries.find((e) => e.team_id === id) as PlayoffPictureEntry;
        expect(cells(row)[2]).toBe('Semifinals');
        expect(cells(row)[3]).toBe(recordOf(entry));
        expect(row.hasAttribute('muted')).toBe(false);
      });
    });

    it('moves winners on and mutes the teams that lost', async () => {
      await create((p) => {
        p.columns = 'playoffs';
        p.picture = FINAL;
        p.playoffs = SEMIS_PLAYED;
      });
      const statuses = rows(section('Playoff Seeding')).map((row) => [
        cells(row)[2],
        row.hasAttribute('muted'),
      ]);
      expect(statuses.filter(([s]) => s === 'Championship')).toHaveLength(2);
      expect(statuses.filter(([s, muted]) => s === 'Lost in Semifinals' && muted)).toHaveLength(2);
    });

    it('names the champion and the runner-up', async () => {
      await create((p) => {
        p.columns = 'playoffs';
        p.picture = FINAL;
        p.playoffs = CHAMPIONSHIP_PLAYED;
      });
      const statuses = rows(section('Playoff Seeding')).map((row) => cells(row)[2]);
      expect(statuses.filter((s) => s === 'Champion')).toHaveLength(1);
      expect(statuses.filter((s) => s === 'Lost in Championship')).toHaveLength(1);
    });

    it('gives conference brackets one block each, with the winners bracket still to come', async () => {
      await create((p) => {
        p.columns = 'playoffs';
        p.picture = CONF_FINAL;
        p.playoffs = CONF_PLAYOFFS;
        p.conferences = CONFERENCES;
      });
      expect([...el.root.querySelectorAll('.block-heading')].map((h) => h.textContent)).toEqual([
        'East',
        'West',
      ]);
      for (const block of [0, 1]) {
        const s = section('Playoff Seeding', block);
        expect(rows(s).map((row) => cells(row)[0])).toEqual(['1', '2']);
        // Two rounds in all: the conference finals, then the championship.
        expect(rows(s).every((row) => cells(row)[2] === 'Semifinals')).toBe(true);
      }
    });

    it('shows nothing without the playoffs', async () => {
      await create((p) => {
        p.columns = 'playoffs';
        p.picture = FINAL;
      });
      expect(sections()).toHaveLength(0);
    });
  });

  describe('rows', () => {
    it('are interactive and fire team-open with the team', async () => {
      await create((p) => (p.picture = RACE));
      const row = rows(section('In Playoff Position'))[0];
      expect(row.hasAttribute('interactive')).toBe(true);
      const opened: PlayoffPictureTeamOpenDetail[] = [];
      el.addEventListener('team-open', (e) =>
        opened.push((e as CustomEvent<PlayoffPictureTeamOpenDetail>).detail),
      );
      row.click();
      expect(opened).toEqual([{ id: Number(row.dataset.teamId) }]);
    });

    it('open on Enter', async () => {
      await create((p) => (p.picture = RACE));
      const row = rows(section('In Playoff Position'))[0];
      let opened = 0;
      el.addEventListener('team-open', () => opened++);
      row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      expect(opened).toBe(1);
    });
  });

  describe('marks', () => {
    const SHIELD = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg"/%3E';
    const markOf = (id: number): HTMLElement =>
      el.root.querySelector(`[data-team-id="${id}"] wact-td.team .mark`) as HTMLElement;

    it('draws no marks without them', async () => {
      await create((p) => (p.picture = RACE));
      expect(el.root.querySelector('.mark')).toBeNull();
    });

    it('draws a logo, a color circle or an empty ring before each name', async () => {
      const [a, b, c] = RACE.entries.map((e) => e.team_id);
      await create((p) => {
        p.picture = RACE;
        p.marks = new Map([
          [a, { logo: SHIELD, color: '#1f4e79' }],
          [b, { color: 'rgb(46, 107, 48)' }],
        ]);
      });
      const logo = markOf(a).querySelector('img') as HTMLImageElement;
      expect(logo.getAttribute('src')).toBe(SHIELD);
      expect(logo.alt).toBe('');
      expect(markOf(a).querySelector('.swatch')).toBeNull();
      expect((markOf(b).querySelector('.swatch') as HTMLElement).style.backgroundColor).toBe(
        'rgb(46, 107, 48)',
      );
      expect(markOf(b).querySelector('img')).toBeNull();
      expect((markOf(c).querySelector('.swatch') as HTMLElement).style.backgroundColor).toBe('');
    });

    it('hides the mark from screen readers and puts it first in the cell', async () => {
      const id = RACE.entries[0].team_id;
      await create((p) => {
        p.picture = RACE;
        p.marks = new Map([[id, { color: 'red' }]]);
      });
      const mark = markOf(id);
      expect(mark.getAttribute('aria-hidden')).toBe('true');
      expect(mark.parentElement?.firstElementChild).toBe(mark);
    });

    it('falls back to the color when the logo fails, and remembers it', async () => {
      const id = RACE.entries[0].team_id;
      await create((p) => {
        p.picture = RACE;
        p.marks = new Map([[id, { logo: '/missing.png', color: 'rgb(180, 83, 9)' }]]);
      });
      markOf(id).querySelector('img')?.dispatchEvent(new Event('error'));
      expect(markOf(id).querySelector('img')).toBeNull();
      expect((markOf(id).querySelector('.swatch') as HTMLElement).style.backgroundColor).toBe(
        'rgb(180, 83, 9)',
      );
      el.columns = 'seeding';
      expect(markOf(id).querySelector('img')).toBeNull();
    });

    it('ignores a value that is not a color', async () => {
      const id = RACE.entries[0].team_id;
      await create((p) => {
        p.picture = RACE;
        p.marks = new Map([[id, { color: 'not-a-color' }]]);
      });
      expect((markOf(id).querySelector('.swatch') as HTMLElement).style.backgroundColor).toBe('');
    });

    it('copies the marks', async () => {
      const id = RACE.entries[0].team_id;
      const marks = new Map([[id, { color: 'red' }]]);
      await create((p) => {
        p.picture = RACE;
        p.marks = marks;
      });
      marks.set(id, { color: 'blue' });
      expect(el.marks?.get(id)).toEqual({ color: 'red' });
    });
  });

  describe('attributes and properties', () => {
    it('clamps the heading level to 2–6', async () => {
      await create((p) => {
        p.picture = RACE;
        p.setAttribute('heading-level', '9');
      });
      expect(section('In Playoff Position').getAttribute('heading-level')).toBe('6');
      el.setAttribute('heading-level', '3');
      expect(section('In Playoff Position').getAttribute('heading-level')).toBe('3');
    });

    it('falls back to the race for an unknown phase', async () => {
      await create((p) => {
        p.picture = RACE;
        p.setAttribute('columns', 'later');
      });
      expect(el.columns).toBe('race');
    });

    it('copies the picture in and out', async () => {
      const picture = structuredClone(RACE);
      await create((p) => (p.picture = picture));
      picture.entries.length = 0;
      expect(el.picture?.entries).toHaveLength(RACE.entries.length);
    });
  });
});

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type { WACTSeasonTeamView } from '../../views/wact-season-team-view.js';
import type { WACTSelect } from '../../components/wact-select.js';
import type { WACTTeamSkills } from '../../components/wact-team-skills.js';
import type { SeasonTeamIntent } from '../../views/season-teams.js';
import { teamsFixture } from '../fixtures/league.js';

// One season team as the page drives it, on a season of two conferences made by fbsim-core.
const fixture = teamsFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTSeasonTeamView', () => {
  let el: WACTSeasonTeamView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`season-team-view__${id}`) as unknown as T;
  const routes: string[] = [];
  const intents: SeasonTeamIntent[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };
  const onIntent = (e: Event): void => {
    intents.push((e as CustomEvent<SeasonTeamIntent>).detail);
  };

  const show = async (team: number, season: 'pre' | 'regular'): Promise<void> => {
    const data = season === 'pre' ? fixture.preSeason : fixture.regularSeason;
    el.setAttribute('team', String(team));
    el.weeks = data.weeks;
    el.teams = fixture.teams;
    el.conferences = fixture.conferences;
    el.standings = data.standings;
    el.picture =
      season === 'pre'
        ? null
        : (fixture.regularSeason.picture.entries.find((e) => e.team_id === team) ?? null);
    await flush();
  };

  const cells = (row: Element): string[] =>
    [...row.querySelectorAll('wact-td, wact-th')].map((c) => c.textContent ?? '');
  const scheduleRows = (): Element[] => [...part('schedule-rows').querySelectorAll('wact-tr')];

  beforeEach(async () => {
    routes.length = 0;
    intents.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    document.addEventListener('wact-league-intent', onIntent);
    el = document.createElement('wact-season-team-view') as WACTSeasonTeamView;
    el.setAttribute('year', String(fixture.year));
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    document.removeEventListener('wact-league-intent', onIntent);
    el.remove();
  });

  it('shows placeholders, busy, until the conferences and standings are set too', async () => {
    el.setAttribute('team', '0');
    el.weeks = fixture.regularSeason.weeks;
    el.teams = fixture.teams;
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('skeleton').hidden).toBe(false);
    expect(part('columns').hidden).toBe(true);
  });

  it('heads the team with its abbreviation, record and place in its division', async () => {
    await show(0, 'regular');
    const header = part('header');
    expect(header.getAttribute('heading')).toBe('Packers');
    expect(header.getAttribute('subheading')).toBe('GB · 3-1-0 · 1st in North Division');
    expect(part('crumb-teams').getAttribute('href')).toBe('/league/seasons/2025/teams');
    expect(part('crumb-team').textContent).toBe('Packers');
    await show(3, 'regular');
    expect(part('header').getAttribute('subheading')).toBe('CHI · 1-3-0 · 2nd in North Division');
  });

  it("shows the team's skills with their letter grades once the season is under way", async () => {
    await show(0, 'regular');
    const skills = part<WACTTeamSkills>('skills-value');
    expect(part('skills').hidden).toBe(false);
    expect(skills.hasAttribute('readonly')).toBe(true);
    expect(skills.indicator).toBe('both');
    expect(skills.getAttribute('open')).toBe('offense defense coach');
    expect(skills.value).not.toBeNull();
  });

  it('shows the record and the playoff picture entry on four cards', async () => {
    await show(0, 'regular');
    const heading = (name: string): string | null => part(name).getAttribute('heading');
    expect(part('cards').hidden).toBe(false);
    expect(heading('record')).toBe('3-1-0');
    expect(heading('status')).toBe('Seed #1');
    expect(heading('magic')).toBe('0');
    expect(heading('left')).toBe('1');
    el.picture = null;
    await flush();
    expect(heading('status')).toBe('—');
    expect(heading('left')).toBe('—');
  });

  it("lists the team's games with results, and opens a game's matchup", async () => {
    await show(0, 'regular');
    const rows = scheduleRows();
    expect(rows.map(cells)).toEqual([
      ['1', 'vs Bears', 'W 51-7'],
      ['2', 'vs Vikings', 'W 45-17'],
      ['3', 'vs Bears', 'W 34-28'],
      ['4', '@ Bears', 'L 9-27'],
      ['5', 'vs Lions', 'Pending'],
    ]);
    expect(rows[4].hasAttribute('muted')).toBe(true);
    expect(rows[0].hasAttribute('muted')).toBe(false);
    rows[4].dispatchEvent(
      new CustomEvent('row-activate', { bubbles: true, detail: { href: null } }),
    );
    expect(routes).toEqual(['/league/seasons/2025/weeks/5/matchups/0']);
  });

  it('totals the season stats from the finished games, a table per category', async () => {
    await show(0, 'regular');
    expect(part('stats').hidden).toBe(false);
    expect(part('columns').classList.contains('split')).toBe(true);
    const sections = [...part('stats-body').querySelectorAll('wact-section')];
    expect(sections.map((s) => s.getAttribute('label'))).toEqual(['Passing', 'Rushing']);
    expect(sections.every((s) => s.getAttribute('heading-level') === '3')).toBe(true);
    const rows = (section: Element): string[][] =>
      [...section.querySelectorAll('wact-tbody wact-tr')].map(cells);
    expect(rows(sections[0])).toEqual([
      ['Comp / Att', '89/146'],
      ['Yards', '1,121'],
      ['TD / INT', '12 / 1'],
    ]);
    expect(rows(sections[1])).toEqual([
      ['Rushes', '95'],
      ['Yards', '426'],
      ['TD / Fumbles', '4 / 0'],
    ]);
  });

  it('shows placement, the empty schedule and the skills in the pre-season', async () => {
    await show(0, 'pre');
    expect(part('header').getAttribute('subheading')).toBe(
      'GB · 0-0-0 · East Conference · North Division',
    );
    expect(part('cards').hidden).toBe(true);
    expect(part('placement').hidden).toBe(false);
    expect(part('stats').hidden).toBe(true);
    expect(part('no-schedule').hidden).toBe(false);
    expect(part('schedule-table').hidden).toBe(true);
    expect(part('skills').hidden).toBe(false);
    expect(part<WACTTeamSkills>('skills-value').hasAttribute('readonly')).toBe(true);
    const conference = part<WACTSelect>('conference');
    const options = [...conference.querySelectorAll('wact-option')];
    expect(options.map((o) => o.textContent)).toEqual([
      'East Conference',
      'West Conference',
      '+ Add Conference',
    ]);
    expect(options[2].hasAttribute('action')).toBe(true);
    expect(conference.value).toBe('0');
    // One division in the conference: no Division select.
    expect(part('division').hidden).toBe(true);
  });

  it('saves a new conference as soon as it is chosen, locked until settled', async () => {
    await show(0, 'pre');
    const conference = part<WACTSelect>('conference');
    conference.value = '1';
    conference.dispatchEvent(new Event('change', { bubbles: true }));
    expect(intents).toEqual([
      { type: 'season-team-assign', year: 2025, teamId: 0, conference: 1, division: 0 },
    ]);
    expect(conference.hasAttribute('disabled')).toBe(true);
    el.settleAction('Could not save');
    expect(conference.hasAttribute('disabled')).toBe(false);
    expect(part('error').hidden).toBe(false);
    expect(part('error').textContent).toBe('Could not save');
    el.settleAction();
    expect(part('error').hidden).toBe(true);
  });

  it('opens the conference form from "+ Add Conference"', async () => {
    await show(0, 'pre');
    part('conference').dispatchEvent(
      new CustomEvent('select-action', { bubbles: true, detail: { value: 'add-conference' } }),
    );
    expect(routes).toEqual(['/league/seasons/2025/conferences/new']);
  });

  it('says so when the team is not in the season', async () => {
    await show(9, 'regular');
    expect(part('missing').hidden).toBe(false);
    expect(part('missing').getAttribute('message')).toBe('This team is not in the 2025 season');
    expect(part('columns').hidden).toBe(true);
    expect(part('header').getAttribute('heading')).toBe('Team 9');
  });
});

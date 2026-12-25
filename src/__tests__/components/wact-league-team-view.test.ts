import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type { WACTLeagueTeamView } from '../../views/wact-league-team-view.js';
import type { WACTTeamSkills } from '../../components/wact-team-skills.js';
import type { SeasonTeam } from '../../views/season-view.js';
import { leagueFixture } from '../fixtures/league.js';

// A league team across the seasons fbsim-core played, as the page drives the view.
const league = leagueFixture();
const seasons = [...league.seasons, league.current];
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTLeagueTeamView', () => {
  let el: WACTLeagueTeamView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`league-team-view__${id}`) as unknown as T;
  const rows = (): string[][] =>
    Array.from(part('seasons').querySelectorAll('wact-tr')).map((row) =>
      Array.from(row.querySelectorAll('wact-td')).map((cell) => cell.textContent ?? ''),
    );
  const routes: string[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };
  const fill = async (id: number): Promise<void> => {
    const history = league.history.get(id)!;
    el.team = id;
    el.latest = league.current.teams.get(id) as SeasonTeam;
    el.seasons = seasons;
    el.playoffRecord = history.playoffRecord;
    el.championshipWins = history.championshipWins;
    el.championshipAppearances = history.championshipAppearances;
    await flush();
  };
  // A team that won a championship, so every card has something in it.
  const champion = [...league.history].find(([, h]) => h.championshipWins > 0)![0];

  beforeEach(async () => {
    routes.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    el = document.createElement('wact-league-team-view') as WACTLeagueTeamView;
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    el.remove();
  });

  it('shows placeholders, busy, until the seasons and playoff record are set', async () => {
    el.team = 0;
    el.seasons = seasons;
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('skeleton').hidden).toBe(false);
    expect(part('content').hidden).toBe(true);
  });

  it('heads the page with the latest name, the all-time record and championships', async () => {
    await fill(champion);
    const name = league.current.teams.get(champion)!.name;
    const header = part('header');
    expect(header.getAttribute('heading')).toBe(name);
    expect(part('crumb-team').textContent).toBe(name);
    const wins = league.history.get(champion)!.championshipWins;
    expect(header.getAttribute('subheading')).toMatch(
      new RegExp(`^\\d+-\\d+-\\d+ · ${wins} Championships?$`),
    );
  });

  it("shows fbsim-core's championship and playoff records in the history cards", async () => {
    await fill(champion);
    const history = league.history.get(champion)!;
    const { wins, losses } = history.playoffRecord;
    expect(part('championships').getAttribute('heading')).toBe(
      `${history.championshipWins}-${history.championshipAppearances - history.championshipWins}`,
    );
    expect(part('playoff-record').getAttribute('heading')).toBe(`${wins}-${losses}`);
    const appearances = league.seasons.filter((s) =>
      league.core.get(s.year)!.inPlayoffs.includes(champion),
    ).length;
    expect(part('appearances').getAttribute('heading')).toBe(String(appearances));
  });

  it('logs the seasons newest first, each opening that season’s team', async () => {
    await fill(champion);
    const log = rows();
    expect(log.map(([year]) => year)).toEqual(['2025', '2024', '2023']);
    const [current] = log;
    const standing = new Map(league.core.get(2025)!.standings).get(champion)!;
    expect(current).toEqual([
      '2025',
      `${standing.wins}-${standing.losses}-${standing.ties}`,
      'In Progress',
    ]);
    expect(log.some(([, , result]) => result === 'Champion')).toBe(true);
    const muted = Array.from(part('seasons').querySelectorAll('wact-tr')).map((row) =>
      row.hasAttribute('muted'),
    );
    expect(muted).toEqual([false, false, false]);

    part('log').dispatchEvent(
      new CustomEvent('row-activate', {
        detail: { href: '/league/seasons/2024/teams/1' },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    expect(routes).toEqual(['/league/seasons/2024/teams/1']);
    expect(part('seasons').querySelector('wact-tr')!.getAttribute('href')).toBe(
      `/league/seasons/2025/teams/${champion}`,
    );
  });

  it('mutes a season whose playoffs the team missed', async () => {
    const missed = [0, 1, 2, 3].find((id) => !league.core.get(2023)!.inPlayoffs.includes(id))!;
    await fill(missed);
    const row = part('seasons').querySelector('wact-tr:last-child')!;
    expect(row.firstElementChild?.textContent).toBe('2023');
    expect(row.lastElementChild?.textContent).toBe('Missed Playoffs');
    expect(row.hasAttribute('muted')).toBe(true);
  });

  it('shows the latest ratings, read-only', async () => {
    await fill(0);
    const skills = part<WACTTeamSkills>('skills');
    expect(skills.hidden).toBe(false);
    expect(skills.hasAttribute('readonly')).toBe(true);
    // Each skill with its bar and letter grade, every group open, as in wact-team-config.
    expect(skills.indicator).toBe('both');
    expect(skills.getAttribute('open')).toBe('offense defense coach');
    expect(skills.value?.offense.passing).toBe(league.current.teams.get(0)!.offense.passing);
    expect(part('no-skills').hidden).toBe(true);
  });

  it('shows a team that has played no season with a generic name and no ratings', async () => {
    el.team = 7;
    el.latest = null;
    el.seasons = seasons;
    el.playoffRecord = { wins: 0, losses: 0, ties: 0 };
    await flush();
    expect(part('header').getAttribute('heading')).toBe('Team 7');
    expect(part('header').getAttribute('subheading')).toBe('No seasons yet · 0 Championships');
    expect(rows()).toEqual([]);
    expect(part('skills').hidden).toBe(true);
    expect(part('no-skills').hidden).toBe(false);
    expect(part('appearances').getAttribute('heading')).toBe('0');
  });
});

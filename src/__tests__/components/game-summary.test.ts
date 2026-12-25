import { describe, it, expect } from 'vitest';
import type { OffensiveStats } from '@whatsacomputertho/fbsim-core/web';
import { buildGameSummaryRows, fillGameSummaryBody } from '../../components/game-summary.js';
import { seasonFixture } from '../fixtures/league.js';

const fixture = seasonFixture();
const played = fixture.finals[0];
const home = played.home_stats as OffensiveStats;
const away = played.away_stats as OffensiveStats;

describe('buildGameSummaryRows', () => {
  const rows = buildGameSummaryRows(home, away);

  it('gives the wireframe rows in order', () => {
    expect(rows.map((row) => row.label)).toEqual([
      'Comp / Att',
      'Passing Yards',
      'Passing TD',
      'Interceptions',
      'Rushes',
      'Rushing Yards',
      'Rushing TD',
      'Total Yards',
    ]);
  });

  it("shows each team's values from its stats", () => {
    const value = (label: string): { home: string; away: string } => {
      const row = rows.find((r) => r.label === label);
      if (!row) throw new Error(`No row ${label}`);
      return row;
    };
    expect(value('Comp / Att')).toMatchObject({
      home: `${home.passing.completions}/${home.passing.attempts}`,
      away: `${away.passing.completions}/${away.passing.attempts}`,
    });
    expect(value('Passing Yards').home).toBe(String(home.passing.yards));
    expect(value('Interceptions').away).toBe(String(away.passing.interceptions));
    expect(value('Rushes').home).toBe(String(home.rushing.rushes));
    expect(value('Rushing TD').away).toBe(String(away.rushing.touchdowns));
  });

  it('counts total yards as passing plus rushing', () => {
    const total = rows[rows.length - 1];
    expect(total.home).toBe(String(home.passing.yards + home.rushing.yards));
    expect(total.away).toBe(String(away.passing.yards + away.rushing.yards));
  });
});

describe('fillGameSummaryBody', () => {
  it('writes a row of three cells per stat, values right-aligned', () => {
    const body = document.createElement('wact-tbody');
    fillGameSummaryBody(body, buildGameSummaryRows(home, away));
    const rows = body.querySelectorAll('wact-tr');
    expect(rows).toHaveLength(8);
    const cells = rows[0].querySelectorAll('wact-td');
    expect(cells).toHaveLength(3);
    expect(cells[0].textContent).toBe('Comp / Att');
    expect(cells[0].hasAttribute('numeric')).toBe(false);
    expect(cells[1].hasAttribute('numeric')).toBe(true);
    expect(cells[2].hasAttribute('numeric')).toBe(true);
  });

  it('replaces what was there', () => {
    const body = document.createElement('wact-tbody');
    fillGameSummaryBody(body, buildGameSummaryRows(home, away));
    fillGameSummaryBody(body, []);
    expect(body.children).toHaveLength(0);
  });
});

import type { OffensiveStats } from '@whatsacomputertho/fbsim-core/web';

/** One row of a game summary: the stat, then each team's value as shown. */
export interface GameSummaryRow {
  label: string;
  home: string;
  away: string;
}

/**
 * The rows of a game's summary, from fbsim-core's `OffensiveStats` for each team: the Game
 * Summary view and the final-stats table both show these, in this order.
 */
export function buildGameSummaryRows(home: OffensiveStats, away: OffensiveStats): GameSummaryRow[] {
  const row = (
    label: string,
    value: (stats: OffensiveStats) => string | number,
  ): GameSummaryRow => ({
    label,
    home: String(value(home)),
    away: String(value(away)),
  });
  return [
    row('Comp / Att', (s) => `${s.passing.completions}/${s.passing.attempts}`),
    row('Passing Yards', (s) => s.passing.yards),
    row('Passing TD', (s) => s.passing.touchdowns),
    row('Interceptions', (s) => s.passing.interceptions),
    row('Rushes', (s) => s.rushing.rushes),
    row('Rushing Yards', (s) => s.rushing.yards),
    row('Rushing TD', (s) => s.rushing.touchdowns),
    // Receiving yards are the passing yards caught, so they are not added again.
    row('Total Yards', (s) => s.passing.yards + s.rushing.yards),
  ];
}

/**
 * Fills a `wact-tbody` with summary rows: the stat, then each team's value, right-aligned. The
 * game sim's Game Summary and `wact-game-context`'s final stats share this table.
 */
export function fillGameSummaryBody(body: Element, rows: GameSummaryRow[]): void {
  body.replaceChildren(
    ...rows.map((row) => {
      const tr = document.createElement('wact-tr');
      for (const [text, numeric] of [
        [row.label, false],
        [row.home, true],
        [row.away, true],
      ] as const) {
        const td = document.createElement('wact-td');
        td.textContent = text;
        if (numeric) td.setAttribute('numeric', '');
        tr.append(td);
      }
      return tr;
    }),
  );
}

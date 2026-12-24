import type { TeamMark } from '../components/wact-team-mark.js';

/** A plain shield logo in two colors, as an inline SVG, so the demos need no image files. */
export const shield = (fill: string, stripe: string): string =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">` +
      `<path d="M8 1 14 3v5c0 3.5-2.6 6-6 7-3.4-1-6-3.5-6-7V3z" fill="${fill}"/>` +
      `<path d="M7 2.4h2v11.8l-1 .5-1-.5z" fill="${stripe}"/></svg>`,
  );

/**
 * Each team's logo and color by team id, for every demo; fbsim-core's team has neither yet
 * (doc/fbsim-core-requests.md, request 4). Some teams have a logo, some only a color, team 3 a
 * logo URL that fails (so it shows its color), and teams from 7 on neither (an empty ring).
 */
export const DEMO_MARKS: ReadonlyMap<number, TeamMark> = new Map<number, TeamMark>([
  [0, { logo: shield('#1f4e79', '#f2c14e'), color: '#1f4e79' }],
  [1, { logo: shield('#7a1f3d', '#e8e8e8'), color: '#7a1f3d' }],
  [2, { color: '#2e6b30' }],
  [3, { logo: '/does-not-exist.png', color: '#b45309' }],
  [4, { logo: shield('#4b3b8f', '#9ad1d4'), color: '#4b3b8f' }],
  [5, { color: '#0f766e' }],
  [6, { color: '#c2410c' }],
]);

/** A team's mark from `DEMO_MARKS`, or `null` for the empty ring. */
export const markOf = (id: number): TeamMark | null => DEMO_MARKS.get(id) ?? null;

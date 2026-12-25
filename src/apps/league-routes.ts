/*
 * The league sim's routes (doc/league-component-hierarchy.md, 8.2), relative to the app root:
 * each path pattern and the name `wact-league-sim` renders it by. Patterns are tried in order,
 * so a literal segment (`teams/new`) is listed before a parameter in its place (`teams/:team`).
 */

export type LeagueRouteName =
  | 'home'
  | 'dashboard'
  | 'league-teams'
  | 'all-time-stats'
  | 'league-team'
  | 'seasons'
  | 'season'
  | 'season-teams'
  | 'season-team-new'
  | 'season-stats'
  | 'season-team'
  | 'conference-new'
  | 'conference'
  | 'conference-edit'
  | 'division-assign'
  | 'schedule-new'
  | 'schedule'
  | 'week'
  | 'week-matchup'
  | 'standings'
  | 'playoff-picture'
  | 'playoffs-new'
  | 'playoffs'
  | 'playoff-matchup'
  | 'conference-playoff-matchup'
  | 'winners-playoff-matchup'
  | 'settings';

const SEASON = '/league/seasons/:year';

const PATTERNS: readonly (readonly [string, LeagueRouteName])[] = [
  ['/leagues', 'home'],
  ['/league', 'dashboard'],
  ['/league/teams', 'league-teams'],
  ['/league/teams/stats', 'all-time-stats'],
  ['/league/teams/:team', 'league-team'],
  ['/league/seasons', 'seasons'],
  [SEASON, 'season'],
  [`${SEASON}/teams`, 'season-teams'],
  [`${SEASON}/teams/new`, 'season-team-new'],
  [`${SEASON}/teams/:team`, 'season-team'],
  [`${SEASON}/stats`, 'season-stats'],
  [`${SEASON}/conferences/new`, 'conference-new'],
  [`${SEASON}/conferences/:conference`, 'conference'],
  [`${SEASON}/conferences/:conference/edit`, 'conference-edit'],
  [`${SEASON}/conferences/:conference/divisions/:division/assign`, 'division-assign'],
  [`${SEASON}/schedule/new`, 'schedule-new'],
  [`${SEASON}/schedule`, 'schedule'],
  [`${SEASON}/weeks/:week`, 'week'],
  [`${SEASON}/weeks/:week/matchups/:matchup`, 'week-matchup'],
  [`${SEASON}/standings`, 'standings'],
  [`${SEASON}/playoffs/picture`, 'playoff-picture'],
  [`${SEASON}/playoffs/new`, 'playoffs-new'],
  [`${SEASON}/playoffs`, 'playoffs'],
  [`${SEASON}/playoffs/rounds/:round/matchups/:matchup`, 'playoff-matchup'],
  [
    `${SEASON}/playoffs/conferences/:conference/rounds/:round/matchups/:matchup`,
    'conference-playoff-matchup',
  ],
  [`${SEASON}/playoffs/winners/rounds/:round/matchups/:matchup`, 'winners-playoff-matchup'],
  [`${SEASON}/settings`, 'settings'],
];

export interface LeagueRoute {
  name: LeagueRouteName;
  /** The path's numeric parameters (`year`, `team`, `week`, …), as in the path. */
  params: Readonly<Record<string, number>>;
  query: URLSearchParams;
  /** The path without its query. */
  path: string;
}

/** The route a path names, or null when it names none. Parameters must be whole numbers. */
export function matchLeagueRoute(route: string): LeagueRoute | null {
  const [rawPath, rawQuery = ''] = route.split('?');
  const path = `/${rawPath.split('/').filter(Boolean).join('/')}`;
  const segments = path.split('/').filter(Boolean);
  for (const [pattern, name] of PATTERNS) {
    const parts = pattern.split('/').filter(Boolean);
    if (parts.length !== segments.length) continue;
    const params: Record<string, number> = {};
    const matches = parts.every((part, i) => {
      if (!part.startsWith(':')) return part === segments[i];
      if (!/^\d+$/.test(segments[i])) return false;
      params[part.slice(1)] = Number(segments[i]);
      return true;
    });
    if (matches) return { name, params, query: new URLSearchParams(rawQuery), path };
  }
  return null;
}

/** Whether the route is a form that returns where it was opened from once it is saved. */
export function isFormRoute(name: LeagueRouteName): boolean {
  return ['season-team-new', 'conference-new', 'conference-edit', 'division-assign'].includes(name);
}

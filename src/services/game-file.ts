import type { Drive, GameContext, OffensiveStats, MatchupConfig } from './types.js';
import { safeImageUrl } from '../safe-url.js';

export interface GameFile {
  version: 1;
  matchupConfig: MatchupConfig;
  drives: Drive[];
  finalContext: GameContext;
  homeStats: OffensiveStats;
  awayStats: OffensiveStats;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function invalid(reason: string): never {
  throw new Error(`Invalid game file: ${reason}.`);
}

/** One side of the matchup, with its logo kept only if it is an image address to load. */
function checkTeam(value: unknown, side: 'home' | 'away'): MatchupConfig['home'] {
  if (!isObject(value) || typeof value.name !== 'string') invalid(`missing the ${side} team`);
  const team = value as unknown as MatchupConfig['home'];
  return { ...team, logo: safeImageUrl(typeof team.logo === 'string' ? team.logo : '') };
}

/**
 * Checks that `data` (a parsed replay file, or a game file from elsewhere) has the parts a replay
 * reads, before anything is replaced: both teams, at least one drive with a play, the final
 * context and both teams' stats. Throws an `Error` saying what is wrong. The game values
 * themselves are fbsim-core's and are not checked field by field. A logo that is not an image
 * address (`javascript:` and other schemes) is dropped.
 */
export function parseGameFile(data: unknown): GameFile {
  if (!isObject(data)) invalid('not a game');
  if (data.version !== 1) invalid('unsupported version or format');
  const config = data.matchupConfig;
  if (!isObject(config)) invalid('missing the teams');
  const home = checkTeam(config.home, 'home');
  const away = checkTeam(config.away, 'away');
  const drives = data.drives;
  if (!Array.isArray(drives) || drives.length === 0) invalid('no drives');
  for (const drive of drives) {
    if (!isObject(drive) || !Array.isArray(drive.plays)) invalid('a drive has no plays');
    for (const play of drive.plays) {
      if (!isObject(play) || !isObject(play.context)) invalid('a play has no game context');
    }
  }
  if (!drives.some((drive) => (drive as { plays: unknown[] }).plays.length > 0)) {
    invalid('no plays');
  }
  if (!isObject(data.finalContext)) invalid('missing the final score');
  if (!isObject(data.homeStats) || !isObject(data.awayStats)) invalid('missing the team stats');
  return {
    ...(data as unknown as GameFile),
    matchupConfig: { ...(config as unknown as MatchupConfig), home, away },
  };
}

export function downloadGameFile(gameFile: GameFile, filename?: string): void {
  const blob = new Blob([JSON.stringify(gameFile, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename ?? `game-${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

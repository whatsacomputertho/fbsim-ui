import { describe, it, expect } from 'vitest';
import { parseGameFile } from '../../services/game-file.js';
import { PlaybackSimService } from '../../services/playback-sim-service.js';
import type { GameFile } from '../../services/game-file.js';

/**
 * Only the outline parseGameFile checks: the game values inside are fbsim-core's and are not
 * read here, so they are left empty.
 */
function outline(): Record<string, unknown> {
  return {
    version: 1,
    matchupConfig: {
      home: { name: 'Bears', logo: 'logos/bears.png' },
      away: { name: 'Lions', logo: 'logos/lions.png' },
    },
    drives: [{ plays: [{ context: {} }] }],
    finalContext: {},
    homeStats: {},
    awayStats: {},
  };
}

describe('parseGameFile', () => {
  it('accepts a file with every part a replay reads', () => {
    const file = parseGameFile(outline());
    expect(file.matchupConfig.home.name).toBe('Bears');
    expect(file.matchupConfig.home.logo).toBe('logos/bears.png');
    expect(file.drives).toHaveLength(1);
  });

  it.each([
    ['not an object', null, 'not a game'],
    ['an array', [], 'not a game'],
    ['another version', { ...outline(), version: 2 }, 'unsupported version'],
    ['no teams', { ...outline(), matchupConfig: undefined }, 'missing the teams'],
    ['no home team', { ...outline(), matchupConfig: { away: { name: 'Lions' } } }, 'home team'],
    ['no drives', { ...outline(), drives: [] }, 'no drives'],
    ['a drive without plays', { ...outline(), drives: [{}] }, 'a drive has no plays'],
    ['a play without context', { ...outline(), drives: [{ plays: [{}] }] }, 'no game context'],
    ['drives without any play', { ...outline(), drives: [{ plays: [] }] }, 'no plays'],
    ['no final context', { ...outline(), finalContext: null }, 'final score'],
    ['no stats', { ...outline(), awayStats: undefined }, 'team stats'],
  ])('rejects %s', (_case, data, reason) => {
    expect(() => parseGameFile(data)).toThrow(/^Invalid game file: /);
    expect(() => parseGameFile(data)).toThrow(reason);
  });

  it('drops a logo that is not an image address', () => {
    const data = outline();
    (data.matchupConfig as { home: { logo: string } }).home.logo = 'javascript:alert(1)';
    expect(parseGameFile(data).matchupConfig.home.logo).toBe('');
  });

  it('does not change the data it was given', () => {
    const data = outline();
    (data.matchupConfig as { home: { logo: string } }).home.logo = 'javascript:alert(1)';
    parseGameFile(data);
    expect((data.matchupConfig as { home: { logo: string } }).home.logo).toBe(
      'javascript:alert(1)',
    );
  });
});

describe('PlaybackSimService.loadGame', () => {
  it('throws for a game without plays, leaving a loaded game as it was', () => {
    const svc = new PlaybackSimService();
    svc.loadGame(parseGameFile(outline()));
    const empty = { ...outline(), drives: [{ plays: [] }] } as unknown as GameFile;
    expect(() => svc.loadGame(empty)).toThrow('Invalid game file: no plays.');
    expect(svc.hasActiveGame()).toBe(true);
    expect(() => svc.simPlay()).not.toThrow();
  });
});

import type { RecentLeague } from '../views/wact-league-home-view.js';

/*
 * The leagues opened or saved recently, as `wact-league-sim` lists them on the league home. Not
 * fbsim-core data: where a league lives and when it was last used.
 */

export interface RecentLeagueStore {
  /** The recent leagues, newest first. */
  list(): RecentLeague[];
  /** Records that a league file was opened or saved now. */
  remember(entry: { name: string; fileName: string; source: string }): void;
}

interface StoredEntry {
  id: string;
  name: string;
  fileName: string;
  source: string;
  openedAt: string;
}

const KEY = 'fbsim-ui.recent-leagues';
const LIMIT = 10;

/**
 * Recent leagues kept in `localStorage`. File handles are not kept, so every entry is reopened
 * by choosing its file again (`reopenable: false`); keeping handles (the File System Access
 * API's, in IndexedDB) would let a browser that supports it reopen a league by itself.
 */
export class LocalRecentLeagues implements RecentLeagueStore {
  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {}

  list(): RecentLeague[] {
    return this.read()
      .map((entry) => ({ ...entry, openedAt: new Date(entry.openedAt), reopenable: false }))
      .sort((a, b) => b.openedAt.getTime() - a.openedAt.getTime());
  }

  remember(entry: { name: string; fileName: string; source: string }): void {
    const id = `${entry.source}:${entry.fileName}`;
    const rest = this.read().filter((stored) => stored.id !== id);
    const next: StoredEntry[] = [{ ...entry, id, openedAt: new Date().toISOString() }, ...rest];
    this.storage.setItem(KEY, JSON.stringify(next.slice(0, LIMIT)));
  }

  private read(): StoredEntry[] {
    try {
      const parsed: unknown = JSON.parse(this.storage.getItem(KEY) ?? '[]');
      return Array.isArray(parsed) ? (parsed as StoredEntry[]) : [];
    } catch {
      return [];
    }
  }
}

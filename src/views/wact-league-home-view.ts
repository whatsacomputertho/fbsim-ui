import type { WACTCard } from '../components/wact-card.js';
import { WACTElement } from '../components/wact-element.js';
import { emit } from '../components/shared.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import { SEASON_VIEW_CSS } from './season-view.js';

/**
 * A league the user opened before, as the page remembers it (not fbsim-core data: where the
 * league lives and when it was opened). `name` is the league's own name once fbsim-core keeps
 * one (doc/fbsim-core-requests.md, request 21); until then the page names it after its file.
 */
export interface RecentLeague {
  /** The page's key for the entry, passed back in `league-open-recent`. */
  id: string;
  name: string;
  /** The file it was opened from ("dynasty.json"). */
  fileName: string;
  /** Where it lives, in words ("Local file"); a server league later. */
  source: string;
  /** When it was last opened. */
  openedAt: Date;
  /**
   * Whether the page can open it again by itself (it kept a file handle). Without one, the
   * view asks the user to choose the file again.
   */
  reopenable: boolean;
}

/** `wact-league-intent` from the league home: start a new league. */
export interface LeagueCreateIntent {
  type: 'league-create';
}

/** `wact-league-intent` from the league home: open a league file the user chose. */
export interface LeagueImportIntent {
  type: 'league-import';
  file: File;
}

/**
 * `wact-league-intent` from the league home: open a recent league; `file` is the one the user
 * chose again when the page could not reopen it by itself.
 */
export interface LeagueOpenRecentIntent {
  type: 'league-open-recent';
  id: string;
  file?: File;
}

const NO_FILE = 'No file selected';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #league-home-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-xl);
      margin-top: var(--wact-sys-spacing-lg);
    }

    #league-home-view__entries {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: var(--wact-sys-spacing-lg);
    }

    .note {
      margin: 0;
      color: var(--wact-sys-color-on-surface-variant);
      font-family: var(--wact-sys-typeface-font-family);
      font-size: var(--wact-sys-typeface-body-medium-size);
    }
  </style>
  <wact-page-header id="league-home-view__header" heading="Leagues"></wact-page-header>
  <div id="league-home-view__body" aria-busy="false">
    <wact-feedback-ribbon id="league-home-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <div id="league-home-view__entries">
      <wact-card id="league-home-view__new" interactive size="lg" chevron heading="New League" subheading="Start a new league from scratch"></wact-card>
      <wact-card id="league-home-view__open" interactive size="lg" accept=".json,application/json" upload-label="Choose a league file" heading="Open from File" subheading="Load a saved league from your computer" status="${NO_FILE}" hidden></wact-card>
    </div>
    <wact-section label="Recent">
      <wact-list id="league-home-view__recent" aria-label="Recent leagues"></wact-list>
      <p id="league-home-view__no-recent" class="note" hidden>No recent leagues</p>
    </wact-section>
  </div>
  <wact-dialog id="league-home-view__dialog" heading="Reopen League?" confirm-label="Choose File">
    <p id="league-home-view__dialog-body"></p>
    <span slot="detail">Save will download a copy instead of updating the file.</span>
  </wact-dialog>
  <input id="league-home-view__picker" type="file" accept=".json,application/json" hidden>
`;

/** "Opened today", "Opened yesterday", "Opened Dec 12", or with the year when it is not this one. */
export function openedText(openedAt: Date, now = new Date()): string {
  const day = (date: Date): number =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((day(now) - day(openedAt)) / 86_400_000);
  if (days === 0) return 'Opened today';
  if (days === 1) return 'Opened yesterday';
  const sameYear = openedAt.getFullYear() === now.getFullYear();
  const date = openedAt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  return `Opened ${date}`;
}

/**
 * Where the league sim starts (layer 4, route `/leagues`): New League, Open from File, and the
 * leagues opened recently, newest first ("Dynasty League", "dynasty.json · Local file · Opened
 * today").
 *
 * New League asks the page for a league (`league-create`). Open from File is a file card:
 * choosing a file shows its name and a spinner and asks the page to open it
 * (`league-import { file }`); the page reads and checks it with fbsim-core and answers with
 * `settleAction(error?)`, the error showing on the card. A recent league opens at once when the
 * page can reopen it (`league-open-recent { id }`); when it cannot (no stored file handle), a
 * dialog asks the user to choose the file again, and Choose File opens the browser's own picker
 * (`league-open-recent { id, file }`).
 *
 * Attribute `importable`: the page can read files (`capabilities.fileImport`), so Open from File
 * shows.
 * Property `recent`: `RecentLeague[]`, the page's list of recently opened leagues.
 * Method `settleAction(error?)`: the league the page was asked for is open (the page moves on),
 * or failed with the message: on the file card for an import, in a ribbon otherwise.
 *
 * Event (bubbles, composed): `wact-league-intent` (`LeagueCreateIntent`, `LeagueImportIntent`,
 * `LeagueOpenRecentIntent`).
 */
export class WACTLeagueHomeView extends WACTElement {
  static readonly tagName = 'wact-league-home-view' as const;
  static readonly observedAttributes = ['importable'] as const;

  private _recent: RecentLeague[] = [];
  /** The action waiting on the page, so a repeat is ignored and the answer goes to the right place. */
  private pending: 'create' | 'import' | 'recent' | null = null;
  /** The recent league the reopen dialog is about. */
  private reopening: RecentLeague | null = null;

  constructor() {
    super(template);
    this.el('league-home-view__new').addEventListener('card-activate', (event) => {
      event.stopPropagation();
      this.request('create', { type: 'league-create' });
    });
    const open = this.el<WACTCard>('league-home-view__open');
    open.addEventListener('card-activate', (event) => event.stopPropagation());
    open.addEventListener('file-select', (event) => {
      event.stopPropagation();
      const file = (event as CustomEvent<{ file: File }>).detail.file;
      if (this.pending) return;
      open.status = file.name;
      open.setAttribute('busy', '');
      this.request('import', { type: 'league-import', file });
    });
    this.el('league-home-view__recent').addEventListener('item-activate', (event) => {
      event.stopPropagation();
      const id = (event.target as HTMLElement).dataset.id;
      const entry = this._recent.find((recent) => recent.id === id);
      if (!entry || this.pending) return;
      if (entry.reopenable) {
        this.request('recent', { type: 'league-open-recent', id: entry.id });
      } else {
        this.openDialog(entry);
      }
    });
    const dialog = this.el('league-home-view__dialog');
    const picker = this.el<HTMLInputElement>('league-home-view__picker');
    dialog.addEventListener('dialog-confirm', (event) => {
      event.stopPropagation();
      // Still inside the click on Choose File, so the browser lets the picker open.
      picker.value = '';
      picker.click();
    });
    dialog.addEventListener('dialog-cancel', (event) => {
      event.stopPropagation();
      this.reopening = null;
    });
    picker.addEventListener('change', () => {
      const file = picker.files?.[0];
      const entry = this.reopening;
      if (!file || !entry || this.pending) return;
      dialog.setAttribute('busy', '');
      this.request('recent', { type: 'league-open-recent', id: entry.id, file });
    });
    this.el('league-home-view__error').addEventListener('ribbon-dismiss', (event) => {
      event.preventDefault();
      (event.currentTarget as HTMLElement).hidden = true;
    });
  }

  /** Whether the page can read league files (shows Open from File). */
  get importable(): boolean {
    return this.hasAttribute('importable');
  }

  set importable(value: boolean) {
    this.toggleAttribute('importable', value);
  }

  /** The leagues opened recently, as the page remembers them. */
  get recent(): RecentLeague[] {
    return [...this._recent];
  }

  set recent(value: readonly RecentLeague[] | null | undefined) {
    this._recent = [...(value ?? [])];
    if (this._initialized) this.renderRecent();
  }

  settleAction(error?: string): void {
    const pending = this.pending;
    this.pending = null;
    this.el('league-home-view__body').setAttribute('aria-busy', 'false');
    const open = this.el<WACTCard>('league-home-view__open');
    const dialog = this.el('league-home-view__dialog');
    dialog.removeAttribute('busy');
    if (pending === 'import') {
      open.removeAttribute('busy');
      if (error) {
        open.status = NO_FILE;
        open.setAttribute('error', error);
      }
    }
    if (pending === 'recent' && !error) {
      dialog.removeAttribute('open');
      this.reopening = null;
    }
    const ribbon = this.el('league-home-view__error');
    const inRibbon = Boolean(error) && pending !== 'import';
    ribbon.textContent = inRibbon ? (error ?? '') : '';
    ribbon.hidden = !inRibbon;
  }

  private request(
    kind: 'create' | 'import' | 'recent',
    intent: LeagueCreateIntent | LeagueImportIntent | LeagueOpenRecentIntent,
  ): void {
    if (this.pending) return;
    this.pending = kind;
    this.el('league-home-view__body').setAttribute('aria-busy', 'true');
    emit(this, 'wact-league-intent', intent, { composed: true });
  }

  private openDialog(entry: RecentLeague): void {
    this.reopening = entry;
    const dialog = this.el('league-home-view__dialog');
    dialog.setAttribute('heading', `Reopen ${entry.name}?`);
    this.el('league-home-view__dialog-body').textContent =
      `This browser can’t reopen files by itself. Choose ${entry.fileName} in the file picker to continue.`;
    dialog.setAttribute('open', '');
  }

  private renderRecent(): void {
    const recent = [...this._recent].sort((a, b) => b.openedAt.getTime() - a.openedAt.getTime());
    this.el('league-home-view__no-recent').hidden = recent.length > 0;
    const list = this.el('league-home-view__recent');
    list.hidden = recent.length === 0;
    list.replaceChildren(
      ...recent.map((entry) => {
        const item = document.createElement('wact-list-item');
        item.setAttribute('interactive', 'link');
        item.setAttribute('chevron', '');
        item.dataset.id = entry.id;
        item.textContent = entry.name;
        const supporting = document.createElement('span');
        supporting.slot = 'supporting';
        supporting.textContent = [entry.fileName, entry.source, openedText(entry.openedAt)].join(
          ' · ',
        );
        item.append(supporting);
        return item;
      }),
    );
  }

  attributeChangedCallback(): void {
    this.el('league-home-view__open').hidden = !this.importable;
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    this.el('league-home-view__open').hidden = !this.importable;
    this.renderRecent();
    this.resolveReady();
  }
}

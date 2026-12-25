import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type {
  LeagueCreateIntent,
  LeagueImportIntent,
  LeagueOpenRecentIntent,
  RecentLeague,
  WACTLeagueHomeView,
} from '../../views/wact-league-home-view.js';
import { openedText } from '../../views/wact-league-home-view.js';

type Intent = LeagueCreateIntent | LeagueImportIntent | LeagueOpenRecentIntent;

const now = new Date();
const daysAgo = (days: number): Date => new Date(now.getTime() - days * 86_400_000);
const recent: RecentLeague[] = [
  {
    id: 'office',
    name: 'Office League',
    fileName: 'office-league.json',
    source: 'Local file',
    openedAt: daysAgo(3),
    reopenable: false,
  },
  {
    id: 'dynasty',
    name: 'Dynasty League',
    fileName: 'dynasty.json',
    source: 'Local file',
    openedAt: now,
    reopenable: true,
  },
];

describe('openedText', () => {
  it('says today, yesterday, or the date, with the year only when it is not this one', () => {
    const at = new Date(2026, 11, 24, 15);
    expect(openedText(new Date(2026, 11, 24, 1), at)).toBe('Opened today');
    expect(openedText(new Date(2026, 11, 23, 23), at)).toBe('Opened yesterday');
    expect(openedText(new Date(2026, 11, 12), at)).toBe('Opened Dec 12');
    expect(openedText(new Date(2025, 10, 30), at)).toBe('Opened Nov 30, 2025');
  });
});

describe('WACTLeagueHomeView', () => {
  let el: WACTLeagueHomeView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`league-home-view__${id}`) as unknown as T;
  const items = (): HTMLElement[] => Array.from(part('recent').querySelectorAll('wact-list-item'));
  const intents: Intent[] = [];
  const onIntent = (e: Event): void => {
    intents.push((e as CustomEvent<Intent>).detail);
  };
  const choose = (file: File): void => {
    part('open').dispatchEvent(new CustomEvent('file-select', { detail: { file }, bubbles: true }));
  };

  beforeEach(async () => {
    intents.length = 0;
    document.addEventListener('wact-league-intent', onIntent);
    el = document.createElement('wact-league-home-view') as WACTLeagueHomeView;
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('wact-league-intent', onIntent);
    el.remove();
  });

  it('has one h1 and shows Open from File only when the page can read files', () => {
    expect(part('header').getAttribute('heading')).toBe('Leagues');
    expect(part('open').hidden).toBe(true);
    el.importable = true;
    expect(part('open').hidden).toBe(false);
    expect(part('open').getAttribute('status')).toBe('No file selected');
  });

  it('lists the recent leagues newest first, or says there are none', () => {
    expect(part('no-recent').hidden).toBe(false);
    el.recent = recent;
    expect(part('no-recent').hidden).toBe(true);
    expect(items().map((item) => item.dataset.id)).toEqual(['dynasty', 'office']);
    const supporting = items()[0].querySelector('[slot="supporting"]')!.textContent;
    expect(supporting).toBe('dynasty.json · Local file · Opened today');
    expect(items()[0].firstChild?.textContent).toBe('Dynasty League');
  });

  it('asks for a new league once until the page settles it', () => {
    part('new').dispatchEvent(new CustomEvent('card-activate', { bubbles: true }));
    part('new').dispatchEvent(new CustomEvent('card-activate', { bubbles: true }));
    expect(intents).toEqual([{ type: 'league-create' }]);
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    el.settleAction('The league could not be created');
    expect(part('error').hidden).toBe(false);
    expect(part('body').getAttribute('aria-busy')).toBe('false');
  });

  it('opens a chosen file, showing its name and a spinner, and its error on the card', () => {
    el.importable = true;
    const file = new File(['{}'], 'broken.json', { type: 'application/json' });
    choose(file);
    expect(intents).toEqual([{ type: 'league-import', file }]);
    expect(part('open').getAttribute('status')).toBe('broken.json');
    expect(part('open').hasAttribute('busy')).toBe(true);
    el.settleAction('This file is not a league');
    expect(part('open').hasAttribute('busy')).toBe(false);
    expect(part('open').getAttribute('error')).toBe('This file is not a league');
    expect(part('open').getAttribute('status')).toBe('No file selected');
    expect(part('error').hidden).toBe(true);
  });

  it('reopens a recent league the page can open by itself', () => {
    el.recent = recent;
    items()[0].dispatchEvent(new CustomEvent('item-activate', { bubbles: true }));
    expect(intents).toEqual([{ type: 'league-open-recent', id: 'dynasty' }]);
    expect(part('dialog').hasAttribute('open')).toBe(false);
  });

  it('asks to choose the file again when the page cannot reopen it', () => {
    el.recent = recent;
    items()[1].dispatchEvent(new CustomEvent('item-activate', { bubbles: true }));
    const dialog = part('dialog');
    expect(intents).toEqual([]);
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.getAttribute('heading')).toBe('Reopen Office League?');
    expect(part('dialog-body').textContent).toContain(
      'Choose office-league.json in the file picker',
    );

    const picker = part<HTMLInputElement>('picker');
    let opened = 0;
    picker.addEventListener('click', (event) => {
      event.preventDefault();
      opened++;
    });
    dialog.dispatchEvent(new CustomEvent('dialog-confirm', { bubbles: true }));
    expect(opened).toBe(1);

    const file = new File(['{}'], 'office-league.json');
    Object.defineProperty(picker, 'files', { value: [file], configurable: true });
    picker.dispatchEvent(new Event('change'));
    expect(intents).toEqual([{ type: 'league-open-recent', id: 'office', file }]);
    expect(dialog.hasAttribute('busy')).toBe(true);
    el.settleAction();
    expect(dialog.hasAttribute('busy')).toBe(false);
    expect(dialog.hasAttribute('open')).toBe(false);
  });
});

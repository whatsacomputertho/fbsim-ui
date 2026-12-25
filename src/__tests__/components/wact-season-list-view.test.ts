import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type { SeasonCreateIntent, WACTSeasonListView } from '../../views/wact-season-list-view.js';
import type { WACTCheckbox } from '../../components/wact-checkbox.js';
import { leagueFixture } from '../fixtures/league.js';

// The season list as the page drives it, on a league whose seasons fbsim-core played.
const league = leagueFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTSeasonListView', () => {
  let el: WACTSeasonListView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`season-list-view__${id}`) as unknown as T;
  const previous = (): [string | null, string | null][] =>
    Array.from(part('previous-list').querySelectorAll('wact-card')).map((card) => [
      card.getAttribute('heading'),
      card.getAttribute('subheading'),
    ]);
  const routes: string[] = [];
  const intents: SeasonCreateIntent[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };
  const onIntent = (e: Event): void => {
    intents.push((e as CustomEvent<SeasonCreateIntent>).detail);
  };

  beforeEach(async () => {
    routes.length = 0;
    intents.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    document.addEventListener('wact-league-intent', onIntent);
    el = document.createElement('wact-season-list-view') as WACTSeasonListView;
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    document.removeEventListener('wact-league-intent', onIntent);
    el.remove();
  });

  it('shows placeholders, busy, until the seasons are set too', async () => {
    el.current = league.current;
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('current-section').hidden).toBe(true);
  });

  it('shows the current season, then the previous ones newest first with champions', async () => {
    el.current = league.current;
    el.seasons = league.seasons;
    await flush();
    const card = part('current');
    expect(card.hidden).toBe(false);
    expect(card.getAttribute('heading')).toBe('2025');
    expect(card.getAttribute('subheading')).toBe('Current Season · Week 4 of 6 — Not Started');
    expect(part('none').hidden).toBe(true);
    expect(part('new-after').hidden).toBe(true);
    expect(previous()).toEqual([
      ['2024', `Completed · Champion: ${league.champions.get(2024)}`],
      ['2023', `Completed · Champion: ${league.champions.get(2023)}`],
    ]);
    card.dispatchEvent(new CustomEvent('card-activate', { bubbles: true }));
    part('previous-list')
      .querySelector('wact-card')
      ?.dispatchEvent(new CustomEvent('card-activate', { bubbles: true }));
    expect(routes).toEqual(['/league/seasons/2025', '/league/seasons/2024']);
  });

  it('starts a season copied from the newest one, or an empty one', async () => {
    el.current = null;
    el.seasons = league.seasons;
    await flush();
    expect(part('current').hidden).toBe(true);
    expect(part('none').hidden).toBe(false);
    part('new').click();
    const dialog = part('dialog');
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.getAttribute('heading')).toBe('Start the 2025 Season?');
    const copy = part<WACTCheckbox>('copy');
    expect(copy.hidden).toBe(false);
    expect(copy.getAttribute('label')).toBe('Copy from the 2024 season');
    expect(copy.checked).toBe(true);
    dialog.dispatchEvent(new CustomEvent('dialog-confirm', { bubbles: true }));
    expect(dialog.hasAttribute('busy')).toBe(true);
    dialog.dispatchEvent(new CustomEvent('dialog-confirm', { bubbles: true }));
    expect(intents).toEqual([{ type: 'season-create', copyFrom: 2024 }]);

    el.settleAction('The league could not start the season.');
    expect(dialog.hasAttribute('busy')).toBe(false);
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(part('error').hidden).toBe(false);
    copy.checked = false;
    dialog.dispatchEvent(new CustomEvent('dialog-confirm', { bubbles: true }));
    expect(intents[1]).toEqual({ type: 'season-create' });
    el.settleAction();
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(part('error').hidden).toBe(true);
  });

  it('starts the first season empty, with nothing to copy', async () => {
    el.current = null;
    el.seasons = [];
    await flush();
    expect(part('no-previous').hidden).toBe(false);
    part('new').click();
    expect(part('dialog').getAttribute('heading')).toBe('Start a New Season?');
    expect(part('copy').hidden).toBe(true);
    part('dialog').dispatchEvent(new CustomEvent('dialog-confirm', { bubbles: true }));
    expect(intents).toEqual([{ type: 'season-create' }]);
  });

  it('offers a new season beside a complete current season', async () => {
    el.current = league.currentComplete;
    el.seasons = [];
    await flush();
    expect(part('current').getAttribute('subheading')).toMatch(
      /^Current Season · Completed · Champion: /,
    );
    expect(part('new-after').hidden).toBe(false);
  });
});

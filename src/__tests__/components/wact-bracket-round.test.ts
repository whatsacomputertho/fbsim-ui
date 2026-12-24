import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { WACTBracketRound } from '../../components/wact-bracket-round.js';
import { WACTBracketMatchup } from '../../components/wact-bracket-matchup.js';

/** Lets slot changes and mutation observers run. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTBracketRound', () => {
  let el: WACTBracketRound;

  const create = async (
    markup: string,
    attrs: Record<string, string> = {},
  ): Promise<WACTBracketRound> => {
    el = document.createElement('wact-bracket-round') as WACTBracketRound;
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    el.innerHTML = markup;
    document.body.appendChild(el);
    await el.whenReady();
    await settle();
    return el;
  };

  const games = (n: number): string => '<wact-bracket-matchup></wact-bracket-matchup>'.repeat(n);
  const label = (): HTMLElement => el.root.getElementById('label') as HTMLElement;

  beforeAll(() => {
    if (!customElements.get(WACTBracketMatchup.tagName)) {
      customElements.define(WACTBracketMatchup.tagName, WACTBracketMatchup);
    }
    if (!customElements.get(WACTBracketRound.tagName)) {
      customElements.define(WACTBracketRound.tagName, WACTBracketRound);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  describe('registration', () => {
    it('has the tag name wact-bracket-round', () => {
      expect(WACTBracketRound.tagName).toBe('wact-bracket-round');
    });

    it('resolves whenReady after connecting', async () => {
      await create(games(1));
      await expect(el.whenReady()).resolves.toBeUndefined();
    });
  });

  describe('label', () => {
    it('shows its label, hidden from assistive technology', async () => {
      await create(games(2), { label: 'Semifinals' });
      expect(label().textContent).toBe('Semifinals');
      expect(label().getAttribute('aria-hidden')).toBe('true');
    });

    it('updates when the label changes', async () => {
      await create(games(2), { label: 'Semifinals' });
      el.label = 'Conference Finals';
      expect(label().textContent).toBe('Conference Finals');
      expect(el.getAttribute('aria-label')).toBe('Conference Finals, 2 games');
    });
  });

  describe('accessible name', () => {
    it('is a group named for the round and its games', async () => {
      await create(games(2), { label: 'Semifinals' });
      expect(el.getAttribute('role')).toBe('group');
      expect(el.getAttribute('aria-label')).toBe('Semifinals, 2 games');
    });

    it('uses the singular for one game', async () => {
      await create(games(1), { label: 'Championship' });
      expect(el.getAttribute('aria-label')).toBe('Championship, 1 game');
    });

    it('names only the games when it has no label', async () => {
      await create(games(4));
      expect(el.getAttribute('aria-label')).toBe('4 games');
    });

    it('does not count byes', async () => {
      await create(
        '<wact-bracket-matchup bye></wact-bracket-matchup>' +
          games(1) +
          '<wact-bracket-matchup bye></wact-bracket-matchup>' +
          games(1),
        { label: 'Wild Card' },
      );
      expect(el.gameCount).toBe(2);
      expect(el.matchups).toHaveLength(4);
      expect(el.getAttribute('aria-label')).toBe('Wild Card, 2 games');
    });

    it('recounts when a game becomes a bye', async () => {
      await create(games(2), { label: 'Wild Card' });
      el.matchups[0].setAttribute('bye', '');
      await settle();
      expect(el.getAttribute('aria-label')).toBe('Wild Card, 1 game');
    });

    it('recounts when a game is added', async () => {
      await create(games(1), { label: 'Semifinals' });
      el.appendChild(document.createElement('wact-bracket-matchup'));
      await settle();
      expect(el.getAttribute('aria-label')).toBe('Semifinals, 2 games');
    });
  });

  describe('matchups', () => {
    it('lists only its wact-bracket-matchup children, in order', async () => {
      await create(games(1) + '<span></span>' + games(1));
      expect(el.matchups).toHaveLength(2);
      expect(el.matchups.every((m) => m.localName === 'wact-bracket-matchup')).toBe(true);
    });
  });
});

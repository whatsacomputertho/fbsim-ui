import { describe, it, expect, afterEach } from 'vitest';
import { FootballTeam } from '@whatsacomputertho/fbsim-core/web';
import {
  FOCUS_KEY,
  hiddenFromReaders,
  keepingFocus,
  plainCopy,
  positiveInteger,
  setOrRemove,
  teamName,
  visuallyHidden,
} from '../../components/shared.js';

describe('shared helpers', () => {
  describe('plainCopy', () => {
    it("keeps a core team object's data, which structuredClone loses", () => {
      const bears = FootballTeam.fromOveralls('Bears', 'CHI', 70, 60);
      expect((structuredClone(bears) as { name?: string }).name).toBeUndefined();
      const copy = plainCopy(bears);
      const data = bears.toJSON() as FootballTeam;
      bears.free();
      expect(copy.name).toBe('Bears');
      expect(copy.offense).toEqual(data.offense);
      expect(copy.coach).toEqual(data.coach);
    });

    it('copies core objects inside maps and arrays', () => {
      const bears = FootballTeam.fromOveralls('Bears', 'CHI', 70, 60);
      const copy = plainCopy({ teams: new Map([[0, bears]]), list: [bears] });
      bears.free();
      expect(copy.teams.get(0)?.name).toBe('Bears');
      expect(copy.list[0].name).toBe('Bears');
    });

    it('copies plain data deeply', () => {
      const value = { record: { wins: 1 }, ids: [1, 2], seen: new Set([3]) };
      const copy = plainCopy(value);
      value.record.wins = 9;
      value.ids.push(3);
      value.seen.add(4);
      expect(copy).toEqual({ record: { wins: 1 }, ids: [1, 2], seen: new Set([3]) });
    });
  });

  describe('attributes', () => {
    it('positiveInteger reads whole numbers above 0, else null', () => {
      const el = document.createElement('div');
      expect(positiveInteger(el, 'limit')).toBeNull();
      for (const [text, value] of [
        ['3', 3],
        ['0', null],
        ['-2', null],
        ['1.5', null],
        ['all', null],
      ] as const) {
        el.setAttribute('limit', text);
        expect(positiveInteger(el, 'limit')).toBe(value);
      }
    });

    it('setOrRemove sets a value and removes null', () => {
      const el = document.createElement('div');
      setOrRemove(el, 'limit', 4);
      expect(el.getAttribute('limit')).toBe('4');
      setOrRemove(el, 'limit', null);
      expect(el.hasAttribute('limit')).toBe(false);
    });
  });

  it('teamName falls back to "Team N"', () => {
    expect(teamName('Bears', 3)).toBe('Bears');
    expect(teamName('  ', 3)).toBe('Team 3');
    expect(teamName(undefined, 3)).toBe('Team 3');
  });

  it('visuallyHidden and hiddenFromReaders make the two halves of a spoken label', () => {
    expect(visuallyHidden('Wins').className).toBe('visually-hidden');
    expect(hiddenFromReaders('W').getAttribute('aria-hidden')).toBe('true');
  });

  describe('keepingFocus', () => {
    let host: HTMLElement;

    afterEach(() => host?.remove());

    /** A shadow root of keyed buttons, rebuilt from `keys`. */
    const setup = (): { root: ShadowRoot; build: (keys: string[]) => void } => {
      host = document.createElement('div');
      document.body.append(host);
      const root = host.attachShadow({ mode: 'open' });
      const build = (keys: string[]): void =>
        root.replaceChildren(
          ...keys.map((key) => {
            const button = document.createElement('button');
            button.setAttribute(FOCUS_KEY, key);
            button.textContent = key;
            return button;
          }),
        );
      return { root, build };
    };

    it('moves focus to the new element with the same key', () => {
      const { root, build } = setup();
      build(['a', 'b', 'c']);
      (root.children[1] as HTMLElement).focus();
      keepingFocus(root, () => build(['c', 'b', 'a']));
      expect(root.activeElement?.getAttribute(FOCUS_KEY)).toBe('b');
    });

    it('falls back to the first keyed element when the key is gone', () => {
      const { root, build } = setup();
      build(['a', 'b']);
      (root.children[1] as HTMLElement).focus();
      keepingFocus(root, () => build(['c', 'd']));
      expect(root.activeElement?.getAttribute(FOCUS_KEY)).toBe('c');
    });

    it('leaves focus alone when nothing in the root had it', () => {
      const { root, build } = setup();
      build(['a']);
      keepingFocus(root, () => build(['a']));
      expect(root.activeElement).toBeNull();
    });
  });
});

import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  bool,
  emit,
  headingLevel,
  KeyActivation,
  nullableText,
  reflect,
  text,
  titleIfTruncated,
} from '../../components/shared.js';
import { clockText, downText, periodSpoken, periodText } from '../../components/game-clock.js';

afterEach(() => {
  document.body.replaceChildren();
});

describe('headingLevel', () => {
  const level = (value: string | null, options = { fallback: 3 }): number => {
    const el = document.createElement('div');
    if (value !== null) el.setAttribute('heading-level', value);
    return headingLevel(el, options);
  };

  it('falls back for a missing, empty or non-numeric value', () => {
    expect(level(null)).toBe(3);
    expect(level('')).toBe(3);
    expect(level('abc')).toBe(3);
  });

  it('rounds and clamps to the range', () => {
    expect(level('2.4')).toBe(2);
    expect(level('0')).toBe(1);
    expect(level('9')).toBe(6);
    expect(level('1', { min: 2, max: 5, fallback: 2 } as never)).toBe(2);
  });
});

describe('titleIfTruncated', () => {
  it('sets the title only while the text is cut short', () => {
    const el = document.createElement('span');
    el.textContent = 'Chicago Bears';
    Object.defineProperty(el, 'clientWidth', { value: 50, configurable: true });
    Object.defineProperty(el, 'scrollWidth', { value: 120, configurable: true });
    titleIfTruncated(el);
    expect(el.title).toBe('Chicago Bears');
    Object.defineProperty(el, 'scrollWidth', { value: 50, configurable: true });
    titleIfTruncated(el);
    expect(el.hasAttribute('title')).toBe(false);
  });
});

describe('KeyActivation', () => {
  function setup(role: string | null, enabled = true): { el: HTMLElement; activate: () => void } {
    const el = document.createElement('div');
    if (role) el.setAttribute('role', role);
    document.body.append(el);
    const activate = vi.fn();
    new KeyActivation(el, {
      target: (): HTMLElement => el,
      enabled: (): boolean => enabled,
      activate,
    });
    return { el, activate };
  }
  const key = (el: HTMLElement, type: string, k: string): void => {
    el.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }));
  };

  it('activates on Enter', () => {
    const { el, activate } = setup('link');
    key(el, 'keydown', 'Enter');
    expect(activate).toHaveBeenCalledTimes(1);
  });

  it('presses a button on Space and activates on release', () => {
    const { el, activate } = setup('button');
    key(el, 'keydown', ' ');
    expect(el.classList).toContain('pressed');
    expect(activate).not.toHaveBeenCalled();
    key(el, 'keyup', ' ');
    expect(el.classList).not.toContain('pressed');
    expect(activate).toHaveBeenCalledTimes(1);
  });

  it('ignores Space on a link, and every key while disabled', () => {
    const link = setup('link');
    key(link.el, 'keydown', ' ');
    key(link.el, 'keyup', ' ');
    expect(link.activate).not.toHaveBeenCalled();
    const off = setup('button', false);
    key(off.el, 'keydown', 'Enter');
    expect(off.activate).not.toHaveBeenCalled();
  });
});

describe('emit', () => {
  it('bubbles, is not composed, and reports cancellation', () => {
    const el = document.createElement('div');
    document.body.append(el);
    let seen: CustomEvent<number> | null = null;
    document.body.addEventListener('pick', (e) => {
      seen = e as CustomEvent<number>;
      e.preventDefault();
    });
    expect(emit(el, 'pick', 7, { cancelable: true })).toBe(false);
    expect(seen!.detail).toBe(7);
    expect(seen!.composed).toBe(false);
    expect(emit(el, 'pick', 8)).toBe(true);
  });
});

describe('reflect', () => {
  class Reflecting extends HTMLElement {
    declare open: boolean;
    declare label: string;
    declare team: string | null;
    static {
      reflect(this, { open: bool('open'), label: text('label'), team: nullableText('team') });
    }
  }
  customElements.define('test-reflecting', Reflecting);

  it('mirrors a boolean attribute', () => {
    const el = new Reflecting();
    expect(el.open).toBe(false);
    el.open = true;
    expect(el.getAttribute('open')).toBe('');
    el.open = false;
    expect(el.hasAttribute('open')).toBe(false);
  });

  it('mirrors a string attribute, empty without it', () => {
    const el = new Reflecting();
    expect(el.label).toBe('');
    el.label = 'Bears';
    expect(el.getAttribute('label')).toBe('Bears');
  });

  it('mirrors a nullable string attribute; null removes it', () => {
    const el = new Reflecting();
    expect(el.team).toBeNull();
    el.team = 'CHI';
    expect(el.getAttribute('team')).toBe('CHI');
    el.team = null;
    expect(el.hasAttribute('team')).toBe(false);
  });
});

describe('game clock', () => {
  it('formats the clock', () => {
    expect(clockText(0)).toBe('0:00');
    expect(clockText(402)).toBe('6:42');
    expect(clockText(900)).toBe('15:00');
  });

  it('names the period, shown and spoken', () => {
    expect(periodText(1)).toBe('Q1');
    expect(periodText(4)).toBe('Q4');
    expect(periodText(5)).toBe('OT');
    expect(periodText(6)).toBe('OT2');
    expect(periodSpoken(3)).toBe('quarter 3');
    expect(periodSpoken(5)).toBe('overtime');
    expect(periodSpoken(6)).toBe('overtime 2');
  });

  it('gives the down its ordinal', () => {
    expect([1, 2, 3, 4].map(downText)).toEqual(['1st', '2nd', '3rd', '4th']);
  });
});

import { describe, it, expect } from 'vitest';
import { WACTButton } from '../../components/wact-button.js';
import { WACTEmptyState } from '../../components/wact-empty-state.js';
import { WACTIcon } from '../../components/wact-icon.js';
import { WACTList } from '../../components/wact-list.js';
import { WACTListGroup } from '../../components/wact-list-group.js';
import { WACTListItem } from '../../components/wact-list-item.js';

describe('WACTList', () => {
  let el: WACTList;

  const create = async (html = '', attrs: Record<string, string> = {}): Promise<WACTList> => {
    const list = document.createElement('wact-list') as WACTList;
    for (const [name, value] of Object.entries(attrs)) list.setAttribute(name, value);
    list.innerHTML = html;
    document.body.appendChild(list);
    await list.whenReady();
    await tick();
    return list;
  };
  const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const items = (): WACTListItem[] => Array.from(el.querySelectorAll('wact-list-item'));
  const item = (name: string): WACTListItem =>
    el.querySelector(`wact-list-item[data-name="${name}"]`) as WACTListItem;
  const row = (it: WACTListItem): HTMLElement => it.root.getElementById('row') as HTMLElement;
  const tabStops = (): string[] =>
    items()
      .filter((it) => row(it).getAttribute('tabindex') === '0')
      .map((it) => it.dataset.name ?? '');
  // happy-dom may or may not retarget document.activeElement to the host, so accept either.
  const focused = (): string | undefined => {
    const active = document.activeElement;
    return items().find((it) => active === it || active === row(it))?.dataset.name;
  };
  const press = (from: WACTListItem, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      composed: true,
      cancelable: true,
      ...init,
    });
    row(from).dispatchEvent(event);
    return event;
  };
  const focusIn = (it: WACTListItem): void => {
    row(it).focus();
    row(it).dispatchEvent(new FocusEvent('focusin', { bubbles: true, composed: true }));
  };
  const entry = (name: string, attrs = 'interactive chevron'): string =>
    `<wact-list-item ${attrs} data-name="${name}">${name}</wact-list-item>`;
  const teams = entry('Bears') + entry('Lions') + entry('Packers');

  beforeAll(() => {
    for (const C of [WACTIcon, WACTButton, WACTEmptyState, WACTListItem, WACTListGroup, WACTList]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  describe('structure', () => {
    it('should have the correct tag name and an open shadow root', async () => {
      el = await create(teams);
      expect(WACTList.tagName).toBe('wact-list');
      expect(el.root.mode).toBe('open');
    });

    it('should be a list whose items are list items', async () => {
      el = await create(teams);
      expect(el.getAttribute('role')).toBe('list');
      expect(items().every((it) => it.getAttribute('role') === 'listitem')).toBe(true);
    });

    it('should keep a role the host set', async () => {
      el = await create(teams, { role: 'none' });
      expect(el.getAttribute('role')).toBe('none');
    });

    it('should slot its rows', async () => {
      el = await create(teams);
      const slot = el.root.querySelector('slot') as HTMLSlotElement;
      expect(slot.assignedElements()).toHaveLength(3);
    });

    it('should keep role="list" when it only holds an empty state', async () => {
      el = await create('<wact-empty-state message="No previous seasons yet"></wact-empty-state>');
      expect(el.getAttribute('role')).toBe('list');
      expect(el.focusableItems).toEqual([]);
    });
  });

  describe('static list', () => {
    it('should put nothing in the Tab order', async () => {
      el = await create(entry('2024', '') + entry('2023', ''));
      expect(el.focusableItems).toEqual([]);
      expect(items().some((it) => row(it).hasAttribute('tabindex'))).toBe(false);
    });
  });

  describe('roving focus', () => {
    beforeEach(async () => {
      el = await create(teams);
    });

    it('should make the first item the only Tab stop', () => {
      expect(tabStops()).toEqual(['Bears']);
      expect(items().map((it) => row(it).getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
    });

    it('should move focus down and up with the arrow keys', () => {
      press(item('Bears'), 'ArrowDown');
      expect(focused()).toBe('Lions');
      expect(tabStops()).toEqual(['Lions']);
      press(item('Lions'), 'ArrowDown');
      expect(focused()).toBe('Packers');
      press(item('Packers'), 'ArrowUp');
      expect(focused()).toBe('Lions');
    });

    it('should stop at the ends rather than wrap', () => {
      press(item('Bears'), 'ArrowUp');
      expect(focused()).toBe('Bears');
      press(item('Packers'), 'ArrowDown');
      expect(focused()).toBe('Packers');
    });

    it('should jump to the ends with Home and End', () => {
      press(item('Bears'), 'End');
      expect(focused()).toBe('Packers');
      press(item('Packers'), 'Home');
      expect(focused()).toBe('Bears');
    });

    it('should stop the page scrolling on the keys it handles', () => {
      expect(press(item('Bears'), 'ArrowDown').defaultPrevented).toBe(true);
      expect(press(item('Lions'), 'Home').defaultPrevented).toBe(true);
    });

    it('should leave other keys and modified arrows alone', () => {
      expect(press(item('Bears'), 'a').defaultPrevented).toBe(false);
      expect(press(item('Bears'), 'Tab').defaultPrevented).toBe(false);
      expect(press(item('Bears'), 'ArrowDown', { altKey: true }).defaultPrevented).toBe(false);
      expect(press(item('Bears'), 'ArrowDown', { shiftKey: true }).defaultPrevented).toBe(false);
      expect(tabStops()).toEqual(['Bears']);
    });

    it('should let Enter reach the item, which activates it', () => {
      let activated = '';
      el.addEventListener('item-activate', (e) => {
        activated = (e.target as HTMLElement).dataset.name ?? '';
      });
      press(item('Lions'), 'Enter');
      expect(activated).toBe('Lions');
    });

    it('should make a clicked or focused item the Tab stop', () => {
      focusIn(item('Packers'));
      expect(tabStops()).toEqual(['Packers']);
    });

    it('should enter again on the item focused last', () => {
      press(item('Bears'), 'ArrowDown');
      row(item('Lions')).blur();
      expect(tabStops()).toEqual(['Lions']);
    });
  });

  describe('skipping', () => {
    it('should skip disabled and hidden items', async () => {
      el = await create(
        entry('Bears', 'interactive disabled') +
          entry('Lions') +
          entry('Vikings', 'interactive hidden') +
          entry('Packers'),
      );
      expect(el.focusableItems.map((it) => it.dataset.name)).toEqual(['Lions', 'Packers']);
      expect(tabStops()).toEqual(['Lions']);
      press(item('Lions'), 'ArrowDown');
      expect(focused()).toBe('Packers');
    });

    it('should skip static items mixed with interactive ones', async () => {
      el = await create(entry('Bears') + entry('Note', '') + entry('Lions'));
      press(item('Bears'), 'ArrowDown');
      expect(focused()).toBe('Lions');
    });

    it('should keep muted items in the order, since they still open', async () => {
      el = await create(entry('Bears') + entry('Vikings', 'interactive muted'));
      press(item('Bears'), 'ArrowDown');
      expect(focused()).toBe('Vikings');
    });

    it('should ignore the items of a nested list', async () => {
      el = await create(
        entry('Bears') + `<wact-list>${entry('Inner')}</wact-list>` + entry('Lions'),
      );
      expect(el.focusableItems.map((it) => it.dataset.name)).toEqual(['Bears', 'Lions']);
      expect(row(item('Inner')).getAttribute('tabindex')).toBe('0');
    });
  });

  describe('changes', () => {
    beforeEach(async () => {
      el = await create(teams);
    });

    it('should move the Tab stop when the current item becomes disabled', async () => {
      item('Bears').disabled = true;
      await tick();
      expect(tabStops()).toEqual(['Lions']);
    });

    it('should move the Tab stop when the current item is removed', async () => {
      press(item('Bears'), 'ArrowDown');
      item('Lions').remove();
      await tick();
      expect(tabStops()).toEqual(['Bears']);
    });

    it('should keep one Tab stop when items are added', async () => {
      el.insertAdjacentHTML('afterbegin', entry('Steelers'));
      await tick();
      expect(tabStops()).toEqual(['Bears']);
      expect(row(item('Steelers')).getAttribute('tabindex')).toBe('-1');
    });

    it('should pick up an item that becomes interactive', async () => {
      el.remove();
      el = await create(entry('Bears', ''));
      item('Bears').interactive = true;
      await tick();
      expect(tabStops()).toEqual(['Bears']);
    });
  });

  describe('grouped', () => {
    beforeEach(async () => {
      el = await create(
        '<wact-list-group label="East Conference">' +
          '<wact-button slot="action" id="add">+ Add Team</wact-button>' +
          entry('Bears') +
          entry('Lions') +
          '</wact-list-group>' +
          '<wact-list-group label="West Conference">' +
          entry('Steelers') +
          '</wact-list-group>',
      );
    });

    it('should count the items of its groups as its own', () => {
      expect(el.focusableItems.map((it) => it.dataset.name)).toEqual([
        'Bears',
        'Lions',
        'Steelers',
      ]);
      expect(tabStops()).toEqual(['Bears']);
    });

    it('should move across groups without stopping on the bars', () => {
      press(item('Lions'), 'ArrowDown');
      expect(focused()).toBe('Steelers');
      press(item('Steelers'), 'ArrowUp');
      expect(focused()).toBe('Lions');
    });

    it('should leave the group actions as ordinary Tab stops', () => {
      const add = el.querySelector('#add') as HTMLElement;
      const event = new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        bubbles: true,
        composed: true,
        cancelable: true,
      });
      add.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
      expect(focused()).toBeUndefined();
    });
  });

  describe('whenReady', () => {
    it('should resolve when connected', async () => {
      el = document.createElement('wact-list') as WACTList;
      const ready = el.whenReady();
      document.body.appendChild(el);
      await expect(ready).resolves.toBeUndefined();
    });
  });
});

import { describe, it, expect } from 'vitest';
import { WACTButton } from '../../components/wact-button.js';
import { WACTIcon } from '../../components/wact-icon.js';
import { WACTMenu, type MenuSelectDetail } from '../../components/wact-menu.js';
import { WACTMenuItem } from '../../components/wact-menu-item.js';

describe('WACTMenu', () => {
  let el: WACTMenu;
  let outside: HTMLButtonElement;

  const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const trigger = (): WACTButton => el.querySelector('[slot="trigger"]') as WACTButton;
  const popup = (): HTMLElement => el.root.getElementById('menu') as HTMLElement;
  const item = (value: string): WACTMenuItem =>
    el.querySelector(`wact-menu-item[value="${value}"]`) as WACTMenuItem;
  /** The value of the focused item, if an item of this menu has focus. */
  const focused = (): string | undefined =>
    el.items.find((it) => it === document.activeElement)?.getAttribute('value') ?? undefined;
  const triggerFocused = (): boolean => {
    const active = document.activeElement;
    const btn = trigger().root.getElementById('btn');
    return active === trigger() || active === btn;
  };
  const press = (target: HTMLElement, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      composed: true,
      cancelable: true,
      ...init,
    });
    target.dispatchEvent(event);
    return event;
  };
  const pressOnTrigger = (key: string): KeyboardEvent =>
    press(trigger().root.getElementById('btn') as HTMLElement, key);
  const clickTrigger = (): void => (trigger().root.getElementById('btn') as HTMLElement).click();
  const selections = (): (() => string[]) => {
    const values: string[] = [];
    el.addEventListener('menu-select', (e) =>
      values.push((e as CustomEvent<MenuSelectDetail>).detail.value),
    );
    return () => values;
  };
  const markup =
    '<wact-button slot="trigger" aria-label="Season actions">&#x22EF;</wact-button>' +
    '<wact-menu-item value="sim-week">Simulate Week 8…</wact-menu-item>' +
    '<wact-menu-item value="sim-season">Simulate Rest of Season…</wact-menu-item>' +
    '<hr>' +
    '<wact-menu-item value="team-stats">Team Stats</wact-menu-item>' +
    '<wact-menu-item value="settings">Season Settings</wact-menu-item>';
  const create = async (html = markup, attrs: Record<string, string> = {}): Promise<WACTMenu> => {
    const menu = document.createElement('wact-menu') as WACTMenu;
    for (const [name, value] of Object.entries(attrs)) menu.setAttribute(name, value);
    menu.innerHTML = html;
    document.body.appendChild(menu);
    await menu.whenReady();
    await tick();
    return menu;
  };

  beforeAll(() => {
    for (const C of [WACTIcon, WACTButton, WACTMenuItem, WACTMenu]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  beforeEach(() => {
    outside = document.createElement('button');
    outside.textContent = 'Elsewhere';
    document.body.appendChild(outside);
  });

  afterEach(() => {
    el?.remove();
    outside.remove();
  });

  describe('closed', () => {
    beforeEach(async () => {
      el = await create();
    });

    it('should have the correct tag name and an open shadow root', () => {
      expect(WACTMenu.tagName).toBe('wact-menu');
      expect(el.root.mode).toBe('open');
    });

    it('should start closed', () => {
      expect(el.open).toBe(false);
      expect(el.hasAttribute('open')).toBe(false);
    });

    it('should mark the trigger as opening a menu, collapsed', () => {
      expect(trigger().getAttribute('aria-haspopup')).toBe('menu');
      expect(trigger().getAttribute('aria-expanded')).toBe('false');
    });

    it('should forward the popup state to the inner button of a wact-button trigger', () => {
      const btn = trigger().root.getElementById('btn') as HTMLElement;
      expect(btn.getAttribute('aria-haspopup')).toBe('menu');
      expect(btn.getAttribute('aria-expanded')).toBe('false');
    });

    it('should be a menu named by its trigger', () => {
      expect(popup().getAttribute('role')).toBe('menu');
      expect(popup().getAttribute('aria-label')).toBe('Season actions');
    });

    it('should make a slotted hr a separator', () => {
      expect(el.querySelector('hr')!.getAttribute('role')).toBe('separator');
    });

    it('should list its items in order', () => {
      expect(el.items.map((it) => it.value)).toEqual([
        'sim-week',
        'sim-season',
        'team-stats',
        'settings',
      ]);
    });
  });

  describe('opening', () => {
    beforeEach(async () => {
      el = await create();
    });

    it('should open on a trigger click and focus the first item', () => {
      clickTrigger();
      expect(el.open).toBe(true);
      expect(trigger().getAttribute('aria-expanded')).toBe('true');
      expect(focused()).toBe('sim-week');
    });

    it('should close on a second trigger click', () => {
      clickTrigger();
      clickTrigger();
      expect(el.open).toBe(false);
      expect(trigger().getAttribute('aria-expanded')).toBe('false');
    });

    it('should open on ArrowDown on the trigger, focusing the first item', () => {
      expect(pressOnTrigger('ArrowDown').defaultPrevented).toBe(true);
      expect(el.open).toBe(true);
      expect(focused()).toBe('sim-week');
    });

    it('should open on ArrowUp on the trigger, focusing the last item', () => {
      pressOnTrigger('ArrowUp');
      expect(el.open).toBe(true);
      expect(focused()).toBe('settings');
    });

    it('should open from show() and the open attribute', () => {
      el.show();
      expect(focused()).toBe('sim-week');
      el.open = false;
      el.setAttribute('open', '');
      expect(focused()).toBe('sim-week');
    });

    it('should skip a disabled first item', async () => {
      item('sim-week').disabled = true;
      clickTrigger();
      expect(focused()).toBe('sim-season');
    });

    it('should focus the popup when no item is enabled, so Escape still works', async () => {
      for (const it of el.items) it.disabled = true;
      clickTrigger();
      expect(document.activeElement === el || el.root.activeElement === popup()).toBe(true);
      press(popup(), 'Escape');
      expect(el.open).toBe(false);
    });

    it('should not open from a disabled trigger', () => {
      trigger().disabled = true;
      trigger().click();
      pressOnTrigger('ArrowDown');
      expect(el.open).toBe(false);
    });
  });

  describe('keyboard inside', () => {
    beforeEach(async () => {
      el = await create();
      clickTrigger();
    });

    it('should move with the arrow keys, wrapping at the ends', () => {
      press(item('sim-week'), 'ArrowDown');
      expect(focused()).toBe('sim-season');
      press(item('sim-season'), 'ArrowDown');
      expect(focused()).toBe('team-stats');
      press(item('team-stats'), 'ArrowDown');
      press(item('settings'), 'ArrowDown');
      expect(focused()).toBe('sim-week');
      press(item('sim-week'), 'ArrowUp');
      expect(focused()).toBe('settings');
    });

    it('should jump to the ends with Home and End', () => {
      press(item('sim-week'), 'End');
      expect(focused()).toBe('settings');
      press(item('settings'), 'Home');
      expect(focused()).toBe('sim-week');
    });

    it('should stop the page scrolling on the keys it handles', () => {
      expect(press(item('sim-week'), 'ArrowDown').defaultPrevented).toBe(true);
    });

    it('should skip disabled items', () => {
      item('sim-season').disabled = true;
      press(item('sim-week'), 'ArrowDown');
      expect(focused()).toBe('team-stats');
    });

    it('should jump to the next item starting with a typed letter, wrapping', () => {
      press(item('sim-week'), 's');
      expect(focused()).toBe('sim-season');
      press(item('sim-season'), 'S');
      expect(focused()).toBe('settings');
      press(item('settings'), 's');
      expect(focused()).toBe('sim-week');
      press(item('sim-week'), 't');
      expect(focused()).toBe('team-stats');
    });

    it('should ignore a letter no item starts with', () => {
      const event = press(item('sim-week'), 'z');
      expect(event.defaultPrevented).toBe(false);
      expect(focused()).toBe('sim-week');
    });

    it('should close on Escape and return focus to the trigger', () => {
      expect(press(item('sim-season'), 'Escape').defaultPrevented).toBe(true);
      expect(el.open).toBe(false);
      expect(triggerFocused()).toBe(true);
    });

    it('should close on Tab and return focus to the trigger', () => {
      press(item('sim-week'), 'Tab');
      expect(el.open).toBe(false);
      expect(triggerFocused()).toBe(true);
    });
  });

  describe('choosing', () => {
    beforeEach(async () => {
      el = await create();
      clickTrigger();
    });

    it('should fire menu-select with the value, close and return focus on click', () => {
      const values = selections();
      item('team-stats').click();
      expect(values()).toEqual(['team-stats']);
      expect(el.open).toBe(false);
      expect(triggerFocused()).toBe(true);
    });

    it('should choose with Enter', () => {
      const values = selections();
      press(item('sim-week'), 'ArrowDown');
      press(item('sim-season'), 'Enter');
      expect(values()).toEqual(['sim-season']);
    });

    it('should bubble menu-select without crossing shadow roots, and keep the item event in', () => {
      let select: Event | null = null;
      let itemEvent = false;
      document.body.addEventListener('menu-select', (e) => (select = e));
      document.body.addEventListener('menu-item-activate', () => (itemEvent = true));
      item('settings').click();
      expect(select!.bubbles).toBe(true);
      expect(select!.composed).toBe(false);
      expect(itemEvent).toBe(false);
    });

    it('should not choose a disabled item', () => {
      const values = selections();
      item('settings').disabled = true;
      item('settings').click();
      expect(values()).toEqual([]);
      expect(el.open).toBe(true);
    });
  });

  describe('outside click', () => {
    beforeEach(async () => {
      el = await create();
      clickTrigger();
    });

    const pointerDown = (target: Element): void => {
      target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    };

    it('should close on a click outside', () => {
      pointerDown(document.body);
      expect(el.open).toBe(false);
    });

    it('should return focus to the trigger when the click focused nothing', async () => {
      pointerDown(document.body);
      (document.activeElement as HTMLElement | null)?.blur();
      await tick();
      expect(triggerFocused()).toBe(true);
    });

    it('should leave focus where the click put it', async () => {
      pointerDown(outside);
      outside.focus();
      await tick();
      expect(document.activeElement).toBe(outside);
    });

    it('should stay open for a click inside', () => {
      pointerDown(item('sim-season'));
      expect(el.open).toBe(true);
    });

    it('should stop listening once closed', () => {
      press(item('sim-week'), 'Escape');
      outside.focus();
      pointerDown(document.body);
      expect(document.activeElement).toBe(outside);
    });
  });

  describe('placement', () => {
    const rect = (r: Partial<DOMRect>): DOMRect =>
      ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0, ...r }) as DOMRect;

    beforeEach(async () => {
      el = await create();
    });

    it('should open below and right-aligned by default', () => {
      clickTrigger();
      expect(popup().classList.contains('up')).toBe(false);
      expect(popup().classList.contains('start')).toBe(false);
    });

    it('should flip above when there is no room below', () => {
      const anchor = el.root.getElementById('trigger') as HTMLElement;
      anchor.getBoundingClientRect = (): DOMRect =>
        rect({ top: window.innerHeight - 40, bottom: window.innerHeight - 10, right: 500 });
      popup().getBoundingClientRect = (): DOMRect => rect({ height: 200, width: 200 });
      clickTrigger();
      expect(popup().classList.contains('up')).toBe(true);
    });

    it('should align to the left edge when it would leave the viewport on the left', () => {
      const anchor = el.root.getElementById('trigger') as HTMLElement;
      anchor.getBoundingClientRect = (): DOMRect => rect({ top: 10, bottom: 40, right: 60 });
      popup().getBoundingClientRect = (): DOMRect => rect({ height: 100, width: 200 });
      clickTrigger();
      expect(popup().classList.contains('start')).toBe(true);
    });
  });

  describe('trigger label', () => {
    it('should fall back to the trigger text', async () => {
      el = await create('<button slot="trigger">Actions</button>');
      expect(popup().getAttribute('aria-label')).toBe('Actions');
      expect(el.trigger!.getAttribute('aria-haspopup')).toBe('menu');
    });
  });

  describe('whenReady', () => {
    it('should resolve when connected', async () => {
      el = document.createElement('wact-menu') as WACTMenu;
      const ready = el.whenReady();
      document.body.appendChild(el);
      await expect(ready).resolves.toBeUndefined();
    });
  });
});

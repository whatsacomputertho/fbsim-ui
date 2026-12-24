import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { WACTTab } from '../../components/wact-tab.js';
import { WACTTabs, type TabChangeDetail } from '../../components/wact-tabs.js';

describe('WACTTabs', () => {
  let el: WACTTabs;
  let extra: HTMLElement | null = null;

  const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const stats =
    '<wact-tab value="passing">Passing</wact-tab>' +
    '<wact-tab value="rushing">Rushing</wact-tab>' +
    '<wact-tab value="receiving">Receiving</wact-tab>';
  const create = async (
    html = stats,
    attrs: Record<string, string> = { 'aria-label': 'Stat category' },
  ): Promise<WACTTabs> => {
    const tabs = document.createElement('wact-tabs') as WACTTabs;
    for (const [name, value] of Object.entries(attrs)) tabs.setAttribute(name, value);
    tabs.innerHTML = html;
    document.body.appendChild(tabs);
    await tabs.whenReady();
    await tick();
    return tabs;
  };
  const tab = (value: string): WACTTab => el.querySelector(`wact-tab[value="${value}"]`) as WACTTab;
  const focused = (): string | null =>
    el.tabs.find((t) => t === document.activeElement)?.getAttribute('value') ?? null;
  const press = (target: Element, key: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    target.dispatchEvent(event);
    return event;
  };
  const record = (): (() => TabChangeDetail[]) => {
    const details: TabChangeDetail[] = [];
    el.addEventListener('tab-change', (e) =>
      details.push((e as CustomEvent<TabChangeDetail>).detail),
    );
    return () => details;
  };
  const tabStops = (): string[] =>
    el.tabs.filter((t) => t.getAttribute('tabindex') === '0').map((t) => t.value);

  beforeAll(() => {
    for (const C of [WACTTab, WACTTabs]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  afterEach(() => {
    el?.remove();
    extra?.remove();
    extra = null;
  });

  describe('semantics', () => {
    it('should be a tablist of tabs', async () => {
      el = await create();
      expect(el.getAttribute('role')).toBe('tablist');
      expect(el.getAttribute('aria-label')).toBe('Stat category');
      expect(el.tabs.map((t) => t.getAttribute('role'))).toEqual(['tab', 'tab', 'tab']);
    });

    it('should keep a role the author set', async () => {
      el = await create(stats, { role: 'radiogroup' });
      expect(el.getAttribute('role')).toBe('radiogroup');
    });

    it('should list only its own tab children', async () => {
      el = await create(stats + '<span>not a tab</span>');
      expect(el.tabs.map((t) => t.value)).toEqual(['passing', 'rushing', 'receiving']);
    });

    it('should hold only a slot in its shadow root', async () => {
      el = await create();
      expect(Array.from(el.root.children).map((c) => c.localName)).toEqual(['style', 'slot']);
    });
  });

  describe('selection', () => {
    it('should select the first tab by default', async () => {
      el = await create();
      expect(el.selected).toBe('passing');
      expect(el.selectedTab).toBe(tab('passing'));
      expect(tab('passing').selected).toBe(true);
      expect(tab('passing').getAttribute('aria-selected')).toBe('true');
      expect(tab('rushing').getAttribute('aria-selected')).toBe('false');
    });

    it('should select the tab named by selected', async () => {
      el = await create(stats, { selected: 'rushing' });
      expect(el.selected).toBe('rushing');
      expect(el.tabs.filter((t) => t.selected).map((t) => t.value)).toEqual(['rushing']);
    });

    it('should honour a tab marked selected when selected is not set', async () => {
      el = await create(
        '<wact-tab value="league">League</wact-tab>' +
          '<wact-tab value="division" selected>Division</wact-tab>',
      );
      expect(el.selected).toBe('division');
    });

    it('should fall back to the first tab when selected matches nothing', async () => {
      el = await create(stats, { selected: 'kicking' });
      expect(el.selected).toBe('passing');
    });

    it('should use the text as the value when a tab has no value', async () => {
      el = await create('<wact-tab>League</wact-tab><wact-tab>Conference</wact-tab>', {
        selected: 'Conference',
      });
      expect(el.selected).toBe('Conference');
    });

    it('should move the selection when selected is set, without an event', async () => {
      el = await create();
      const changes = record();
      el.selected = 'receiving';
      expect(el.getAttribute('selected')).toBe('receiving');
      expect(tab('receiving').selected).toBe(true);
      expect(tab('passing').selected).toBe(false);
      expect(changes()).toEqual([]);
    });

    it('should report no selection when it has no tabs', async () => {
      el = await create('');
      expect(el.selected).toBe('');
      expect(el.selectedTab).toBeNull();
    });

    it('should skip hidden tabs', async () => {
      el = await create(
        '<wact-tab value="passing" hidden>Passing</wact-tab>' +
          '<wact-tab value="rushing">Rushing</wact-tab>',
      );
      expect(el.selected).toBe('rushing');
    });
  });

  describe('tab stop', () => {
    it('should make only the selected tab a tab stop', async () => {
      el = await create(stats, { selected: 'rushing' });
      expect(tabStops()).toEqual(['rushing']);
    });

    it('should move the tab stop with the selection', async () => {
      el = await create();
      el.selected = 'receiving';
      expect(tabStops()).toEqual(['receiving']);
    });

    it('should focus the selected tab from focus()', async () => {
      el = await create(stats, { selected: 'rushing' });
      el.focus();
      expect(focused()).toBe('rushing');
    });
  });

  describe('pointer', () => {
    it('should select a clicked tab and fire tab-change', async () => {
      el = await create();
      const changes = record();
      tab('rushing').click();
      expect(el.selected).toBe('rushing');
      expect(el.getAttribute('selected')).toBe('rushing');
      expect(changes()).toEqual([{ value: 'rushing' }]);
    });

    it('should not fire when the selected tab is clicked again', async () => {
      el = await create();
      const changes = record();
      tab('passing').click();
      expect(changes()).toEqual([]);
    });

    it('should select a tab when its label is clicked', async () => {
      el = await create(
        '<wact-tab value="passing">Passing</wact-tab><wact-tab value="rushing"><b>Rushing</b></wact-tab>',
      );
      (tab('rushing').querySelector('b') as HTMLElement).click();
      expect(el.selected).toBe('rushing');
    });

    it('should fire an event that bubbles but is not composed', async () => {
      el = await create();
      let event: CustomEvent | null = null;
      document.body.addEventListener('tab-change', (e) => (event = e as CustomEvent), {
        once: true,
      });
      tab('rushing').click();
      expect(event).not.toBeNull();
      expect(event!.bubbles).toBe(true);
      expect(event!.composed).toBe(false);
    });
  });

  describe('keyboard (manual activation)', () => {
    it('should move focus with the arrow keys, wrapping, without selecting', async () => {
      el = await create();
      const changes = record();
      tab('passing').focus();
      press(tab('passing'), 'ArrowRight');
      expect(focused()).toBe('rushing');
      press(tab('rushing'), 'ArrowRight');
      press(tab('receiving'), 'ArrowRight');
      expect(focused()).toBe('passing');
      press(tab('passing'), 'ArrowLeft');
      expect(focused()).toBe('receiving');
      expect(el.selected).toBe('passing');
      expect(changes()).toEqual([]);
    });

    it('should keep the tab stop on the selected tab while focus moves', async () => {
      el = await create();
      tab('passing').focus();
      press(tab('passing'), 'ArrowRight');
      expect(tabStops()).toEqual(['passing']);
    });

    it('should jump to the ends with Home and End', async () => {
      el = await create(stats, { selected: 'rushing' });
      tab('rushing').focus();
      press(tab('rushing'), 'End');
      expect(focused()).toBe('receiving');
      press(tab('receiving'), 'Home');
      expect(focused()).toBe('passing');
    });

    it('should select the focused tab with Enter or Space', async () => {
      el = await create();
      const changes = record();
      tab('passing').focus();
      press(tab('passing'), 'ArrowRight');
      press(tab('rushing'), 'Enter');
      expect(el.selected).toBe('rushing');
      press(tab('rushing'), 'ArrowRight');
      const space = press(tab('receiving'), ' ');
      expect(space.defaultPrevented).toBe(true);
      expect(el.selected).toBe('receiving');
      expect(changes()).toEqual([{ value: 'rushing' }, { value: 'receiving' }]);
    });

    it('should prevent the default action of the keys it handles only', async () => {
      el = await create();
      tab('passing').focus();
      expect(press(tab('passing'), 'ArrowRight').defaultPrevented).toBe(true);
      expect(press(tab('rushing'), 'ArrowDown').defaultPrevented).toBe(false);
      expect(press(tab('rushing'), 'Tab').defaultPrevented).toBe(false);
    });

    it('should skip hidden tabs', async () => {
      el = await create(stats);
      tab('rushing').hidden = true;
      await tick();
      tab('passing').focus();
      press(tab('passing'), 'ArrowRight');
      expect(focused()).toBe('receiving');
    });

    it('should reverse the arrow keys right to left', async () => {
      el = await create(stats, { dir: 'rtl' });
      el.style.direction = 'rtl';
      tab('passing').focus();
      press(tab('passing'), 'ArrowLeft');
      expect(focused()).toBe('rushing');
    });
  });

  describe('keyboard (automatic activation)', () => {
    it('should select as focus moves', async () => {
      el = await create(stats, { activation: 'automatic' });
      const changes = record();
      tab('passing').focus();
      press(tab('passing'), 'ArrowRight');
      expect(focused()).toBe('rushing');
      expect(el.selected).toBe('rushing');
      expect(tabStops()).toEqual(['rushing']);
      press(tab('rushing'), 'End');
      expect(changes()).toEqual([{ value: 'rushing' }, { value: 'receiving' }]);
    });

    it('should default to manual activation', async () => {
      el = await create();
      expect(el.activation).toBe('manual');
      el.activation = 'automatic';
      expect(el.getAttribute('activation')).toBe('automatic');
    });
  });

  describe('panels', () => {
    const withPanels = async (attrs: Record<string, string> = {}): Promise<WACTTabs> => {
      extra = document.createElement('div');
      extra.innerHTML =
        '<div id="p-passing">Passing stats</div>' +
        '<div id="p-rushing">Rushing stats</div>' +
        '<div id="p-receiving">Receiving stats</div>';
      document.body.appendChild(extra);
      return create(
        '<wact-tab value="passing" controls="p-passing">Passing</wact-tab>' +
          '<wact-tab value="rushing" controls="p-rushing">Rushing</wact-tab>' +
          '<wact-tab value="receiving" controls="p-receiving">Receiving</wact-tab>',
        { 'aria-label': 'Stat category', ...attrs },
      );
    };
    const panel = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;

    it('should point each tab at its panel', async () => {
      el = await withPanels();
      expect(tab('passing').getAttribute('aria-controls')).toBe('p-passing');
    });

    it('should make panels tabpanels named by their tab', async () => {
      el = await withPanels();
      expect(panel('p-passing').getAttribute('role')).toBe('tabpanel');
      expect(panel('p-passing').getAttribute('aria-labelledby')).toBe(tab('passing').id);
    });

    it('should show only the selected tab panel', async () => {
      el = await withPanels({ selected: 'rushing' });
      expect(panel('p-passing').hidden).toBe(true);
      expect(panel('p-rushing').hidden).toBe(false);
      expect(panel('p-receiving').hidden).toBe(true);
    });

    it('should switch panels when the selection changes', async () => {
      el = await withPanels();
      tab('receiving').click();
      expect(panel('p-passing').hidden).toBe(true);
      expect(panel('p-receiving').hidden).toBe(false);
      expect(panel('p-receiving').getAttribute('aria-labelledby')).toBe(tab('receiving').id);
    });

    it('should keep one panel shared by every tab visible and named by the selected tab', async () => {
      extra = document.createElement('div');
      extra.id = 'standings';
      document.body.appendChild(extra);
      el = await create(
        '<wact-tab value="league" controls="standings">League</wact-tab>' +
          '<wact-tab value="division" controls="standings">Division</wact-tab>',
      );
      tab('division').click();
      expect(extra.hidden).toBe(false);
      expect(extra.getAttribute('aria-labelledby')).toBe(tab('division').id);
    });

    it('should leave the page alone when tabs control nothing', async () => {
      extra = document.createElement('div');
      extra.id = 'p-passing';
      document.body.appendChild(extra);
      el = await create();
      expect(extra.hasAttribute('role')).toBe(false);
      expect(extra.hidden).toBe(false);
    });
  });

  describe('changes', () => {
    it('should pick up added tabs', async () => {
      el = await create(stats, { selected: 'kicking' });
      const kicking = document.createElement('wact-tab');
      kicking.setAttribute('value', 'kicking');
      kicking.textContent = 'Kicking';
      el.append(kicking);
      await tick();
      expect(el.selected).toBe('kicking');
      expect(tabStops()).toEqual(['kicking']);
      expect(tab('passing').selected).toBe(false);
    });

    it('should move the selection when the selected tab is removed', async () => {
      el = await create(stats, { selected: 'rushing' });
      tab('rushing').remove();
      await tick();
      expect(el.selected).toBe('passing');
      expect(tabStops()).toEqual(['passing']);
    });

    it('should follow a changed value', async () => {
      el = await create(stats, { selected: 'pass' });
      tab('passing').setAttribute('value', 'pass');
      await tick();
      expect(el.selectedTab?.textContent).toBe('Passing');
    });
  });
});

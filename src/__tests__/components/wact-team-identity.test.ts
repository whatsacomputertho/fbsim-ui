import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { FootballTeam } from '@whatsacomputertho/fbsim-core/web';
import { WACTTeamIdentity } from '../../components/wact-team-identity.js';
import { WACTTeamMark } from '../../components/wact-team-mark.js';

// The parent fills the attributes from fbsim-core's team.
const TEAM = FootballTeam.fromOveralls('Bears', 'CHI', 70, 60);
const NAME = TEAM.name;
const SHORT_NAME = TEAM.shortName;
TEAM.free();

const LOGO = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg"/%3E';

describe('WACTTeamIdentity', () => {
  let el: WACTTeamIdentity;

  beforeAll(() => {
    for (const C of [WACTTeamMark, WACTTeamIdentity]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  const create = async (attrs: Record<string, string> = {}): Promise<WACTTeamIdentity> => {
    el = document.createElement('wact-team-identity') as WACTTeamIdentity;
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    document.body.appendChild(el);
    await el.whenReady();
    return el;
  };

  const part = (id: string): HTMLElement => el.root.getElementById(id) as HTMLElement;

  /** Gives the name element the widths a browser would measure. */
  const setWidths = (scroll: number, client: number): HTMLElement => {
    const name = part('name');
    Object.defineProperty(name, 'scrollWidth', { configurable: true, value: scroll });
    Object.defineProperty(name, 'clientWidth', { configurable: true, value: client });
    return name;
  };

  it('should have the correct tag name', () => {
    expect(WACTTeamIdentity.tagName).toBe('wact-team-identity');
  });

  describe('name', () => {
    it('shows the name', async () => {
      await create({ name: NAME });
      expect(part('name').textContent).toBe('Bears');
    });

    it('updates when the name changes', async () => {
      await create({ name: NAME });
      el.name = 'The Extraordinarily Long Team Name Club';
      expect(part('name').textContent).toBe('The Extraordinarily Long Team Name Club');
    });

    it('shows the full name as a tooltip only while it is cut short', async () => {
      await create({ name: NAME, conference: 'East' });
      expect(part('name').hasAttribute('title')).toBe(false);
      setWidths(300, 100);
      el.meta = '6-2-0'; // forces a render
      expect(part('name').title).toBe('Bears (East)');
      setWidths(80, 100);
      el.meta = null;
      expect(part('name').hasAttribute('title')).toBe(false);
    });
  });

  describe('conference', () => {
    it('adds a tag after the name', async () => {
      await create({ name: NAME, conference: 'East' });
      expect(part('tag').hidden).toBe(false);
      expect(part('name').textContent).toBe('Bears (East)');
    });

    it('has no tag without a conference', async () => {
      await create({ name: NAME, conference: '  ' });
      expect(part('tag').hidden).toBe(true);
      expect(part('name').textContent).toBe('Bears');
    });
  });

  describe('meta line', () => {
    it('is hidden with neither abbreviation nor meta', async () => {
      await create({ name: NAME });
      expect(part('meta').hidden).toBe(true);
    });

    it('shows the meta', async () => {
      await create({ name: NAME, meta: 'East · North' });
      expect(part('meta').hidden).toBe(false);
      expect(part('meta').textContent).toBe('East · North');
    });

    it('puts the abbreviation first', async () => {
      await create({ name: NAME, abbreviation: SHORT_NAME, meta: '6-2-0' });
      expect(part('meta').textContent).toBe('CHI · 6-2-0');
      el.meta = null;
      expect(part('meta').textContent).toBe('CHI');
      el.abbreviation = null;
      expect(part('meta').hidden).toBe(true);
    });
  });

  describe('mark', () => {
    it('is a wact-team-mark, hidden from screen readers', async () => {
      await create({ name: NAME });
      expect(part('mark').localName).toBe('wact-team-mark');
      expect(part('mark').getAttribute('aria-hidden')).toBe('true');
    });

    it('passes on the logo and color, and follows their changes', async () => {
      await create({ name: NAME, logo: LOGO, color: '#1f4e79' });
      expect(part('mark').getAttribute('logo')).toBe(LOGO);
      expect(part('mark').getAttribute('color')).toBe('#1f4e79');
      el.logo = null;
      el.color = 'red';
      expect(part('mark').hasAttribute('logo')).toBe(false);
      expect(part('mark').getAttribute('color')).toBe('red');
    });
  });

  describe('size', () => {
    it('defaults to md and keeps only known sizes', async () => {
      await create({ name: NAME });
      expect(el.size).toBe('md');
      el.size = 'lg';
      expect(el.getAttribute('size')).toBe('lg');
      expect(el.size).toBe('lg');
      el.setAttribute('size', 'xl');
      expect(el.size).toBe('md');
    });
  });

  describe('properties', () => {
    it('reflect to attributes, and null removes them', async () => {
      await create();
      el.logo = LOGO;
      el.color = 'red';
      el.conference = 'East';
      expect(el.getAttribute('logo')).toBe(LOGO);
      expect(el.getAttribute('color')).toBe('red');
      expect(el.getAttribute('conference')).toBe('East');
      el.logo = null;
      el.color = null;
      el.conference = null;
      expect(el.hasAttribute('logo')).toBe(false);
      expect(el.hasAttribute('color')).toBe(false);
      expect(el.hasAttribute('conference')).toBe(false);
    });

    it('renders attributes set before it is connected', async () => {
      el = document.createElement('wact-team-identity') as WACTTeamIdentity;
      el.name = NAME;
      el.meta = '2025 Champion';
      document.body.appendChild(el);
      await el.whenReady();
      expect(part('name').textContent).toBe('Bears');
      expect(part('meta').textContent).toBe('2025 Champion');
    });
  });

  describe('cleanup', () => {
    it('watches the name only while connected', async () => {
      const observe = vi.fn();
      const disconnect = vi.fn();
      const original = globalThis.ResizeObserver;
      globalThis.ResizeObserver = class {
        observe = observe;
        unobserve(): void {}
        disconnect = disconnect;
      } as unknown as typeof ResizeObserver;
      try {
        await create({ name: NAME });
        expect(observe).toHaveBeenCalledWith(part('name'));
        el.remove();
        expect(disconnect).toHaveBeenCalled();
      } finally {
        globalThis.ResizeObserver = original;
      }
    });
  });
});

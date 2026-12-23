import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { FootballTeam } from '@whatsacomputertho/fbsim-core/web';
import { WACTTeamIdentity } from '../../components/wact-team-identity.js';

// The parent fills the attributes from fbsim-core's team.
const TEAM = FootballTeam.fromOveralls('Bears', 'CHI', 70, 60);
const NAME = TEAM.name;
const SHORT_NAME = TEAM.shortName;
TEAM.free();

const LOGO = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg"/%3E';

describe('WACTTeamIdentity', () => {
  let el: WACTTeamIdentity;

  beforeAll(() => {
    if (!customElements.get(WACTTeamIdentity.tagName)) {
      customElements.define(WACTTeamIdentity.tagName, WACTTeamIdentity);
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
  const logo = (): HTMLImageElement => part('logo') as HTMLImageElement;

  it('should have the correct tag name', () => {
    expect(WACTTeamIdentity.tagName).toBe('wact-team-identity');
  });

  describe('name', () => {
    it('shows the name, with the full name as its title', async () => {
      await create({ name: NAME });
      expect(part('name').textContent).toBe('Bears');
      expect(part('name').title).toBe('Bears');
    });

    it('updates when the name changes', async () => {
      await create({ name: NAME });
      el.name = 'The Extraordinarily Long Team Name Club';
      expect(part('name').textContent).toBe('The Extraordinarily Long Team Name Club');
      expect(part('name').title).toBe('The Extraordinarily Long Team Name Club');
    });

    it('has no title without a name', async () => {
      await create();
      expect(part('name').hasAttribute('title')).toBe(false);
    });
  });

  describe('conference', () => {
    it('adds a tag after the name, in the text and the title', async () => {
      await create({ name: NAME, conference: 'East' });
      expect(part('tag').hidden).toBe(false);
      expect(part('name').textContent).toBe('Bears (East)');
      expect(part('name').title).toBe('Bears (East)');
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
    it('is hidden from screen readers', async () => {
      await create({ name: NAME, logo: LOGO });
      expect(part('mark').getAttribute('aria-hidden')).toBe('true');
      expect(logo().alt).toBe('');
    });

    it('shows the logo', async () => {
      await create({ name: NAME, logo: LOGO, color: '#1f4e79' });
      expect(logo().hidden).toBe(false);
      expect(logo().getAttribute('src')).toBe(LOGO);
      expect(part('swatch').hidden).toBe(true);
    });

    it('shows the color in a circle without a logo', async () => {
      await create({ name: NAME, color: 'rgb(46, 107, 48)' });
      expect(logo().hidden).toBe(true);
      expect(logo().hasAttribute('src')).toBe(false);
      expect(part('swatch').hidden).toBe(false);
      expect(part('swatch').style.backgroundColor).toBe('rgb(46, 107, 48)');
    });

    it('is an empty ring with neither, or with a value that is not a color', async () => {
      await create({ name: 'Team 0' });
      expect(part('swatch').hidden).toBe(false);
      expect(part('swatch').style.backgroundColor).toBe('');
      el.color = 'not-a-color';
      expect(part('swatch').style.backgroundColor).toBe('');
    });

    it('falls back to the color when the logo fails, until the logo changes', async () => {
      await create({ name: NAME, logo: '/missing.png', color: 'red' });
      logo().dispatchEvent(new Event('error'));
      expect(logo().hidden).toBe(true);
      expect(part('swatch').style.backgroundColor).toBe('red');
      el.meta = '6-2-0';
      expect(logo().hidden).toBe(true);
      el.logo = LOGO;
      expect(logo().hidden).toBe(false);
      expect(logo().getAttribute('src')).toBe(LOGO);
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
});

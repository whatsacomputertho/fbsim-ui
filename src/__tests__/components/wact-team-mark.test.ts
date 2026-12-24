import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { WACTTeamMark, applyMark, createMark } from '../../components/wact-team-mark.js';

// A broken logo is remembered for the whole page, so each test uses its own URLs.
const LOGO = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg"/%3E';

describe('WACTTeamMark', () => {
  const made: HTMLElement[] = [];

  beforeAll(() => {
    if (!customElements.get(WACTTeamMark.tagName)) {
      customElements.define(WACTTeamMark.tagName, WACTTeamMark);
    }
  });

  afterEach(() => {
    for (const el of made.splice(0)) el.remove();
  });

  const create = async (attrs: Record<string, string> = {}): Promise<WACTTeamMark> => {
    const el = document.createElement('wact-team-mark') as WACTTeamMark;
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    document.body.appendChild(el);
    made.push(el);
    await el.whenReady();
    return el;
  };

  const logo = (el: WACTTeamMark): HTMLImageElement =>
    el.root.getElementById('logo') as HTMLImageElement;
  const swatch = (el: WACTTeamMark): HTMLElement => el.root.getElementById('swatch') as HTMLElement;

  it('shows the color, not the logo, for a logo that is not an image address', async () => {
    const el = await create({ logo: 'javascript:alert(1)', color: '#123456' });
    expect(el.showsLogo).toBe(false);
    expect(logo(el).hasAttribute('src')).toBe(false);
    expect(swatch(el).style.backgroundColor).not.toBe('');
  });

  it('should have the correct tag name', () => {
    expect(WACTTeamMark.tagName).toBe('wact-team-mark');
  });

  it('is hidden from screen readers, its logo decorative', async () => {
    const el = await create({ logo: LOGO });
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(logo(el).alt).toBe('');
  });

  it('shows the logo, and no circle', async () => {
    const el = await create({ logo: LOGO, color: '#1f4e79' });
    expect(logo(el).hidden).toBe(false);
    expect(logo(el).getAttribute('src')).toBe(LOGO);
    expect(swatch(el).hidden).toBe(true);
    expect(el.showsLogo).toBe(true);
  });

  it('shows the color in a circle without a logo', async () => {
    const el = await create({ color: 'rgb(46, 107, 48)' });
    expect(logo(el).hidden).toBe(true);
    expect(logo(el).hasAttribute('src')).toBe(false);
    expect(swatch(el).hidden).toBe(false);
    expect(swatch(el).style.backgroundColor).toBe('rgb(46, 107, 48)');
  });

  it('is an empty ring with neither, or with a value that is not a color', async () => {
    const el = await create();
    expect(swatch(el).hidden).toBe(false);
    expect(swatch(el).style.backgroundColor).toBe('');
    el.color = 'not-a-color';
    expect(swatch(el).style.backgroundColor).toBe('');
  });

  it('falls back to the color when the logo fails, and shows a new logo', async () => {
    const el = await create({ logo: '/missing-a.png', color: 'red' });
    logo(el).dispatchEvent(new Event('error'));
    expect(logo(el).hidden).toBe(true);
    expect(swatch(el).style.backgroundColor).toBe('red');
    el.logo = LOGO;
    expect(logo(el).hidden).toBe(false);
    expect(logo(el).getAttribute('src')).toBe(LOGO);
  });

  it('remembers a broken logo for every mark, so a rebuilt row does not try it again', async () => {
    const first = await create({ logo: '/missing-b.png', color: 'blue' });
    logo(first).dispatchEvent(new Event('error'));
    const second = await create({ logo: '/missing-b.png', color: 'blue' });
    expect(logo(second).hidden).toBe(true);
    expect(logo(second).hasAttribute('src')).toBe(false);
    expect(swatch(second).style.backgroundColor).toBe('blue');
  });

  it('trims values and removes empty ones through its properties', async () => {
    const el = await create();
    el.logo = `  ${LOGO}  `;
    expect(el.getAttribute('logo')).toBe(LOGO);
    el.logo = '   ';
    expect(el.hasAttribute('logo')).toBe(false);
    el.color = null;
    expect(el.hasAttribute('color')).toBe(false);
  });

  describe('helpers', () => {
    it('createMark makes a mark from a TeamMark', () => {
      const el = createMark({ logo: LOGO, color: ' red ' });
      expect(el.localName).toBe('wact-team-mark');
      expect(el.getAttribute('logo')).toBe(LOGO);
      expect(el.getAttribute('color')).toBe('red');
    });

    it('applyMark sets and clears the attributes, defined or not', () => {
      const el = document.createElement('span');
      applyMark(el, { color: 'red' });
      expect(el.getAttribute('color')).toBe('red');
      applyMark(el, null);
      expect(el.hasAttribute('color')).toBe(false);
      expect(el.hasAttribute('logo')).toBe(false);
    });
  });
});

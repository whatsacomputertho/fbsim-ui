import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { WACTSkeleton } from '../../components/wact-skeleton.js';

describe('WACTSkeleton', () => {
  let el: WACTSkeleton;

  const create = async (attrs: Record<string, string> = {}): Promise<WACTSkeleton> => {
    const skeleton = document.createElement('wact-skeleton') as WACTSkeleton;
    for (const [name, value] of Object.entries(attrs)) skeleton.setAttribute(name, value);
    document.body.appendChild(skeleton);
    await skeleton.whenReady();
    return skeleton;
  };
  const container = (): HTMLElement => el.root.getElementById('skeleton') as HTMLElement;
  const all = (selector: string): Element[] => [...container().querySelectorAll(selector)];

  beforeAll(() => {
    if (!customElements.get(WACTSkeleton.tagName)) {
      customElements.define(WACTSkeleton.tagName, WACTSkeleton);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  describe('accessibility', () => {
    it('should be hidden from assistive technology', async () => {
      el = await create();
      expect(el.getAttribute('aria-hidden')).toBe('true');
    });

    it('should keep an aria-hidden value the author set', async () => {
      el = await create({ 'aria-hidden': 'false' });
      expect(el.getAttribute('aria-hidden')).toBe('false');
    });

    it('should hold no text', async () => {
      for (const shape of ['text', 'row', 'card', 'table']) {
        el = await create({ shape });
        expect(container().textContent).toBe('');
        el.remove();
      }
    });
  });

  describe('text', () => {
    it('should default to three lines of text', async () => {
      el = await create();
      expect(el.shape).toBe('text');
      expect(container().className).toBe('text');
      expect(all('.block')).toHaveLength(3);
    });

    it('should make the last line shorter', async () => {
      el = await create({ shape: 'text', lines: '3' });
      const blocks = all('.block');
      expect(blocks[2].classList.contains('last')).toBe(true);
      expect(blocks[0].classList.contains('last')).toBe(false);
    });

    it('should leave a single line full width', async () => {
      el = await create({ lines: '1' });
      expect(all('.block')).toHaveLength(1);
      expect(all('.last')).toHaveLength(0);
    });
  });

  describe('row', () => {
    it('should draw rows with an image, a title and a trailing value', async () => {
      el = await create({ shape: 'row' });
      const items = all('.item');
      expect(items).toHaveLength(3);
      expect([...items[0].children].map((block) => block.className)).toEqual([
        'block image',
        'block title',
        'block trailing',
      ]);
    });

    it('should draw as many rows as lines', async () => {
      el = await create({ shape: 'row', lines: '5' });
      expect(all('.item')).toHaveLength(5);
    });
  });

  describe('card', () => {
    it('should draw an image, a heading and a caption', async () => {
      el = await create({ shape: 'card' });
      expect(all('.image')).toHaveLength(1);
      expect(all('.heading')).toHaveLength(1);
      expect(all('.caption')).toHaveLength(1);
    });

    it('should ignore lines', async () => {
      el = await create({ shape: 'card', lines: '4' });
      expect(el.lines).toBe(1);
      expect(all('.image')).toHaveLength(1);
    });
  });

  describe('table', () => {
    it('should draw a header and four rows by default', async () => {
      el = await create({ shape: 'table' });
      expect(all('.item.header')).toHaveLength(1);
      expect(all('.item:not(.header)')).toHaveLength(4);
    });

    it('should draw as many body rows as lines', async () => {
      el = await create({ shape: 'table', lines: '2' });
      expect(all('.item:not(.header)')).toHaveLength(2);
    });
  });

  describe('attributes', () => {
    it('should fall back to text for an unknown shape', async () => {
      el = await create({ shape: 'circle' });
      expect(el.shape).toBe('text');
      expect(container().className).toBe('text');
    });

    it('should use the default for invalid lines and clamp the rest', async () => {
      el = await create({ lines: 'many' });
      expect(el.lines).toBe(3);
      el.lines = 0;
      expect(el.lines).toBe(1);
      el.lines = 500;
      expect(el.lines).toBe(50);
    });

    it('should re-render when the shape or lines change', async () => {
      el = await create();
      el.shape = 'row';
      expect(container().className).toBe('row');
      el.lines = 2;
      expect(all('.item')).toHaveLength(2);
    });

    it('should reflect shape and lines', async () => {
      el = await create();
      el.shape = 'table';
      el.lines = 6;
      expect(el.getAttribute('shape')).toBe('table');
      expect(el.getAttribute('lines')).toBe('6');
    });
  });

  describe('motion', () => {
    const css = (): string => el.root.querySelector('style')?.textContent ?? '';

    it('should pulse on the long motion tokens', async () => {
      el = await create();
      expect(css()).toContain('--wact-sys-motion-duration-long3');
      expect(css()).toMatch(/animation: pulse [^;]*infinite alternate/);
    });

    it('should stop the pulse for reduced motion', async () => {
      el = await create();
      expect(css()).toMatch(
        /@media \(prefers-reduced-motion: reduce\) \{\s*\.block \{ animation: none; \}/,
      );
    });
  });

  it('should resolve whenReady after connecting', async () => {
    const skeleton = document.createElement('wact-skeleton') as WACTSkeleton;
    const ready = skeleton.whenReady();
    document.body.appendChild(skeleton);
    await expect(ready).resolves.toBeUndefined();
    el = skeleton;
  });
});

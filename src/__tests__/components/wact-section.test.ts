import { describe, it, expect } from 'vitest';
import { WACTButton } from '../../components/wact-button.js';
import { WACTSection } from '../../components/wact-section.js';

describe('WACTSection', () => {
  let el: WACTSection;

  const part = (id: string): HTMLElement => el.root.getElementById(id) as HTMLElement;
  const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const create = async (attrs: Record<string, string> = {}, html = ''): Promise<WACTSection> => {
    const section = document.createElement('wact-section') as WACTSection;
    for (const [name, value] of Object.entries(attrs)) section.setAttribute(name, value);
    section.innerHTML = html;
    document.body.appendChild(section);
    await section.whenReady();
    return section;
  };
  const following = (a: HTMLElement, b: HTMLElement): boolean =>
    (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

  beforeAll(() => {
    for (const C of [WACTButton, WACTSection]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  describe('label only', () => {
    beforeEach(async () => {
      el = await create({ label: 'Teams' }, '<p>Content</p>');
    });

    it('should have the correct tag name and an open shadow root', () => {
      expect(WACTSection.tagName).toBe('wact-section');
      expect(el.root.mode).toBe('open');
    });

    it('should render the label as an h2 by default', () => {
      expect(part('heading').localName).toBe('h2');
      expect(part('heading').textContent).toBe('Teams');
      expect(el.headingLevel).toBe(2);
    });

    it('should keep the label text as written, so it is read as words', () => {
      expect(part('heading').textContent).not.toBe('TEAMS');
    });

    it('should be a section named by its heading', () => {
      expect(part('section').localName).toBe('section');
      expect(part('section').getAttribute('aria-labelledby')).toBe('heading');
    });

    it('should put the content after the header', () => {
      const slot = part('content').querySelector('slot') as HTMLSlotElement;
      expect(slot.assignedElements()[0].textContent).toBe('Content');
      expect(following(part('header'), part('content'))).toBe(true);
    });

    it('should hide the empty meta and action boxes', () => {
      expect(part('meta').hidden).toBe(true);
      expect(part('action').hidden).toBe(true);
      expect(part('header').hidden).toBe(false);
    });

    it('should update the heading when the label changes', () => {
      el.label = 'League Teams';
      expect(part('heading').textContent).toBe('League Teams');
    });

    it('should expose the parts for styling', () => {
      for (const name of ['section', 'header', 'heading', 'meta', 'action', 'content']) {
        expect(el.root.querySelector(`[part="${name}"]`)).not.toBeNull();
      }
    });
  });

  describe('meta and action', () => {
    it('should show the meta in the header', async () => {
      el = await create({ label: 'Weeks' }, '<span slot="meta">7 of 9 complete</span>');
      expect(part('meta').hidden).toBe(false);
      expect(part('header').contains(part('meta'))).toBe(true);
    });

    it('should show the action in the header', async () => {
      el = await create(
        { label: 'Week 8 — In Progress' },
        '<wact-button slot="action">View week</wact-button>',
      );
      expect(part('action').hidden).toBe(false);
      expect(part('header').contains(part('action'))).toBe(true);
    });

    it('should show a link action in the header', async () => {
      el = await create(
        { label: 'Week 8 — In Progress' },
        '<a slot="action" href="#week-8">View week</a>',
      );
      expect(part('action').hidden).toBe(false);
      const slot = part('action').querySelector('slot') as HTMLSlotElement;
      expect(slot.assignedElements()[0]?.tagName).toBe('A');
    });

    it('should place the label, then the meta, then the action', async () => {
      el = await create(
        { label: 'Week 8 — In Progress' },
        '<wact-button slot="action">View week</wact-button><span slot="meta">1 of 2 final</span>',
      );
      expect(following(part('heading'), part('meta'))).toBe(true);
      expect(following(part('meta'), part('action'))).toBe(true);
    });

    it('should show and hide the boxes as content comes and goes', async () => {
      el = await create({ label: 'Weeks' });
      const meta = document.createElement('span');
      meta.slot = 'meta';
      meta.textContent = '7 of 9 complete';
      el.append(meta);
      await tick();
      expect(part('meta').hidden).toBe(false);
      meta.remove();
      await tick();
      expect(part('meta').hidden).toBe(true);
    });

    it('should keep the slotted content out of the default slot', async () => {
      el = await create(
        { label: 'Weeks' },
        '<span slot="meta">7 of 9</span><wact-button slot="action">View</wact-button><p>Body</p>',
      );
      const slot = part('content').querySelector('slot') as HTMLSlotElement;
      expect(slot.assignedElements().map((e) => e.localName)).toEqual(['p']);
    });
  });

  describe('heading-level', () => {
    it('should render the level it is given', async () => {
      el = await create({ label: 'Semifinals', 'heading-level': '3' });
      expect(part('heading').localName).toBe('h3');
      expect(el.headingLevel).toBe(3);
    });

    it('should swap the heading element when the level changes, keeping the name', async () => {
      el = await create({ label: 'Playoffs' });
      el.headingLevel = 4;
      expect(part('heading').localName).toBe('h4');
      expect(part('heading').textContent).toBe('Playoffs');
      expect(part('heading').getAttribute('part')).toBe('heading');
      expect(part('section').getAttribute('aria-labelledby')).toBe('heading');
    });

    it('should never render an h1, which belongs to the page header', async () => {
      el = await create({ label: 'Teams', 'heading-level': '1' });
      expect(part('heading').localName).toBe('h2');
    });

    it('should clamp levels above 6 and fall back for invalid values', async () => {
      el = await create({ label: 'Teams', 'heading-level': '9' });
      expect(part('heading').localName).toBe('h6');
      el.setAttribute('heading-level', 'big');
      expect(part('heading').localName).toBe('h2');
    });

    it('should nest: an inner section one level down', async () => {
      el = await create(
        { label: 'Playoffs', 'heading-level': '2' },
        '<wact-section label="Semifinals" heading-level="3"></wact-section>',
      );
      const inner = el.querySelector('wact-section') as WACTSection;
      await inner.whenReady();
      expect(part('heading').localName).toBe('h2');
      expect(inner.root.getElementById('heading')!.localName).toBe('h3');
    });
  });

  describe('without a label', () => {
    it('should have no heading and no name', async () => {
      el = await create({}, '<p>Content</p>');
      expect(part('heading').hidden).toBe(true);
      expect(part('section').hasAttribute('aria-labelledby')).toBe(false);
      expect(part('header').hidden).toBe(true);
    });

    it('should keep the header for an action alone', async () => {
      el = await create({}, '<wact-button slot="action">View all</wact-button>');
      expect(part('header').hidden).toBe(false);
      expect(part('heading').hidden).toBe(true);
    });
  });

  describe('whenReady', () => {
    it('should resolve when connected', async () => {
      el = document.createElement('wact-section') as WACTSection;
      const ready = el.whenReady();
      document.body.appendChild(el);
      await expect(ready).resolves.toBeUndefined();
    });
  });
});

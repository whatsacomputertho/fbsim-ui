import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { WACTOptgroup } from '../../components/wact-optgroup.js';

describe('WACTOptgroup', () => {
  let el: WACTOptgroup;

  const create = async (attrs: Record<string, string> = {}): Promise<WACTOptgroup> => {
    const group = document.createElement('wact-optgroup') as WACTOptgroup;
    for (const [name, value] of Object.entries(attrs)) group.setAttribute(name, value);
    group.innerHTML = '<wact-option value="north">North Division</wact-option>';
    document.body.appendChild(group);
    await group.whenReady();
    return group;
  };
  const label = (): HTMLElement => el.root.getElementById('label') as HTMLElement;

  beforeAll(() => {
    if (!customElements.get(WACTOptgroup.tagName)) {
      customElements.define(WACTOptgroup.tagName, WACTOptgroup);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  it('should be a group named by its label', async () => {
    el = await create({ label: 'East Conference' });
    expect(el.getAttribute('role')).toBe('group');
    expect(el.getAttribute('aria-label')).toBe('East Conference');
  });

  it('should show the label but hide it from assistive technology', async () => {
    el = await create({ label: 'East Conference' });
    expect(label().textContent).toBe('East Conference');
    expect(label().hidden).toBe(false);
    expect(label().getAttribute('aria-hidden')).toBe('true');
  });

  it('should keep the source case of the label (upper case comes from CSS)', async () => {
    el = await create({ label: 'East Conference' });
    expect(label().textContent).not.toBe('EAST CONFERENCE');
  });

  it('should follow label changes', async () => {
    el = await create({ label: 'East Conference' });
    el.label = 'West Conference';
    expect(label().textContent).toBe('West Conference');
    expect(el.getAttribute('aria-label')).toBe('West Conference');
  });

  it('should hide the label and drop the name without a label', async () => {
    el = await create();
    expect(label().hidden).toBe(true);
    expect(el.hasAttribute('aria-label')).toBe(false);
  });

  it('should slot its options', async () => {
    el = await create({ label: 'East Conference' });
    const slot = el.root.querySelector('slot') as HTMLSlotElement;
    expect(slot.assignedElements().map((node) => node.localName)).toEqual(['wact-option']);
  });
});

import { describe, it, expect, vi } from 'vitest';
import { WACTFeedbackRibbon } from '../../components/wact-feedback-ribbon.js';

describe('WACTFeedbackRibbon', () => {
  let el: WACTFeedbackRibbon;

  beforeEach(async () => {
    if (!customElements.get('wact-feedback-ribbon')) {
      customElements.define('wact-feedback-ribbon', WACTFeedbackRibbon);
    }
    el = document.createElement('wact-feedback-ribbon') as WACTFeedbackRibbon;
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    el.remove();
  });

  it('should have the correct tag name', () => {
    expect(WACTFeedbackRibbon.tagName).toBe('wact-feedback-ribbon');
  });

  it('should create a shadow root', () => {
    expect(el.root).toBeDefined();
    expect(el.root.mode).toBe('open');
  });

  it('should hide progress bar by default (no duration)', () => {
    // The bar sits inside its wrapper, so hiding the wrapper hides both.
    const progressBarWrapper = el.root.getElementById('progress-bar-wrapper') as HTMLDivElement;
    expect(progressBarWrapper.hidden).toBe(true);
  });

  it('should hide remove button by default (no removable attr)', () => {
    const removeButton = el.root.getElementById('remove-button') as HTMLButtonElement;
    expect(removeButton.hidden).toBe(true);
  });

  it('should show remove button when removable attribute is set', () => {
    el.removable = true;
    const removeButton = el.root.getElementById('remove-button') as HTMLButtonElement;
    expect(removeButton.hidden).toBe(false);
  });

  it('should update sidebar and progress bar color when color attribute changes', () => {
    el.color = 'blue';
    const sidebar = el.root.getElementById('color-sidebar') as HTMLDivElement;
    const progressbar = el.root.getElementById('progress-bar') as HTMLDivElement;
    expect(sidebar.style.backgroundColor).toBe('blue');
    expect(progressbar.style.backgroundColor).toBe('blue');
  });

  it('should show progress bar when duration is set', () => {
    el.duration = 10;
    const progressBarWrapper = el.root.getElementById('progress-bar-wrapper') as HTMLDivElement;
    expect(progressBarWrapper.hidden).toBe(false);
  });

  it('should remove element when remove button is clicked', () => {
    el.removable = true;
    expect(document.body.contains(el)).toBe(true);

    const removeButton = el.root.getElementById('remove-button') as HTMLButtonElement;
    removeButton.click();

    expect(document.body.contains(el)).toBe(false);
  });

  describe('tone', () => {
    const icon = (): HTMLElement => el.root.getElementById('icon') as HTMLElement;
    const glyph = (): HTMLElement => el.root.getElementById('icon-glyph') as HTMLElement;

    it('has no icon and the original accent without a tone', () => {
      expect(el.tone).toBeNull();
      expect(icon().hidden).toBe(true);
    });

    it.each([
      ['error', 'alert-circle'],
      ['warning', 'alert-triangle'],
      ['info', 'info'],
      ['success', 'check-circle'],
      ['locked', 'lock'],
    ] as const)('shows the %s icon, hidden from screen readers', (tone, name) => {
      el.tone = tone;
      expect(el.getAttribute('tone')).toBe(tone);
      expect(icon().hidden).toBe(false);
      expect(icon().getAttribute('aria-hidden')).toBe('true');
      expect(glyph().getAttribute('icon')).toBe(name);
    });

    it('ignores a value that is not a tone', () => {
      el.setAttribute('tone', 'loud');
      expect(el.tone).toBeNull();
      expect(icon().hidden).toBe(true);
    });

    it('clears the icon when the tone is removed', () => {
      el.tone = 'info';
      el.tone = null;
      expect(el.hasAttribute('tone')).toBe(false);
      expect(icon().hidden).toBe(true);
    });

    it('keeps color as the override over the tone accent', () => {
      el.tone = 'success';
      el.color = 'purple';
      const sidebar = el.root.getElementById('color-sidebar') as HTMLDivElement;
      expect(sidebar.style.backgroundColor).toBe('purple');
    });
  });

  describe('lead', () => {
    it('shows a bold first sentence above the message', () => {
      el.lead = "This can't be undone.";
      const lead = el.root.getElementById('lead') as HTMLElement;
      expect(lead.localName).toBe('strong');
      expect(lead.hidden).toBe(false);
      expect(lead.textContent).toBe("This can't be undone.");
    });

    it('takes no space without a lead', () => {
      expect((el.root.getElementById('lead') as HTMLElement).hidden).toBe(true);
    });
  });

  describe('roles', () => {
    const wrapper = (): HTMLElement =>
      el.root.getElementById('ribbon-progress-wrapper') as HTMLElement;

    it('is a plain inline notice when static, with no shadow', () => {
      el.tone = 'warning';
      expect(el.hasAttribute('role')).toBe(false);
      expect(wrapper().classList.contains('static')).toBe(true);
    });

    it('is a status when it can be dismissed', () => {
      el.tone = 'success';
      el.removable = true;
      expect(el.getAttribute('role')).toBe('status');
      expect(wrapper().classList.contains('static')).toBe(false);
    });

    it('is an alert for an error that times out', () => {
      el.tone = 'error';
      el.duration = 5;
      expect(el.getAttribute('role')).toBe('alert');
    });

    it('is static again once it can neither time out nor be dismissed', () => {
      el.removable = true;
      el.removable = false;
      expect(el.hasAttribute('role')).toBe(false);
    });
  });

  describe('dismiss', () => {
    const removeButton = (): HTMLElement => el.root.getElementById('remove-button') as HTMLElement;

    it('labels the × button "Dismiss"', () => {
      expect(removeButton().getAttribute('aria-label')).toBe('Dismiss');
    });

    it('fires a cancelable ribbon-dismiss before removing itself', () => {
      el.removable = true;
      const events: Event[] = [];
      el.addEventListener('ribbon-dismiss', (e) => events.push(e));
      removeButton().click();
      expect(events).toHaveLength(1);
      expect(events[0].cancelable).toBe(true);
      expect(events[0].bubbles).toBe(true);
      expect(events[0].composed).toBe(false);
      expect(document.body.contains(el)).toBe(false);
    });

    it('stays when ribbon-dismiss is cancelled', () => {
      el.removable = true;
      el.addEventListener('ribbon-dismiss', (e) => e.preventDefault());
      removeButton().click();
      expect(document.body.contains(el)).toBe(true);
    });
  });

  describe('countdown', () => {
    it('removes itself when the duration ends', () => {
      vi.useFakeTimers();
      try {
        el.duration = 2;
        vi.advanceTimersByTime(3500);
        expect(document.body.contains(el)).toBe(false);
      } finally {
        vi.useRealTimers();
      }
    });

    it('waits while the pointer is over it', () => {
      vi.useFakeTimers();
      try {
        el.dispatchEvent(new Event('pointerenter'));
        el.duration = 2;
        vi.advanceTimersByTime(10000);
        expect(document.body.contains(el)).toBe(true);
        el.dispatchEvent(new Event('pointerleave'));
        vi.advanceTimersByTime(3500);
        expect(document.body.contains(el)).toBe(false);
      } finally {
        vi.useRealTimers();
      }
    });

    it('waits while focus is inside it', () => {
      vi.useFakeTimers();
      try {
        el.dispatchEvent(new FocusEvent('focusin'));
        expect(el.paused).toBe(true);
        el.duration = 1;
        vi.advanceTimersByTime(5000);
        expect(document.body.contains(el)).toBe(true);
        el.dispatchEvent(new FocusEvent('focusout'));
        expect(el.paused).toBe(false);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it('stops counting down once removed, and starts again when put back', () => {
    vi.useFakeTimers();
    try {
      el.duration = 2;
      el.remove();
      vi.advanceTimersByTime(5000);
      // Nothing ran while it was off the page, so it is still whole when put back.
      document.body.appendChild(el);
      expect(document.body.contains(el)).toBe(true);
      vi.advanceTimersByTime(5000);
      expect(document.body.contains(el)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(['abc', '0', '-3', ''])('treats duration="%s" as no duration', (value) => {
    vi.useFakeTimers();
    try {
      el.setAttribute('duration', value);
      expect(el.duration).toBeNull();
      const wrapper = el.root.getElementById('progress-bar-wrapper') as HTMLElement;
      expect(wrapper.hidden).toBe(true);
      vi.advanceTimersByTime(5000);
      expect(document.body.contains(el)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops the countdown when duration becomes invalid', () => {
    vi.useFakeTimers();
    try {
      el.duration = 2;
      el.setAttribute('duration', 'soon');
      vi.advanceTimersByTime(5000);
      expect(document.body.contains(el)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

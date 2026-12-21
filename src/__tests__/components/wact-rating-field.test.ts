import { describe, it, expect } from 'vitest';
import {
  WACTRatingField,
  DEFAULT_RATING_BANDS,
  type RatingBand,
} from '../../components/wact-rating-field.js';
import { WACTFormField, type FormFieldChangeDetail } from '../../components/wact-form-field.js';

describe('WACTRatingField', () => {
  let el: WACTRatingField;

  const part = <T extends HTMLElement = HTMLElement>(id: string): T =>
    el.root.getElementById(id) as T;
  const input = (): HTMLInputElement => part<HTMLInputElement>('input');
  const fillWidth = (): string => part('bar-fill').style.width;
  const create = async (attrs: Record<string, string> = {}): Promise<WACTRatingField> => {
    const f = document.createElement('wact-rating-field') as WACTRatingField;
    for (const [name, value] of Object.entries({ name: 'passing', label: 'Passing', ...attrs })) {
      f.setAttribute(name, value);
    }
    document.body.appendChild(f);
    await f.whenReady();
    return f;
  };
  const type = (text: string): void => {
    input().value = text;
    input().dispatchEvent(new Event('input', { bubbles: true }));
  };
  const key = (k: string): void => {
    input().dispatchEvent(
      new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }),
    );
  };

  beforeAll(() => {
    if (!customElements.get('wact-form-field')) {
      customElements.define('wact-form-field', WACTFormField);
    }
    if (!customElements.get('wact-rating-field')) {
      customElements.define('wact-rating-field', WACTRatingField);
    }
  });

  afterEach(() => {
    el?.remove();
    document.body.innerHTML = '';
  });

  describe('a number field', () => {
    beforeEach(async () => {
      el = await create({ value: '78', indicator: 'bar' });
    });

    it('should have its own tag name and extend wact-form-field', () => {
      expect(WACTRatingField.tagName).toBe('wact-rating-field');
      expect(WACTFormField.tagName).toBe('wact-form-field');
      expect(el).toBeInstanceOf(WACTFormField);
      expect(el.type).toBe('number');
      expect(WACTRatingField.formAssociated).toBe(true);
    });

    it('should default to a 0-100 range', () => {
      expect(el.min).toBe(0);
      expect(el.max).toBe(100);
      expect(input().getAttribute('aria-valuemin')).toBe('0');
      expect(input().getAttribute('aria-valuemax')).toBe('100');
      expect(input().getAttribute('aria-valuenow')).toBe('78');
    });

    it('should accept another range', () => {
      el.min = 10;
      el.max = 50;
      expect(input().getAttribute('aria-valuemin')).toBe('10');
      expect(input().getAttribute('aria-valuemax')).toBe('50');
      el.max = null;
      expect(el.max).toBe(100);
    });

    it('should stay a number field whatever the type attribute says', () => {
      el.setAttribute('type', 'text');
      expect(el.type).toBe('number');
      expect(input().getAttribute('role')).toBe('spinbutton');
    });

    it('should keep the spinbutton input, label and field-change', () => {
      expect(input().getAttribute('role')).toBe('spinbutton');
      expect(part('label').textContent).toBe('Passing');
      const events: FormFieldChangeDetail[] = [];
      el.addEventListener('field-change', (e) =>
        events.push((e as CustomEvent<FormFieldChangeDetail>).detail),
      );
      key('ArrowUp');
      expect(events).toEqual([{ name: 'passing', value: '79', valueAsNumber: 79 }]);
    });

    it('should check the 0-100 range on blur', () => {
      type('140');
      input().dispatchEvent(new Event('blur'));
      expect(el.error).toBe('Must be between 0 and 100');
    });

    it('should put the indicator on the input row, after the input', () => {
      const row = part('input-row');
      expect(row.firstElementChild).toBe(input());
      expect(row.contains(part('bar'))).toBe(true);
      expect(row.contains(part('grade'))).toBe(true);
    });
  });

  describe('indicator', () => {
    it('should show only the bar for indicator="bar"', async () => {
      el = await create({ value: '78', indicator: 'bar' });
      expect(part('bar').hidden).toBe(false);
      expect(part('grade').hidden).toBe(true);
    });

    it('should show only the letter for indicator="grade"', async () => {
      el = await create({ value: '78', indicator: 'grade' });
      expect(part('bar').hidden).toBe(true);
      expect(part('grade').hidden).toBe(false);
      expect(part('grade').textContent).toBe('B');
    });

    it('should show the bar and the letter for indicator="both"', async () => {
      el = await create({ value: '78', indicator: 'both' });
      expect(part('bar').hidden).toBe(false);
      expect(part('grade').hidden).toBe(false);
    });

    it('should show neither without an indicator, or with an unknown one', async () => {
      el = await create({ value: '78' });
      expect(el.indicator).toBeNull();
      expect(part('bar').hidden).toBe(true);
      expect(part('grade').hidden).toBe(true);
      el.setAttribute('indicator', 'stars');
      expect(el.indicator).toBeNull();
      expect(part('bar').hidden).toBe(true);
    });

    it('should switch indicators at runtime', async () => {
      el = await create({ value: '78', indicator: 'bar' });
      el.indicator = 'grade';
      expect(part('bar').hidden).toBe(true);
      expect(part('grade').hidden).toBe(false);
    });

    it('should hide the indicator from assistive technology', async () => {
      el = await create({ value: '78', indicator: 'both' });
      expect(part('bar').getAttribute('aria-hidden')).toBe('true');
      expect(part('grade').getAttribute('aria-hidden')).toBe('true');
    });
  });

  describe('bar', () => {
    beforeEach(async () => {
      el = await create({ value: '78', indicator: 'bar' });
    });

    it('should be as long as the value is a share of the range', () => {
      expect(fillWidth()).toBe('78.00%');
    });

    it('should measure from min', () => {
      el.min = 50;
      expect(fillWidth()).toBe('56.00%');
    });

    it('should follow the input as the user types', () => {
      type('4');
      expect(fillWidth()).toBe('4.00%');
      type('45');
      expect(fillWidth()).toBe('45.00%');
    });

    it('should be empty while the value is invalid or empty', () => {
      type('140');
      expect(fillWidth()).toBe('0.00%');
      type('');
      expect(fillWidth()).toBe('0.00%');
      type('abc');
      expect(fillWidth()).toBe('0.00%');
    });
  });

  describe('grade', () => {
    beforeEach(async () => {
      el = await create({ value: '78', indicator: 'grade' });
    });

    it.each([
      [92, 'A'],
      [80, 'A'],
      [79, 'B'],
      [71, 'B'],
      [50, 'C'],
      [33, 'D'],
      [12, 'F'],
      [0, 'F'],
    ])('should grade %i as %s with the default bands', (value, grade) => {
      el.valueAsNumber = value;
      expect(el.grade).toBe(grade);
      expect(part('grade').textContent).toBe(grade);
      expect(part('input-row').dataset.band).toBe(grade.toLowerCase());
    });

    it('should describe the input with the grade', () => {
      const ids = (input().getAttribute('aria-describedby') ?? '').split(' ');
      expect(ids[0]).toBe('grade-description');
      expect(ids).toEqual(expect.arrayContaining(['hint', 'help', 'error']));
      expect(part('grade-description').textContent).toBe('grade B');
    });

    it('should update the letter and description as the user types', () => {
      type('45');
      expect(part('grade').textContent).toBe('C');
      expect(part('grade-description').textContent).toBe('grade C');
    });

    it('should show a dashed placeholder and no description while invalid', () => {
      type('140');
      expect(el.grade).toBeNull();
      expect(part('grade').textContent).toBe('');
      expect(part('grade').classList.contains('empty')).toBe(true);
      expect(part('input-row').dataset.band).toBeUndefined();
      expect(part('grade-description').textContent).toBe('');
    });

    it('should not add a grade description with the bar alone', () => {
      el.indicator = 'bar';
      expect(part('grade-description').textContent).toBe('');
    });

    it('should accept custom bands, in any order', () => {
      const bands: RatingBand[] = [
        { grade: 'F', min: 0 },
        { grade: 'A', min: 90 },
        { grade: 'C', min: 70 },
        { grade: 'B', min: 80 },
        { grade: 'D', min: 60 },
      ];
      el.bands = bands;
      expect(el.grade).toBe('C');
      expect(part('grade').textContent).toBe('C');
      expect(el.bands.map((b) => b.grade)).toEqual(['A', 'B', 'C', 'D', 'F']);
    });

    it('should go back to the default bands', () => {
      el.bands = [{ grade: 'A', min: 90 }];
      el.bands = null;
      expect(el.bands).toEqual([...DEFAULT_RATING_BANDS]);
    });

    it('should leave a value below every band ungraded', () => {
      el.bands = [{ grade: 'A', min: 90 }];
      expect(el.grade).toBeNull();
      expect(part('grade').classList.contains('empty')).toBe(true);
    });

    it('should not let callers change the bands through the getter', () => {
      el.bands[0].min = 0;
      expect(el.bands[0].min).toBe(80);
    });
  });

  describe('readonly and disabled', () => {
    it('should keep the indicator when readonly', async () => {
      el = await create({ value: '78', indicator: 'both', readonly: '' });
      expect(input().readOnly).toBe(true);
      expect(part('grade').textContent).toBe('B');
      expect(fillWidth()).toBe('78.00%');
    });

    it('should keep the value and indicator when disabled', async () => {
      el = await create({ value: '78', indicator: 'both', disabled: '' });
      expect(input().disabled).toBe(true);
      expect(part('grade').textContent).toBe('B');
    });
  });

  describe('whenReady', () => {
    it('should resolve for an element created before connecting', async () => {
      el = document.createElement('wact-rating-field') as WACTRatingField;
      const ready = el.whenReady();
      document.body.appendChild(el);
      await expect(ready).resolves.toBeUndefined();
    });
  });
});

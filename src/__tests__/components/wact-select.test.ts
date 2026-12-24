import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import { WACTIcon } from '../../components/wact-icon.js';
import { WACTOptgroup } from '../../components/wact-optgroup.js';
import { WACTOption } from '../../components/wact-option.js';
import {
  WACTSelect,
  type SelectActionDetail,
  type SelectChangeDetail,
} from '../../components/wact-select.js';

describe('WACTSelect', () => {
  let el: WACTSelect;
  let outside: HTMLButtonElement;

  const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  const part = (id: string): HTMLElement => el.root.getElementById(id) as HTMLElement;
  const trigger = (): HTMLElement => part('trigger');
  const option = (value: string): WACTOption =>
    el.querySelector(`wact-option[value="${value}"]`) as WACTOption;
  /** The value of the focused option, if one of ours has focus. */
  const focused = (): string | undefined =>
    el.options.find((o) => o === document.activeElement)?.getAttribute('value') ?? undefined;
  const triggerFocused = (): boolean =>
    document.activeElement === el && el.root.activeElement === trigger();
  const press = (target: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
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
  const pressFocused = (key: string): KeyboardEvent =>
    press(
      document.activeElement === el ? (el.root.activeElement as Element) : document.activeElement!,
      key,
    );
  /** Records the events of `type` the select fires. */
  const record = <T>(type: string): (() => T[]) => {
    const details: T[] = [];
    el.addEventListener(type, (e) => details.push((e as CustomEvent<T>).detail));
    return () => details;
  };

  const conferences =
    '<wact-option value="default">Default Conference</wact-option>' +
    '<wact-option value="east" selected>East Conference</wact-option>' +
    '<wact-option value="west">West Conference</wact-option>';
  const create = async (
    html = conferences,
    attrs: Record<string, string> = { name: 'conference', label: 'Conference' },
  ): Promise<WACTSelect> => {
    const select = document.createElement('wact-select') as WACTSelect;
    for (const [name, value] of Object.entries(attrs)) select.setAttribute(name, value);
    select.innerHTML = html;
    document.body.appendChild(select);
    await select.whenReady();
    await tick();
    return select;
  };

  beforeAll(() => {
    for (const C of [WACTIcon, WACTOption, WACTOptgroup, WACTSelect]) {
      if (!customElements.get(C.tagName)) customElements.define(C.tagName, C);
    }
  });

  beforeEach(() => {
    outside = document.createElement('button');
    document.body.appendChild(outside);
  });

  afterEach(() => {
    el?.remove();
    outside.remove();
  });

  describe('anatomy', () => {
    beforeEach(async () => {
      el = await create();
    });

    it('should show the label above the trigger', () => {
      expect(part('label-text').textContent).toBe('Conference');
      expect(part('label-row').classList.contains('visually-hidden')).toBe(false);
    });

    it('should make the trigger a combobox that controls the listbox', () => {
      expect(trigger().getAttribute('role')).toBe('combobox');
      expect(trigger().getAttribute('aria-haspopup')).toBe('listbox');
      expect(trigger().getAttribute('aria-expanded')).toBe('false');
      expect(trigger().getAttribute('aria-controls')).toBe('listbox');
      expect(part('listbox').getAttribute('role')).toBe('listbox');
    });

    it('should name the trigger and the list by the label', () => {
      expect(trigger().getAttribute('aria-labelledby')).toBe('label');
      expect(part('listbox').getAttribute('aria-labelledby')).toBe('label');
    });

    it('should be a tab stop', () => {
      expect(trigger().getAttribute('tabindex')).toBe('0');
    });

    it('should show the selected option in the trigger', () => {
      expect(part('value').textContent).toBe('East Conference');
      expect(part('value').classList.contains('placeholder')).toBe(false);
    });

    it('should hide the chevron from assistive technology', () => {
      expect(part('chevron').getAttribute('aria-hidden')).toBe('true');
      expect(part('chevron').querySelector('wact-icon')?.getAttribute('icon')).toBe('chevron-down');
    });

    it('should expose its options in order', () => {
      expect(el.options.map((o) => o.value)).toEqual(['default', 'east', 'west']);
    });

    it('should hide empty help and error', () => {
      expect(part('help').hidden).toBe(true);
      expect(part('error').hidden).toBe(true);
    });

    it('should expose the documented parts', () => {
      for (const id of ['field', 'label-row', 'label', 'trigger', 'value', 'listbox', 'help']) {
        expect(part(id).getAttribute('part')).toBe(id);
      }
    });
  });

  describe('selection', () => {
    it('should mirror the selected option in value', async () => {
      el = await create();
      expect(el.value).toBe('east');
      expect(el.selectedOption).toBe(option('east'));
    });

    it('should show the placeholder in muted text with nothing selected', async () => {
      el = await create('<wact-option value="bears">Bears</wact-option>', {
        label: 'Team',
        placeholder: 'Choose a league team',
      });
      expect(el.value).toBe('');
      expect(part('value').textContent).toBe('Choose a league team');
      expect(part('value').classList.contains('placeholder')).toBe(true);
      expect(option('bears').selected).toBe(false);
    });

    it('should select the first enabled option without a placeholder, as <select> does', async () => {
      el = await create(
        '<wact-option value="a" disabled>A</wact-option><wact-option value="b">B</wact-option>',
      );
      expect(el.value).toBe('b');
      expect(option('b').selected).toBe(true);
    });

    it('should keep only the last selected option, as <select> does', async () => {
      el = await create(
        '<wact-option value="a" selected>A</wact-option><wact-option value="b" selected>B</wact-option>',
      );
      expect(el.value).toBe('b');
      expect(option('a').selected).toBe(false);
    });

    it('should default an option value to its text', async () => {
      el = await create('<wact-option>Bears</wact-option>');
      expect(el.value).toBe('Bears');
    });

    it('should select the matching option when value is set, without events', async () => {
      el = await create();
      const changes = record<SelectChangeDetail>('change');
      el.value = 'west';
      expect(option('west').selected).toBe(true);
      expect(option('east').selected).toBe(false);
      expect(part('value').textContent).toBe('West Conference');
      expect(changes()).toEqual([]);
    });

    it('should select nothing for an unknown value when there is a placeholder', async () => {
      el = await create(conferences, { label: 'Conference', placeholder: 'Choose' });
      el.value = 'north';
      expect(el.value).toBe('');
      expect(part('value').textContent).toBe('Choose');
    });

    it('should follow an option added or selected later', async () => {
      el = await create();
      el.insertAdjacentHTML('beforeend', '<wact-option value="north" selected>North</wact-option>');
      await tick();
      expect(el.value).toBe('north');
      option('west').selected = true;
      await tick();
      expect(el.value).toBe('west');
      expect(option('north').selected).toBe(false);
    });

    it('should follow a change to the selected option text', async () => {
      el = await create();
      option('east').textContent = 'Eastern Conference';
      await tick();
      expect(part('value').textContent).toBe('Eastern Conference');
    });

    it('should never select an action option', async () => {
      el = await create(
        '<wact-option value="new" action selected>+ New League Team</wact-option>',
        {
          label: 'Team',
          placeholder: 'Choose a league team',
        },
      );
      expect(el.value).toBe('');
      expect(option('new').selected).toBe(false);
    });
  });

  describe('opening and closing', () => {
    beforeEach(async () => {
      el = await create();
    });

    it('should open on a trigger click and focus the selected option', () => {
      trigger().click();
      expect(el.open).toBe(true);
      expect(trigger().getAttribute('aria-expanded')).toBe('true');
      expect(focused()).toBe('east');
    });

    it('should close on a second trigger click and keep focus on the trigger', () => {
      trigger().click();
      trigger().click();
      expect(el.open).toBe(false);
      expect(trigger().getAttribute('aria-expanded')).toBe('false');
      expect(triggerFocused()).toBe(true);
    });

    for (const key of ['Enter', ' ', 'ArrowDown', 'ArrowUp']) {
      it(`should open with ${key === ' ' ? 'Space' : key} on the trigger`, () => {
        const event = press(trigger(), key);
        expect(el.open).toBe(true);
        expect(event.defaultPrevented).toBe(true);
        expect(focused()).toBe('east');
      });
    }

    it('should open from the open attribute and show()', () => {
      el.show();
      expect(el.open).toBe(true);
      el.close();
      el.setAttribute('open', '');
      expect(focused()).toBe('east');
    });

    it('should close on Escape without a change and return focus to the trigger', () => {
      const changes = record<SelectChangeDetail>('change');
      trigger().click();
      pressFocused('ArrowDown');
      const event = pressFocused('Escape');
      expect(el.open).toBe(false);
      expect(el.value).toBe('east');
      expect(changes()).toEqual([]);
      expect(event.defaultPrevented).toBe(true);
      expect(triggerFocused()).toBe(true);
    });

    it('should keep Escape from reaching an enclosing dialog', () => {
      let reached = false;
      document.body.addEventListener('keydown', () => (reached = true), { once: true });
      trigger().click();
      pressFocused('Escape');
      expect(reached).toBe(false);
    });

    it('should close on Tab, returning focus to the trigger so the Tab carries on', () => {
      trigger().click();
      const event = pressFocused('Tab');
      expect(el.open).toBe(false);
      expect(event.defaultPrevented).toBe(false);
      expect(triggerFocused()).toBe(true);
    });

    it('should close on an outside pointerdown', () => {
      trigger().click();
      outside.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
      expect(el.open).toBe(false);
    });

    it('should close when focus leaves the select', () => {
      trigger().click();
      outside.focus();
      expect(el.open).toBe(false);
    });

    it('should focus the trigger when its label is clicked', () => {
      part('label').click();
      expect(triggerFocused()).toBe(true);
      expect(el.open).toBe(false);
    });

    it('should focus the first option when nothing is selected', async () => {
      el.remove();
      el = await create(conferences.replace(' selected', ''), { label: 'C', placeholder: 'Pick' });
      trigger().click();
      expect(focused()).toBe('default');
    });

    it('should focus the list itself when there is nothing to focus', async () => {
      el.remove();
      el = await create('', { label: 'Team', placeholder: 'Choose' });
      trigger().click();
      expect(document.activeElement).toBe(el);
      expect(el.root.activeElement).toBe(part('listbox'));
      pressFocused('Escape');
      expect(el.open).toBe(false);
    });
  });

  describe('moving in the list', () => {
    beforeEach(async () => {
      el = await create(
        '<wact-option value="bears">Bears</wact-option>' +
          '<wact-option value="lions" disabled>Lions</wact-option>' +
          '<wact-option value="packers">Packers</wact-option>' +
          '<wact-option value="panthers">Panthers</wact-option>' +
          '<wact-option value="vikings" selected>Vikings</wact-option>',
        { name: 'team', label: 'Team' },
      );
      trigger().click();
    });

    it('should move with the arrow keys, skipping disabled options', () => {
      pressFocused('Home');
      expect(focused()).toBe('bears');
      pressFocused('ArrowDown');
      expect(focused()).toBe('packers');
      pressFocused('ArrowUp');
      expect(focused()).toBe('bears');
    });

    it('should not wrap at either end', () => {
      pressFocused('ArrowDown');
      expect(focused()).toBe('vikings');
      pressFocused('Home');
      pressFocused('ArrowUp');
      expect(focused()).toBe('bears');
    });

    it('should jump with Home and End', () => {
      pressFocused('Home');
      expect(focused()).toBe('bears');
      pressFocused('End');
      expect(focused()).toBe('vikings');
    });

    it('should jump to the next option starting with a letter', () => {
      pressFocused('p');
      expect(focused()).toBe('packers');
      pressFocused('P');
      expect(focused()).toBe('panthers');
      pressFocused('l');
      expect(focused()).toBe('panthers');
    });

    it('should prevent the default of the keys it handles', () => {
      expect(pressFocused('ArrowUp').defaultPrevented).toBe(true);
      expect(pressFocused('x').defaultPrevented).toBe(false);
    });
  });

  describe('choosing', () => {
    beforeEach(async () => {
      el = await create();
    });

    it('should choose the focused option with Enter, then close and refocus the trigger', () => {
      const fieldChanges = record<SelectChangeDetail>('field-change');
      const changes = record<SelectChangeDetail>('change');
      trigger().click();
      pressFocused('ArrowDown');
      pressFocused('Enter');
      expect(el.value).toBe('west');
      expect(el.open).toBe(false);
      expect(triggerFocused()).toBe(true);
      expect(fieldChanges()).toEqual([{ name: 'conference', value: 'west' }]);
      expect(changes()).toEqual([{ name: 'conference', value: 'west' }]);
    });

    it('should choose with Space', () => {
      trigger().click();
      pressFocused('ArrowUp');
      const event = pressFocused(' ');
      expect(el.value).toBe('default');
      expect(event.defaultPrevented).toBe(true);
    });

    it('should choose a clicked option', () => {
      trigger().click();
      option('west').click();
      expect(el.value).toBe('west');
      expect(el.open).toBe(false);
    });

    it('should not fire when the selected option is chosen again', () => {
      const changes = record<SelectChangeDetail>('change');
      trigger().click();
      pressFocused('Enter');
      expect(el.open).toBe(false);
      expect(changes()).toEqual([]);
    });

    it('should ignore a click on a disabled option', async () => {
      option('west').disabled = true;
      trigger().click();
      option('west').click();
      expect(el.value).toBe('east');
      expect(el.open).toBe(true);
    });

    it('should select the next option starting with a letter on the closed trigger', () => {
      const changes = record<SelectChangeDetail>('change');
      trigger().focus();
      press(trigger(), 'w');
      expect(el.open).toBe(false);
      expect(el.value).toBe('west');
      expect(changes()).toEqual([{ name: 'conference', value: 'west' }]);
    });

    it('should update the selected option state', () => {
      trigger().click();
      option('west').click();
      expect(option('west').getAttribute('aria-selected')).toBe('true');
      expect(option('east').getAttribute('aria-selected')).toBe('false');
    });
  });

  describe('action options', () => {
    beforeEach(async () => {
      el = await create(
        conferences + '<wact-option value="new" action>+ Add Conference</wact-option>',
      );
    });

    it('should fire select-action and keep the value', () => {
      const actions = record<SelectActionDetail>('select-action');
      const changes = record<SelectChangeDetail>('change');
      trigger().click();
      option('new').click();
      expect(actions()).toEqual([{ value: 'new' }]);
      expect(changes()).toEqual([]);
      expect(el.value).toBe('east');
      expect(el.open).toBe(false);
      expect(triggerFocused()).toBe(true);
    });

    it('should be reachable with the arrow keys and chosen with Enter', () => {
      const actions = record<SelectActionDetail>('select-action');
      trigger().click();
      pressFocused('End');
      expect(focused()).toBe('new');
      pressFocused('Enter');
      expect(actions()).toEqual([{ value: 'new' }]);
    });

    it('should set the action apart with a separator', () => {
      expect(option('new').hasAttribute('separator')).toBe(true);
      expect(option('west').hasAttribute('separator')).toBe(false);
    });

    it('should not be picked by letters on the closed trigger', () => {
      press(trigger(), '+');
      expect(el.value).toBe('east');
    });
  });

  describe('empty label', () => {
    it('should show when there are only actions, followed by a separator', async () => {
      el = await create('<wact-option value="new" action>+ New League Team</wact-option>', {
        label: 'Team',
        placeholder: 'Choose a league team',
        'empty-label': 'No league teams yet',
      });
      expect(part('empty').hidden).toBe(false);
      expect(part('empty').textContent).toBe('No league teams yet');
      expect(part('empty').getAttribute('aria-disabled')).toBe('true');
      expect(option('new').hasAttribute('separator')).toBe(true);
    });

    it('should not be focusable; the action takes focus on open', async () => {
      el = await create('<wact-option value="new" action>+ New League Team</wact-option>', {
        label: 'Team',
        placeholder: 'Choose',
        'empty-label': 'No league teams yet',
      });
      trigger().click();
      expect(focused()).toBe('new');
    });

    it('should hide once there is an ordinary option', async () => {
      el = await create('<wact-option value="new" action>+ New</wact-option>', {
        label: 'Team',
        placeholder: 'Choose',
        'empty-label': 'No league teams yet',
      });
      el.insertAdjacentHTML('afterbegin', '<wact-option value="bears">Bears</wact-option>');
      await tick();
      expect(part('empty').hidden).toBe(true);
      expect(option('new').hasAttribute('separator')).toBe(true);
    });

    it('should leave a lone action without a separator when there is no empty label', async () => {
      el = await create('<wact-option value="new" action>+ New</wact-option>', {
        label: 'Team',
        placeholder: 'Choose',
      });
      expect(part('empty').hidden).toBe(true);
      expect(option('new').hasAttribute('separator')).toBe(false);
    });
  });

  describe('option groups', () => {
    beforeEach(async () => {
      el = await create(
        '<wact-optgroup label="East Conference">' +
          '<wact-option value="east-north" selected>North Division</wact-option>' +
          '<wact-option value="east-south">South Division</wact-option>' +
          '</wact-optgroup>' +
          '<wact-optgroup label="West Conference">' +
          '<wact-option value="west-north">North Division</wact-option>' +
          '</wact-optgroup>',
        { name: 'division', label: 'Division' },
      );
    });

    it('should include grouped options', () => {
      expect(el.options.map((o) => o.value)).toEqual(['east-north', 'east-south', 'west-north']);
      expect(el.value).toBe('east-north');
    });

    it('should move across groups, skipping their labels', () => {
      trigger().click();
      pressFocused('ArrowDown');
      pressFocused('ArrowDown');
      expect(focused()).toBe('west-north');
      pressFocused('Enter');
      expect(el.value).toBe('west-north');
    });
  });

  describe('state', () => {
    it('should not open or take focus while disabled', async () => {
      el = await create(conferences, { label: 'Conference', disabled: '' });
      expect(trigger().getAttribute('aria-disabled')).toBe('true');
      expect(trigger().hasAttribute('tabindex')).toBe(false);
      expect(part('field').classList.contains('disabled')).toBe(true);
      trigger().click();
      expect(el.open).toBe(false);
      el.setAttribute('open', '');
      expect(el.open).toBe(false);
    });

    it('should close when disabled while open', async () => {
      el = await create();
      trigger().click();
      el.disabled = true;
      expect(el.open).toBe(false);
      el.disabled = false;
      expect(trigger().getAttribute('tabindex')).toBe('0');
    });

    it('should describe the trigger by the help and error', async () => {
      el = await create(conferences, { label: 'Team', help: 'Prefilled from the last season' });
      expect(part('help').hidden).toBe(false);
      expect(part('help').textContent).toBe('Prefilled from the last season');
      expect(trigger().getAttribute('aria-describedby')).toBe('help error');
    });

    it('should keep a hidden label as the name, with the value bold', async () => {
      el = await create(conferences, { label: 'Bracket', 'hide-label': '' });
      expect(part('label-row').classList.contains('visually-hidden')).toBe(true);
      expect(part('label-text').textContent).toBe('Bracket');
      expect(trigger().getAttribute('aria-labelledby')).toBe('label');
    });
  });

  describe('validation', () => {
    const teams = '<wact-option value="bears">Bears</wact-option>';
    const required = { name: 'team', label: 'Team', placeholder: 'Choose', required: '' };

    it('should fail required with nothing selected', async () => {
      el = await create(teams, required);
      expect(el.checkValidity()).toBe(false);
      expect(el.validationMessage).toBe('Choose an option for "Team".');
      expect(trigger().getAttribute('aria-required')).toBe('true');
      expect(part('required').hidden).toBe(false);
      expect(part('required').getAttribute('aria-hidden')).toBe('true');
    });

    it('should show the error with reportValidity and mark the trigger invalid', async () => {
      el = await create(teams, required);
      expect(el.reportValidity()).toBe(false);
      expect(part('error').hidden).toBe(false);
      expect(part('error').textContent).toBe('Choose an option for "Team".');
      expect(trigger().getAttribute('aria-invalid')).toBe('true');
    });

    it('should clear a shown error once an option is chosen', async () => {
      el = await create(teams, required);
      el.reportValidity();
      trigger().click();
      option('bears').click();
      expect(el.error).toBe('');
      expect(trigger().hasAttribute('aria-invalid')).toBe(false);
    });

    it('should run the validator on the value', async () => {
      el = await create(conferences, { label: 'Conference' });
      el.validator = (value): string | null => (value === 'west' ? 'West is full' : null);
      expect(el.checkValidity()).toBe(true);
      el.value = 'west';
      expect(el.validationMessage).toBe('West is full');
    });

    it('should check a changed value when focus leaves the select', async () => {
      el = await create(conferences, { label: 'Conference' });
      el.validator = (value): string | null => (value === 'west' ? 'West is full' : null);
      trigger().click();
      option('west').click();
      expect(el.error).toBe('');
      outside.focus();
      expect(el.error).toBe('West is full');
    });

    it('should go back to its first value on form reset', async () => {
      el = await create();
      trigger().click();
      option('west').click();
      el.error = 'Oops';
      el.formResetCallback();
      expect(el.value).toBe('east');
      expect(el.error).toBe('');
    });

    it('should disable itself with a disabled fieldset', async () => {
      el = await create();
      el.formDisabledCallback(true);
      expect(trigger().getAttribute('aria-disabled')).toBe('true');
      el.formDisabledCallback(false);
      expect(trigger().hasAttribute('aria-disabled')).toBe(false);
    });
  });

  it('should resolve whenReady after connecting', async () => {
    const select = document.createElement('wact-select') as WACTSelect;
    const ready = select.whenReady();
    document.body.appendChild(select);
    await expect(ready).resolves.toBeUndefined();
    el = select;
  });
});

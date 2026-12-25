import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { FootballTeam } from '@whatsacomputertho/fbsim-core/web';
import { WACTTeamSkills, type TeamSkills } from '../../components/wact-team-skills.js';
import { WACTAccordion } from '../../components/wact-accordion.js';
import { WACTFormField, type FormFieldChangeDetail } from '../../components/wact-form-field.js';
import { WACTRatingField } from '../../components/wact-rating-field.js';
import { WACTForm } from '../../components/wact-form.js';
import { WACTIcon } from '../../components/wact-icon.js';

// A team built by fbsim-core; its JSON holds the skill structs the component takes.
const team = FootballTeam.fromOveralls('Bears', 'CHI', 70, 60);
const SKILLS = team.toJSON() as TeamSkills;
const OTHER = FootballTeam.fromOveralls('Lions', 'DET', 40, 80);
const OTHER_SKILLS = OTHER.toJSON() as TeamSkills;
OTHER.free();

const keys = (group: keyof TeamSkills): string[] => Object.keys(SKILLS[group]);

describe('WACTTeamSkills', () => {
  let el: WACTTeamSkills;

  beforeAll(() => {
    for (const ctor of [
      WACTTeamSkills,
      WACTAccordion,
      WACTFormField,
      WACTRatingField,
      WACTForm,
      WACTIcon,
    ]) {
      if (!customElements.get(ctor.tagName)) customElements.define(ctor.tagName, ctor);
    }
  });

  afterEach(() => {
    el?.remove();
  });

  const create = async (
    setup: (skills: WACTTeamSkills) => void = (s) => (s.value = SKILLS),
  ): Promise<WACTTeamSkills> => {
    el = document.createElement('wact-team-skills') as WACTTeamSkills;
    setup(el);
    document.body.appendChild(el);
    await el.whenReady();
    return el;
  };

  const accordions = (): WACTAccordion[] => [
    ...el.root.querySelectorAll<WACTAccordion>('wact-accordion'),
  ];
  const fields = (group?: string): WACTRatingField[] => [
    ...el.root.querySelectorAll<WACTRatingField>(
      group ? `wact-accordion[data-group="${group}"] wact-rating-field` : 'wact-rating-field',
    ),
  ];
  const field = (name: string): WACTRatingField =>
    el.root.querySelector(`wact-rating-field[name="${name}"]`) as WACTRatingField;
  const type = (target: WACTRatingField, text: string): void => {
    const input = target.root.querySelector('input') as HTMLInputElement;
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };

  it('should have the correct tag name', () => {
    expect(WACTTeamSkills.tagName).toBe('wact-team-skills');
  });

  describe('layout', () => {
    it('has Offense, Defense and Coach accordions, all collapsed', async () => {
      await create();
      expect(accordions().map((a) => a.getAttribute('label'))).toEqual([
        'Offense',
        'Defense',
        'Coach',
      ]);
      expect(accordions().every((a) => !a.hasAttribute('open'))).toBe(true);
    });

    it('has a rating field per fbsim-core skill, in fbsim-core’s order', async () => {
      await create();
      for (const group of ['offense', 'defense', 'coach'] as const) {
        expect(fields(group).map((f) => f.getAttribute('name'))).toEqual(
          keys(group).map((key) => `${group}.${key}`),
        );
      }
    });

    it('labels each field in words', async () => {
      await create();
      expect(field('offense.passing').getAttribute('label')).toBe('Passing');
      expect(field('offense.field_goals').getAttribute('label')).toBe('Field Goals');
      expect(field('offense.kick_return_defense').getAttribute('label')).toBe(
        'Kick Return Defense',
      );
      expect(field('defense.rush_defense').getAttribute('label')).toBe('Rush Defense');
      expect(field('coach.risk_taking').getAttribute('label')).toBe('Risk Taking');
      expect(field('coach.run_pass').getAttribute('label')).toBe('Run/Pass');
      expect(field('coach.up_tempo').getAttribute('label')).toBe('Up Tempo');
    });

    it('shows each skill’s value, 0 to 100', async () => {
      await create();
      expect(field('offense.passing').getAttribute('value')).toBe(String(SKILLS.offense.passing));
      expect(field('coach.run_pass').getAttribute('value')).toBe(String(SKILLS.coach.run_pass));
      expect(fields().every((f) => f.min === 0 && f.max === 100)).toBe(true);
    });

    it('opens the groups named in open', async () => {
      await create((s) => {
        s.setAttribute('open', 'offense coach');
        s.value = SKILLS;
      });
      expect(accordions().map((a) => a.hasAttribute('open'))).toEqual([true, false, true]);
    });

    it('opens and closes the groups again when open changes', async () => {
      await create((s) => {
        s.setAttribute('open', 'offense coach');
        s.value = SKILLS;
      });
      el.setAttribute('open', 'defense');
      expect(accordions().map((a) => a.hasAttribute('open'))).toEqual([false, true, false]);
      el.setAttribute('open', '');
      expect(accordions().every((a) => !a.hasAttribute('open'))).toBe(true);
    });

    it('passes heading-level to the accordions', async () => {
      await create((s) => {
        s.setAttribute('heading-level', '4');
        s.value = SKILLS;
      });
      expect(accordions().every((a) => a.getAttribute('heading-level') === '4')).toBe(true);
      el.removeAttribute('heading-level');
      expect(accordions().every((a) => !a.hasAttribute('heading-level'))).toBe(true);
    });

    it('is empty with no value', async () => {
      await create(() => {});
      expect(el.value).toBeNull();
      expect(fields()).toHaveLength(0);
      expect(accordions()).toHaveLength(3);
    });
  });

  describe('indicator', () => {
    it('defaults to bar on every field', async () => {
      await create();
      expect(el.indicator).toBe('bar');
      expect(fields().every((f) => f.getAttribute('indicator') === 'bar')).toBe(true);
    });

    it('passes grade or both to every field, and ignores other values', async () => {
      await create();
      el.indicator = 'grade';
      expect(fields().every((f) => f.getAttribute('indicator') === 'grade')).toBe(true);
      el.setAttribute('indicator', 'both');
      expect(fields().every((f) => f.getAttribute('indicator') === 'both')).toBe(true);
      el.setAttribute('indicator', 'stars');
      expect(el.indicator).toBe('bar');
      expect(fields().every((f) => f.getAttribute('indicator') === 'bar')).toBe(true);
    });
  });

  describe('readonly and disabled', () => {
    it('passes readonly to every field', async () => {
      await create((s) => {
        s.readOnly = true;
        s.value = SKILLS;
      });
      expect(fields().every((f) => f.hasAttribute('readonly'))).toBe(true);
      el.readOnly = false;
      expect(fields().some((f) => f.hasAttribute('readonly'))).toBe(false);
    });

    it('passes disabled to every field', async () => {
      await create();
      el.disabled = true;
      expect(fields().every((f) => f.hasAttribute('disabled'))).toBe(true);
    });
  });

  describe('value', () => {
    it('gives the skills back as fbsim-core’s structs', async () => {
      await create();
      expect(el.value).toEqual({
        offense: SKILLS.offense,
        defense: SKILLS.defense,
        coach: SKILLS.coach,
      });
    });

    it('takes a fbsim-core FootballTeam object as it is', async () => {
      await create((s) => (s.value = team));
      expect(el.value?.offense).toEqual(SKILLS.offense);
    });

    it('follows what the user types, and fires field-change named by skill', async () => {
      await create();
      const events: FormFieldChangeDetail[] = [];
      el.addEventListener('field-change', (e) => {
        const event = e as CustomEvent<FormFieldChangeDetail>;
        expect(event.bubbles).toBe(true);
        expect(event.composed).toBe(false);
        events.push(event.detail);
      });
      type(field('offense.passing'), '91');
      expect(events.at(-1)).toEqual({ name: 'offense.passing', value: '91', valueAsNumber: 91 });
      expect(el.value?.offense.passing).toBe(91);
      // Changing an attribute keeps what was typed.
      el.indicator = 'grade';
      expect(el.value?.offense.passing).toBe(91);
    });

    it('replaces the fields’ values when a new value is set', async () => {
      await create();
      type(field('offense.passing'), '91');
      el.value = OTHER_SKILLS;
      expect(field('offense.passing').getAttribute('value')).toBe(
        String(OTHER_SKILLS.offense.passing),
      );
      expect(el.value?.defense).toEqual(OTHER_SKILLS.defense);
    });

    it('copies the value it is given', async () => {
      const value = structuredClone(SKILLS);
      await create((s) => (s.value = value));
      value.offense.passing = 1;
      expect(el.value?.offense.passing).toBe(SKILLS.offense.passing);
    });
  });

  describe('validation', () => {
    it('is valid with fbsim-core’s values', async () => {
      await create();
      expect(el.checkValidity()).toBe(true);
      expect(el.reportValidity()).toBe(true);
    });

    it('reports an out-of-range value: opens its group and focuses it', async () => {
      await create();
      type(field('coach.risk_taking'), '140');
      expect(el.checkValidity()).toBe(false);
      expect(el.reportValidity()).toBe(false);
      const coach = accordions()[2];
      expect(coach.hasAttribute('open')).toBe(true);
      expect(accordions()[0].hasAttribute('open')).toBe(false);
      expect(field('coach.risk_taking').error).not.toBe('');
      expect(el.root.activeElement).toBe(field('coach.risk_taking'));
    });

    it('focus() opens the first group and focuses its first field', async () => {
      await create();
      el.focus();
      expect(accordions()[0].hasAttribute('open')).toBe(true);
      expect(el.root.activeElement).toBe(field(`offense.${keys('offense')[0]}`));
    });

    it('shows a host error under the accordions', async () => {
      await create();
      const error = el.root.getElementById('error') as HTMLElement;
      expect(error.hidden).toBe(true);
      el.error = 'Skills could not be saved';
      expect(error.hidden).toBe(false);
      expect(error.textContent).toBe('Skills could not be saved');
      el.error = '';
      expect(el.hasAttribute('error')).toBe(false);
      expect(error.hidden).toBe(true);
    });
  });

  it('is a field a wact-form finds, with its skills as the value', async () => {
    const form = document.createElement('wact-form') as WACTForm;
    el = document.createElement('wact-team-skills') as WACTTeamSkills;
    el.name = 'skills';
    el.value = SKILLS;
    form.append(el);
    document.body.append(form);
    await el.whenReady();
    expect(form.fields).toContain(el);
    expect((form.values.skills as TeamSkills).coach).toEqual(SKILLS.coach);
    form.remove();
  });
});

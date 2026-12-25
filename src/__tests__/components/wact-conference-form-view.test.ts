import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type {
  ConferenceFormIntent,
  WACTConferenceFormView,
} from '../../views/wact-conference-form-view.js';
import type { WACTFormField } from '../../components/wact-form-field.js';
import type { WACTButton } from '../../components/wact-button.js';
import { conferencesFixture } from '../fixtures/league.js';

// The conference form as the page drives it, on a pre-season made by fbsim-core: East has North
// (Bears, Vikings) and South (Lions, Packers), West one division (Saints, Rams).
const fixture = conferencesFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTConferenceFormView', () => {
  let el: WACTConferenceFormView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`conference-form-view__${id}`) as unknown as T;
  const rows = (): HTMLElement[] => Array.from(part('rows').children) as HTMLElement[];
  const field = (row: HTMLElement): WACTFormField =>
    row.querySelector('wact-form-field') as WACTFormField;
  const remove = (row: HTMLElement): WACTButton => row.querySelector('wact-button') as WACTButton;
  const routes: string[] = [];
  const intents: ConferenceFormIntent[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };
  const onIntent = (e: Event): void => {
    intents.push((e as CustomEvent<ConferenceFormIntent>).detail);
  };

  const show = async (): Promise<void> => {
    el.weeks = fixture.preSeason.weeks;
    el.teams = fixture.teams;
    el.conferences = fixture.preSeason.conferences;
    await flush();
  };
  const submit = (): void => {
    part('form').dispatchEvent(
      new CustomEvent('form-submit', { bubbles: true, detail: { values: {} } }),
    );
  };

  beforeEach(async () => {
    routes.length = 0;
    intents.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    document.addEventListener('wact-league-intent', onIntent);
    el = document.createElement('wact-conference-form-view') as WACTConferenceFormView;
    el.setAttribute('year', String(fixture.year));
    el.setAttribute('phase', 'pre-season');
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    document.removeEventListener('wact-league-intent', onIntent);
    el.remove();
  });

  it('shows placeholders, busy, until the conferences are set too', async () => {
    el.weeks = fixture.preSeason.weeks;
    el.teams = fixture.teams;
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('form').hidden).toBe(true);
  });

  describe('create', () => {
    it('starts empty, with divisions optional', async () => {
      await show();
      expect(part('header').getAttribute('heading')).toBe('Add Conference');
      expect(part('header').getAttribute('subheading')).toBe('2025 Season · Pre-Season');
      expect(part('form').getAttribute('submit-label')).toBe('Add Conference');
      expect(part<WACTFormField>('name').value).toBe('');
      expect(rows()).toHaveLength(0);
      expect(part('divisions-note').textContent).toContain('Optional.');
    });

    it('adds division rows, numbered, and focuses the new one', async () => {
      await show();
      part('add-division').click();
      part('add-division').click();
      expect(rows().map((row) => field(row).getAttribute('label'))).toEqual([
        'Division 1',
        'Division 2',
      ]);
      expect(field(rows()[0]).getAttribute('placeholder')).toBe('e.g., North Division');
      expect(remove(rows()[1]).getAttribute('tooltip')).toBe('Remove Division 2');
      expect(el.root.activeElement).toBe(field(rows()[1]));

      remove(rows()[0]).click();
      expect(rows()).toHaveLength(1);
      expect(field(rows()[0]).getAttribute('label')).toBe('Division 1');
      expect(el.root.activeElement).toBe(field(rows()[0]));
    });

    it('sends the conference and its divisions', async () => {
      await show();
      part<WACTFormField>('name').value = 'North';
      part('add-division').click();
      part('add-division').click();
      field(rows()[0]).value = 'Lakes';
      field(rows()[1]).value = 'Plains';
      submit();
      expect(intents).toEqual([
        {
          type: 'conference-create',
          year: 2025,
          name: 'North',
          divisions: [
            { index: null, name: 'Lakes' },
            { index: null, name: 'Plains' },
          ],
        },
      ]);
      expect(part('form').hasAttribute('busy')).toBe(true);
      el.settleAction('The league could not add it.');
      expect(part('form').hasAttribute('busy')).toBe(false);
      expect(part('form').getAttribute('error')).toBe('The league could not add it.');
    });

    it('gives a conference without divisions its one division', async () => {
      await show();
      part<WACTFormField>('name').value = 'North';
      submit();
      expect(intents[0]).toMatchObject({ divisions: [{ index: null, name: 'North' }] });
    });

    it("refuses another conference's name and a repeated division", async () => {
      await show();
      const name = part<WACTFormField>('name');
      expect(name.validator?.('east ', null)).toBe('Another conference is already named east.');
      expect(name.validator?.('North', null)).toBeNull();
      part('add-division').click();
      part('add-division').click();
      field(rows()[0]).value = 'Lakes';
      expect(field(rows()[1]).validator?.('lakes', null)).toBe('Another division has this name.');
    });

    it("goes back to the season's teams on Cancel", async () => {
      await show();
      part('form').dispatchEvent(new CustomEvent('form-cancel', { bubbles: true }));
      expect(routes).toEqual(['/league/seasons/2025/teams']);
    });
  });

  describe('edit', () => {
    beforeEach(() => el.setAttribute('mode', 'edit'));

    it('is prefilled, and keeps divisions with teams', async () => {
      el.conference = 0;
      await show();
      expect(part('header').getAttribute('heading')).toBe('Edit Conference');
      expect(part('form').getAttribute('submit-label')).toBe('Save Changes');
      expect(part<WACTFormField>('name').value).toBe('East');
      expect(rows().map((row) => field(row).value)).toEqual(['North', 'South']);
      expect(remove(rows()[0]).hasAttribute('disabled')).toBe(true);
      expect(remove(rows()[0]).getAttribute('description')).toBe(
        'Only empty divisions can be removed',
      );
      expect(part<WACTFormField>('name').validator?.('East', null)).toBeNull();
      expect(part('divisions-note').textContent).toContain('Only empty divisions');
    });

    it('sends the existing divisions by index, with new ones after', async () => {
      el.conference = 0;
      el.setAttribute('add-division', '');
      await show();
      expect(rows()).toHaveLength(3);
      field(rows()[1]).value = 'Southeast';
      field(rows()[2]).value = 'West';
      submit();
      expect(intents).toEqual([
        {
          type: 'conference-update',
          year: 2025,
          conference: 0,
          name: 'East',
          divisions: [
            { index: 0, name: 'North' },
            { index: 1, name: 'Southeast' },
            { index: null, name: 'West' },
          ],
        },
      ]);
    });

    it('keeps the one division of a conference that does not show it', async () => {
      el.conference = 1;
      await show();
      expect(rows()).toHaveLength(0);
      submit();
      expect(intents[0]).toMatchObject({ divisions: [{ index: 0, name: 'West' }] });

      // Naming divisions for it keeps its teams in the first.
      part('add-division').click();
      part('add-division').click();
      field(rows()[0]).value = 'Coast';
      field(rows()[1]).value = 'Desert';
      submit();
      expect(intents[1]).toMatchObject({
        divisions: [
          { index: 0, name: 'Coast' },
          { index: null, name: 'Desert' },
        ],
      });
    });

    it('returns to the conference on Cancel, and says so for one it lacks', async () => {
      el.conference = 1;
      await show();
      part('form').dispatchEvent(new CustomEvent('form-cancel', { bubbles: true }));
      expect(routes).toEqual(['/league/seasons/2025/conferences/1']);
      el.conference = 4;
      await flush();
      expect(part('missing').hidden).toBe(false);
      expect(part('form').hidden).toBe(true);
    });
  });
});

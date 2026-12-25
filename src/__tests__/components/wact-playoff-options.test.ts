import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import {
  FootballTeam,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
  Rng,
} from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonPlayoffOptions } from '@whatsacomputertho/fbsim-core/web';
import {
  WACTPlayoffOptions,
  type PlayoffOptionsChangeDetail,
} from '../../components/wact-playoff-options.js';
import { WACTSection } from '../../components/wact-section.js';
import { WACTFormField } from '../../components/wact-form-field.js';
import { WACTCheckbox } from '../../components/wact-checkbox.js';
import { WACTFeedbackRibbon } from '../../components/wact-feedback-ribbon.js';
import { WACTButton } from '../../components/wact-button.js';
import { WACTIcon } from '../../components/wact-icon.js';
import { WACTForm } from '../../components/wact-form.js';

// Seasons built by fbsim-core: eight teams in two conferences of four (two divisions each),
// and six teams in conferences of four and two. Their conference lists are what the
// component takes.
const NAMES = ['Bears', 'Lions', 'Packers', 'Vikings', 'Rams', 'Saints', 'Falcons', 'Seahawks'];

function buildSeason(sizes: number[]): LeagueSeason {
  const season = new LeagueSeason();
  let id = 0;
  ['East', 'West'].forEach((name, index) => {
    const conference = LeagueConference.withName(name);
    const half = sizes[index] / 2;
    ['North', 'South'].forEach((divisionName) => {
      const division = LeagueDivision.withName(`${name} ${divisionName}`);
      for (let i = 0; i < half; i++, id++) {
        season.addTeam(id, FootballTeam.fromOveralls(NAMES[id], NAMES[id].slice(0, 3), 60, 60));
        division.addTeam(id);
      }
      conference.addDivision(division);
    });
    season.addConference(conference);
  });
  return season;
}

type Conferences = WACTPlayoffOptions['conferences'];

const equal = buildSeason([4, 4]);
const EQUAL = equal.conferences as Conferences;
const unequal = buildSeason([4, 2]);
const UNEQUAL = unequal.conferences as Conferences;
unequal.free();

// The equal season, played to the end of the regular season, so fbsim-core can be asked
// whether it accepts a set of options.
const rng = Rng.fromSeed(5n);
equal.generateSchedule(
  {
    weeks: 7,
    shift: undefined,
    permute: undefined,
    division_games: undefined,
    conference_games: undefined,
    cross_conference_games: undefined,
  },
  rng,
);
equal.simRegularSeason(rng);
const coreAccepts = (options: LeagueSeasonPlayoffOptions): boolean => {
  try {
    equal.generatePlayoffs(options, rng);
    return true;
  } catch {
    return false;
  }
};

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

describe('WACTPlayoffOptions', () => {
  let el: WACTPlayoffOptions;

  beforeAll(() => {
    for (const ctor of [
      WACTPlayoffOptions,
      WACTSection,
      WACTFormField,
      WACTCheckbox,
      WACTFeedbackRibbon,
      WACTButton,
      WACTIcon,
      WACTForm,
    ]) {
      if (!customElements.get(ctor.tagName)) customElements.define(ctor.tagName, ctor);
    }
  });

  afterEach(() => {
    el?.remove();
    document.body.innerHTML = '';
  });

  const create = async (
    setup: (options: WACTPlayoffOptions) => void = () => {},
  ): Promise<WACTPlayoffOptions> => {
    el = document.createElement('wact-playoff-options') as WACTPlayoffOptions;
    setup(el);
    document.body.appendChild(el);
    await el.whenReady();
    return el;
  };

  const part = <T extends HTMLElement = HTMLElement>(id: string): T =>
    el.root.getElementById(id) as T;
  const count = (): WACTFormField => part<WACTFormField>('count');
  const brackets = (): WACTCheckbox => part<WACTCheckbox>('brackets');
  const winners = (): WACTCheckbox => part<WACTCheckbox>('winners');
  const countInput = (): HTMLInputElement =>
    count().root.getElementById('input') as HTMLInputElement;
  const type = (text: string): void => {
    countInput().value = text;
    countInput().dispatchEvent(new Event('input', { bubbles: true }));
  };
  const blur = (): void => {
    countInput().dispatchEvent(new Event('blur'));
  };
  const toggle = (box: WACTCheckbox): void => {
    (box.root.getElementById('input') as HTMLInputElement).click();
  };
  const changes = (): PlayoffOptionsChangeDetail[] => {
    const details: PlayoffOptionsChangeDetail[] = [];
    el.addEventListener('field-change', (e) =>
      details.push((e as CustomEvent<PlayoffOptionsChangeDetail>).detail),
    );
    return details;
  };

  it('should have the correct tag name', () => {
    expect(WACTPlayoffOptions.tagName).toBe('wact-playoff-options');
  });

  it('should create an open shadow root', async () => {
    await create();
    expect(el.root.mode).toBe('open');
  });

  describe('section', () => {
    it('is a section headed "Playoff Options" at level 2 by default', async () => {
      await create();
      const section = part<WACTSection>('section');
      expect(section.getAttribute('label')).toBe('Playoff Options');
      expect(section.getAttribute('heading-level')).toBe('2');
    });

    it('takes a label and a heading level', async () => {
      await create((o) => {
        o.label = 'Playoffs';
        o.setAttribute('heading-level', '3');
      });
      const section = part<WACTSection>('section');
      expect(section.getAttribute('label')).toBe('Playoffs');
      expect(section.getAttribute('heading-level')).toBe('3');
    });

    it('shows the note only when one is slotted', async () => {
      await create();
      expect(part('note').hidden).toBe(true);
      const note = document.createElement('span');
      note.slot = 'note';
      note.textContent = 'Can be changed in Season Settings until the playoffs start.';
      el.append(note);
      await flush();
      expect(part('note').hidden).toBe(false);
    });
  });

  describe('without conferences', () => {
    it('shows only Playoff Teams, league-wide, with no hint', async () => {
      await create((o) => (o.value = { num_playoff_teams: 4 }));
      expect(count().getAttribute('label')).toBe('Playoff Teams');
      expect(count().getAttribute('name')).toBe('num_playoff_teams');
      expect(count().value).toBe('4');
      expect(count().hasAttribute('hint')).toBe(false);
      expect(count().getAttribute('min')).toBe('2');
      expect(brackets().hidden).toBe(true);
      expect(winners().hidden).toBe(true);
    });

    it('hides the bracket options with a single conference', async () => {
      await create((o) => (o.conferences = EQUAL.slice(0, 1)));
      expect(brackets().hidden).toBe(true);
      expect(winners().hidden).toBe(true);
    });

    it('fills the options a partial value leaves out from the defaults', async () => {
      await create((o) => (o.value = { num_playoff_teams: 4 }));
      expect(el.value).toEqual({
        num_playoff_teams: 4,
        use_conference_brackets: false,
        playoff_teams_per_conference: 2,
        division_winners_guaranteed: false,
      });
    });

    it('copies the value in and out', async () => {
      const options = { num_playoff_teams: 6 };
      await create((o) => (o.value = options));
      options.num_playoff_teams = 8;
      expect(el.value.num_playoff_teams).toBe(6);
      const out = el.value;
      out.num_playoff_teams = 2;
      expect(el.value.num_playoff_teams).toBe(6);
    });

    it('updates num_playoff_teams as the user types and fires field-change', async () => {
      await create((o) => (o.value = { num_playoff_teams: 4 }));
      const seen = changes();
      type('6');
      expect(el.value.num_playoff_teams).toBe(6);
      expect(seen).toEqual([{ name: 'num_playoff_teams', value: 6 }]);
    });

    it('keeps the last number while the field is empty', async () => {
      await create((o) => (o.value = { num_playoff_teams: 4 }));
      const seen = changes();
      type('');
      expect(el.value.num_playoff_teams).toBe(4);
      expect(seen).toEqual([{ name: 'num_playoff_teams', value: null }]);
      expect(el.checkValidity()).toBe(false);
    });

    it('needs at least 2 teams', async () => {
      await create((o) => (o.value = { num_playoff_teams: 1 }));
      expect(el.reportValidity()).toBe(false);
      expect(count().error).toBe('Must be at least 2');
    });

    it('allows no more teams than the season has', async () => {
      await create((o) => {
        o.value = { num_playoff_teams: 10 };
        o.teamCount = 8;
      });
      expect(el.reportValidity()).toBe(false);
      expect(count().error).toBe('The season has only 8 teams');
      type('8');
      expect(el.checkValidity()).toBe(true);
    });

    it('checks no upper bound without a team count', async () => {
      await create((o) => (o.value = { num_playoff_teams: 40 }));
      expect(el.teamCount).toBeNull();
      expect(el.checkValidity()).toBe(true);
    });

    it('checks the error again when the team count changes', async () => {
      await create((o) => {
        o.value = { num_playoff_teams: 10 };
        o.teamCount = 8;
      });
      el.reportValidity();
      el.teamCount = 12;
      expect(count().error).toBe('');
    });

    it('shows its own error once the user leaves the field after a change', async () => {
      await create((o) => {
        o.value = { num_playoff_teams: 4 };
        o.teamCount = 8;
      });
      type('9');
      expect(count().error).toBe('');
      blur();
      expect(count().error).toBe('The season has only 8 teams');
    });
  });

  describe('with conferences, conference brackets on', () => {
    const on = { use_conference_brackets: true, playoff_teams_per_conference: 2 };

    it('edits the count per conference, with the hint', async () => {
      await create((o) => {
        o.conferences = EQUAL;
        o.value = { ...on, num_playoff_teams: 6 };
      });
      expect(count().getAttribute('name')).toBe('playoff_teams_per_conference');
      expect(count().getAttribute('hint')).toBe('per conference');
      expect(count().getAttribute('min')).toBe('2');
      expect(count().value).toBe('2');
      const seen = changes();
      type('3');
      expect(el.value.playoff_teams_per_conference).toBe(3);
      expect(el.value.num_playoff_teams).toBe(6);
      expect(seen).toEqual([{ name: 'playoff_teams_per_conference', value: 3 }]);
    });

    it('shows both options, with their help', async () => {
      await create((o) => {
        o.conferences = EQUAL;
        o.value = { ...on, division_winners_guaranteed: true };
      });
      expect(brackets().hidden).toBe(false);
      expect(brackets().checked).toBe(true);
      expect(brackets().disabled).toBe(false);
      expect(brackets().getAttribute('label')).toBe('Conference brackets');
      expect(brackets().help).toBe(
        'Each conference runs its own bracket; champions meet in a winners bracket. Needs ' +
          'conferences of equal size. Off: one combined bracket.',
      );
      expect(winners().hidden).toBe(false);
      expect(winners().checked).toBe(true);
      expect(winners().disabled).toBe(false);
      expect(winners().getAttribute('label')).toBe('Guarantee a spot for division winners');
      expect(winners().help).toBe(
        'Division winners are seeded first, then remaining spots go to the best records',
      );
    });

    it('names the conference when the count is more than it has', async () => {
      await create((o) => {
        o.conferences = EQUAL;
        o.value = { ...on, playoff_teams_per_conference: 5 };
      });
      expect(el.reportValidity()).toBe(false);
      expect(count().error).toBe('East has only 4 teams');
    });

    it('fires field-change when division winners is toggled', async () => {
      await create((o) => {
        o.conferences = EQUAL;
        o.value = on;
      });
      const seen = changes();
      toggle(winners());
      expect(el.value.division_winners_guaranteed).toBe(true);
      expect(seen).toEqual([{ name: 'division_winners_guaranteed', value: true }]);
    });
  });

  describe('with conferences, one combined bracket', () => {
    const off = {
      use_conference_brackets: false,
      num_playoff_teams: 4,
      playoff_teams_per_conference: 2,
      division_winners_guaranteed: true,
    };

    it('edits the league-wide count, without the hint', async () => {
      await create((o) => {
        o.conferences = EQUAL;
        o.value = off;
      });
      expect(count().getAttribute('name')).toBe('num_playoff_teams');
      expect(count().hasAttribute('hint')).toBe(false);
      expect(count().value).toBe('4');
      expect(brackets().checked).toBe(false);
    });

    it('disables and clears division winners, which only affect conference brackets', async () => {
      await create((o) => {
        o.conferences = EQUAL;
        o.value = off;
      });
      expect(winners().disabled).toBe(true);
      expect(winners().checked).toBe(false);
      expect(winners().help).toBe('Applies only to conference brackets.');
      expect(el.value.division_winners_guaranteed).toBe(false);
    });

    it('clears division winners when the user turns conference brackets off', async () => {
      await create((o) => {
        o.conferences = EQUAL;
        o.value = { ...off, use_conference_brackets: true };
      });
      expect(winners().checked).toBe(true);
      const seen = changes();
      toggle(brackets());
      expect(seen).toEqual([
        { name: 'use_conference_brackets', value: false },
        { name: 'division_winners_guaranteed', value: false },
      ]);
      expect(winners().checked).toBe(false);
      expect(el.value.division_winners_guaranteed).toBe(false);
      // Turning brackets back on leaves it cleared, for the user to choose again.
      toggle(brackets());
      expect(winners().checked).toBe(false);
      expect(winners().disabled).toBe(false);
      expect(el.value.division_winners_guaranteed).toBe(false);
    });

    it('fires no division winners change when it was already clear', async () => {
      await create((o) => {
        o.conferences = EQUAL;
        o.value = { ...off, use_conference_brackets: true, division_winners_guaranteed: false };
      });
      const seen = changes();
      toggle(brackets());
      expect(seen).toEqual([{ name: 'use_conference_brackets', value: false }]);
    });

    it('switches the count between the two brackets, keeping each', async () => {
      await create((o) => {
        o.conferences = EQUAL;
        o.value = off;
      });
      const seen = changes();
      toggle(brackets());
      expect(seen).toEqual([{ name: 'use_conference_brackets', value: true }]);
      expect(count().value).toBe('2');
      expect(count().getAttribute('hint')).toBe('per conference');
      expect(winners().disabled).toBe(false);
      toggle(brackets());
      expect(count().value).toBe('4');
      expect(el.value).toEqual({ ...off, division_winners_guaranteed: false });
    });

    it('checks the shown error against the new bracket after a switch', async () => {
      await create((o) => {
        o.conferences = EQUAL;
        o.teamCount = 8;
        o.value = { ...off, num_playoff_teams: 6, playoff_teams_per_conference: 6 };
      });
      expect(el.reportValidity()).toBe(true);
      toggle(brackets());
      // The per-conference count of 6 is shown with its error only once the user asks.
      expect(el.reportValidity()).toBe(false);
      expect(count().error).toBe('East has only 4 teams');
      toggle(brackets());
      expect(count().error).toBe('');
    });
  });

  describe('conferences of different sizes', () => {
    it('disables conference brackets with the reason and reports them off', async () => {
      await create((o) => {
        o.conferences = UNEQUAL;
        o.value = { use_conference_brackets: true, num_playoff_teams: 4 };
      });
      expect(brackets().disabled).toBe(true);
      expect(brackets().checked).toBe(false);
      expect(brackets().help).toBe(
        'Unavailable: East has 4 teams and West has 2. Conference brackets need ' +
          'conferences of equal size.',
      );
      expect(count().getAttribute('name')).toBe('num_playoff_teams');
      expect(winners().disabled).toBe(true);
      expect(el.value.use_conference_brackets).toBe(false);
    });

    it('brings the setting back once the conferences are equal', async () => {
      await create((o) => {
        o.conferences = UNEQUAL;
        o.value = { use_conference_brackets: true };
      });
      el.conferences = EQUAL;
      expect(brackets().disabled).toBe(false);
      expect(brackets().checked).toBe(true);
      expect(el.value.use_conference_brackets).toBe(true);
    });

    it('copies the conferences', async () => {
      const conferences = structuredClone(EQUAL);
      await create((o) => (o.conferences = conferences));
      conferences.pop();
      expect(el.conferences).toHaveLength(2);
    });
  });

  describe('locked', () => {
    it('disables every field and shows the lock notice first', async () => {
      await create((o) => {
        o.conferences = EQUAL;
        o.value = { use_conference_brackets: true };
        o.locked = true;
      });
      expect(count().hasAttribute('disabled')).toBe(true);
      expect(brackets().disabled).toBe(true);
      expect(winners().disabled).toBe(true);
      const locked = part<WACTFeedbackRibbon>('locked');
      expect(locked.hidden).toBe(false);
      expect(locked.tone).toBe('locked');
      expect(locked.textContent).toBe('Playoff settings are locked once the bracket is generated.');
      expect(locked.compareDocumentPosition(part('section'))).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });

    it('disables every field without the lock notice while only disabled', async () => {
      await create((o) => {
        o.conferences = EQUAL;
        o.disabled = true;
      });
      expect(count().hasAttribute('disabled')).toBe(true);
      expect(brackets().disabled).toBe(true);
      expect(winners().disabled).toBe(true);
      expect(part('locked').hidden).toBe(true);
      el.disabled = false;
      expect(count().hasAttribute('disabled')).toBe(false);
    });

    it('takes a locked message and unlocks', async () => {
      await create((o) => {
        o.locked = true;
        o.lockedMessage = 'Locked for this season.';
      });
      expect(part('locked').textContent).toBe('Locked for this season.');
      el.locked = false;
      expect(part('locked').hidden).toBe(true);
      expect(count().hasAttribute('disabled')).toBe(false);
    });

    it('keeps the bracket options off while unlocked conferences stay unequal', async () => {
      await create((o) => {
        o.conferences = UNEQUAL;
        o.locked = true;
      });
      el.locked = false;
      expect(brackets().disabled).toBe(true);
    });
  });

  describe('agrees with fbsim-core', () => {
    const cases: LeagueSeasonPlayoffOptions[] = [];
    for (let n = 0; n <= 10; n++) {
      cases.push({
        num_playoff_teams: n,
        use_conference_brackets: false,
        playoff_teams_per_conference: 2,
        division_winners_guaranteed: false,
      });
    }
    for (let n = 0; n <= 6; n++) {
      for (const division_winners_guaranteed of [false, true]) {
        cases.push({
          num_playoff_teams: 4,
          use_conference_brackets: true,
          playoff_teams_per_conference: n,
          division_winners_guaranteed,
        });
      }
    }

    it.each(cases.map((options) => [JSON.stringify(options), options] as const))(
      'accepts %s only when generatePlayoffs does',
      async (_label, options) => {
        await create((o) => {
          o.conferences = EQUAL;
          o.teamCount = (equal.teams as Map<number, unknown>).size;
          o.value = options;
        });
        expect(el.checkValidity()).toBe(coreAccepts(el.value));
      },
    );
  });

  describe('as a field of wact-form', () => {
    it('is found as a field and gives its value under its name', async () => {
      const form = document.createElement('wact-form') as WACTForm;
      document.body.append(form);
      await create((o) => {
        o.name = 'playoffs';
        o.value = { num_playoff_teams: 4 };
      });
      form.append(el);
      expect(form.values).toEqual({ playoffs: el.value });
    });

    it('shows a host error under Playoff Teams', async () => {
      await create();
      el.error = 'Too many byes';
      expect(count().error).toBe('Too many byes');
      el.error = '';
      expect(count().error).toBe('');
    });

    it('focuses Playoff Teams', async () => {
      await create();
      el.focus();
      expect(el.root.activeElement).toBe(count());
    });
  });
});

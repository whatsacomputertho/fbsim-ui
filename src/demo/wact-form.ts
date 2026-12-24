import '../register.js';
import type { FormSubmitDetail, WACTForm } from '../components/wact-form.js';
import type { WACTFormField } from '../components/wact-form-field.js';

await customElements.whenDefined('wact-form');

const log = document.getElementById('event-log');
const show = (text: string): void => {
  if (log) log.textContent = text;
};

document.addEventListener('form-submit', (e) => {
  show(`form-submit: ${JSON.stringify((e as CustomEvent<FormSubmitDetail>).detail.values)}`);
});
document.addEventListener('form-cancel', () => show('form-cancel'));

// Rules 2: a rule the attributes cannot say, on one field.
const takenNames = ['East Conference', 'West Conference'];
const unique = document.getElementById('unique-name') as WACTFormField;
unique.validator = (value: string): string =>
  takenNames.includes(value.trim()) ? 'A conference with this name already exists' : '';

// Rules 3: a rule across fields, on the form.
const smallestConference = 4;
const playoff = document.getElementById('playoff-form') as WACTForm;
playoff.validator = (values): Record<string, string> =>
  values.conferenceBrackets && (values.playoffTeams as number) > smallestConference
    ? { playoffTeams: `East Conference has only ${smallestConference} teams` }
    : {};

// Submit failed, then busy: the host sets error or busy after form-submit.
const schedule = document.getElementById('schedule-form') as WACTForm;
schedule.addEventListener('form-submit', (e) => {
  const weeks = (e as CustomEvent<FormSubmitDetail>).detail.values.weeks as number;
  schedule.busy = true;
  setTimeout(() => {
    schedule.busy = false;
    if (weeks > 9) {
      schedule.error = `Couldn't generate the schedule: 4 teams can't fill ${weeks} weeks.`;
    } else {
      show(`Generated a ${weeks}-week schedule.`);
    }
  }, 1500);
});

import '../register.js';
import type { ConferenceFormIntent } from '../views/wact-conference-form-view.js';
import { WACTConferenceFormView } from '../views/wact-conference-form-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTConferenceFormView.tagName)]);
const { YEAR, change, seasonValues } = await import('./league-conferences.js');

const view = document.getElementById('conference-form-view') as WACTConferenceFormView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;
// ?edit edits East (?conference=1 for West); ?add-division starts with a new empty division.
const params = new URLSearchParams(location.search);

function show(): void {
  const values = seasonValues();
  view.weeks = values.weeks;
  view.teams = values.teams;
  view.conferences = values.conferences;
}

view.year = YEAR;
view.phase = 'pre-season';
if (params.has('edit')) {
  view.mode = 'edit';
  view.conference = Number(params.get('conference') ?? 0);
  if (params.has('add-division')) view.setAttribute('add-division', '');
}
show();

view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});
view.addEventListener('wact-league-intent', async (event) => {
  const intent = (event as CustomEvent<ConferenceFormIntent>).detail;
  log.textContent = `wact-league-intent ${JSON.stringify(intent)}`;
  const error = await change(intent, fail.checked);
  view.settleAction(error);
  if (error) return;
  const names = seasonValues().conferences.map(
    (c) => `${c.name} (${c.divisions.map((d) => d.name).join(', ')})`,
  );
  log.textContent = `Saved. The season's conferences: ${names.join('; ')}. The league page would now open the conference.`;
  show();
});

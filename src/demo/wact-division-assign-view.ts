import '../register.js';
import type { SeasonTeamIntent } from '../views/season-teams.js';
import { WACTDivisionAssignView } from '../views/wact-division-assign-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTDivisionAssignView.tagName)]);
const { YEAR, change, seasonValues, startWith } = await import('./league-conferences.js');

const view = document.getElementById('division-assign-view') as WACTDivisionAssignView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;
// ?conference=1&division=0 assigns to West; ?fresh starts with no team placed; ?full with every
// team in North Division.
const params = new URLSearchParams(location.search);
if (params.has('fresh')) startWith('fresh');
if (params.has('full')) startWith('full');

function show(): void {
  const values = seasonValues();
  view.weeks = values.weeks;
  view.teams = values.teams;
  view.conferences = values.conferences;
  view.standings = values.standings;
}

view.year = YEAR;
view.phase = 'pre-season';
view.conference = Number(params.get('conference') ?? 0);
view.division = Number(params.get('division') ?? 0);
show();

view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});
view.addEventListener('wact-league-intent', async (event) => {
  const intent = (event as CustomEvent<SeasonTeamIntent>).detail;
  log.textContent = `wact-league-intent ${JSON.stringify(intent)}`;
  const error = await change(intent, fail.checked);
  view.settleAction(error);
  if (error) return;
  log.textContent = 'Assigned. The league page would now return to the conference.';
  // The page would leave; the demo stays, showing the team in its new division.
  show();
});

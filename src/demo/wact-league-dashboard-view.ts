import '../register.js';
import type { SeasonCreateIntent } from '../views/season-create.js';
import type { LeagueSaveIntent } from '../views/wact-league-dashboard-view.js';
import { WACTLeagueDashboardView } from '../views/wact-league-dashboard-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTLeagueDashboardView.tagName)]);
const { createSeason, leagueTeamsValues, leagueValues, saveLeague, startLeague } =
  await import('./league-seasons.js');

const view = document.getElementById('league-dashboard-view') as WACTLeagueDashboardView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;
// ?complete: the current season is complete; ?empty: a new league; ?no-save: no file export.
const params = new URLSearchParams(location.search);
startLeague(params.has('empty') ? 'empty' : params.has('complete') ? 'complete' : 'under-way');
view.saveable = !params.has('no-save');

function show(): void {
  const { current, seasons } = leagueValues();
  const { teams, championships } = leagueTeamsValues();
  view.teams = teams;
  view.championships = championships;
  view.current = current;
  view.seasons = seasons;
}
show();

view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});
view.addEventListener('wact-league-intent', async (event) => {
  const intent = (event as CustomEvent<LeagueSaveIntent | SeasonCreateIntent>).detail;
  log.textContent = `wact-league-intent ${JSON.stringify(intent)}`;
  if (intent.type === 'league-save') {
    const error = await saveLeague(fail.checked);
    view.settleAction(error);
    if (!error) log.textContent = 'Saved: the page would write League.toJSON() to the file.';
    return;
  }
  const error = await createSeason(intent, fail.checked);
  view.settleAction(error);
  if (error) return;
  log.textContent = `Started the ${leagueValues().current?.year} season.`;
  show();
});

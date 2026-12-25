import '../register.js';
import type { SeasonCreateIntent } from '../views/wact-season-list-view.js';
import { WACTSeasonListView } from '../views/wact-season-list-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTSeasonListView.tagName)]);
const { createSeason, leagueValues, startLeague } = await import('./league-seasons.js');

const view = document.getElementById('season-list-view') as WACTSeasonListView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;
// ?none: the league has no current season; ?complete: its current season is complete.
const params = new URLSearchParams(location.search);
startLeague(params.has('none') ? 'none' : params.has('complete') ? 'complete' : 'under-way');

function show(): void {
  const { current, seasons } = leagueValues();
  view.current = current;
  view.seasons = seasons;
}
show();

view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});
view.addEventListener('wact-league-intent', async (event) => {
  const intent = (event as CustomEvent<SeasonCreateIntent>).detail;
  log.textContent = `wact-league-intent ${JSON.stringify(intent)}`;
  const error = await createSeason(intent, fail.checked);
  view.settleAction(error);
  if (error) return;
  const { current } = leagueValues();
  log.textContent = `Started the ${current?.year} season with ${current?.teams.size ?? 0} teams. The league page would now open it.`;
  show();
});

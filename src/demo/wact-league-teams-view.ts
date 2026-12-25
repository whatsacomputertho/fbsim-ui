import '../register.js';
import { WACTLeagueTeamsView } from '../views/wact-league-teams-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTLeagueTeamsView.tagName)]);
const { addLeagueTeam, leagueTeamsValues, startLeague } = await import('./league-seasons.js');

const view = document.getElementById('league-teams-view') as WACTLeagueTeamsView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;
// ?empty: a new league with no teams and no seasons.
startLeague(new URLSearchParams(location.search).has('empty') ? 'empty' : 'under-way');

function show(): void {
  const { teams, seasons, championships } = leagueTeamsValues();
  view.teams = teams;
  view.seasons = seasons;
  view.championships = championships;
}
show();

view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});
view.addEventListener('wact-league-intent', async (event) => {
  log.textContent = `wact-league-intent ${JSON.stringify((event as CustomEvent).detail)}`;
  const error = await addLeagueTeam(fail.checked);
  view.settleAction(error);
  if (error) return;
  log.textContent = 'Added a league team. It gets a name when it joins a season.';
  show();
});

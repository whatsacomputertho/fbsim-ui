import '../register.js';
import { WACTLeagueTeamView } from '../views/wact-league-team-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTLeagueTeamView.tagName)]);
const { leagueTeamValues, startLeague } = await import('./league-seasons.js');

const view = document.getElementById('league-team-view') as WACTLeagueTeamView;
const log = document.getElementById('event-log') as HTMLElement;
const picker = document.getElementById('team-picker') as HTMLSelectElement;
// ?team=N opens league team N (0–3).
startLeague('under-way');

function show(id: number): void {
  view.team = id;
  Object.assign(view, leagueTeamValues(id));
  picker.value = String(id);
}
show(Number(new URLSearchParams(location.search).get('team') ?? 0) || 0);

picker.addEventListener('change', () => show(Number(picker.value)));
view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});

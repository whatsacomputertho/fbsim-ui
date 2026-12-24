import '../register.js';
import type { SeasonTeamIntent } from '../components/league/season-teams.js';
import { WACTSeasonTeamView } from '../components/league/wact-season-team-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTSeasonTeamView.tagName)]);
const { changeTeams, currentSeason, pictureEntry, preSeason } = await import('./league-teams.js');

const view = document.getElementById('season-team-view') as WACTSeasonTeamView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;
// ?team=3 opens another team; ?pre opens the team in the 2026 pre-season.
const params = new URLSearchParams(location.search);
const pre = params.has('pre');
const team = Number(params.get('team')) || 0;

function show(): void {
  const season = pre ? preSeason() : currentSeason();
  view.setAttribute('year', String(season.year));
  view.setAttribute('team', String(team));
  view.weeks = season.weeks;
  view.teams = season.teams;
  view.conferences = season.conferences;
  view.standings = season.standings;
  view.picture = pre ? null : pictureEntry(team);
}

view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});

view.addEventListener('wact-league-intent', (event) => {
  const intent = (event as CustomEvent<SeasonTeamIntent>).detail;
  log.textContent = `wact-league-intent ${JSON.stringify(intent)}`;
  void changeTeams(intent, fail.checked).then((error) => {
    show();
    view.settleAction(error);
  });
});

show();

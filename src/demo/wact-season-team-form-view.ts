import '../register.js';
import type { SeasonTeamIntent } from '../components/league/season-teams.js';
import { WACTSeasonTeamFormView } from '../components/league/wact-season-team-form-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTSeasonTeamFormView.tagName)]);
const { changeTeams, leagueTeamsLatest, preSeason } = await import('./league-teams.js');

const view = document.getElementById('season-team-form-view') as WACTSeasonTeamFormView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;
// ?conference=1 adds the team to the West Conference; ?new shows a league with no teams yet.
const params = new URLSearchParams(location.search);
const conference = params.get('conference');

function show(): void {
  const season = preSeason();
  view.setAttribute('year', String(season.year));
  if (conference !== null) view.setAttribute('conference', conference);
  view.weeks = season.weeks;
  view.teams = params.has('new') ? new Map() : season.teams;
  view.conferences = season.conferences;
  view.leagueTeams = params.has('new') ? new Map() : leagueTeamsLatest();
}

view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});

view.addEventListener('wact-league-intent', (event) => {
  const intent = (event as CustomEvent<SeasonTeamIntent>).detail;
  log.textContent = `wact-league-intent ${JSON.stringify({ ...intent, team: intent.type === 'season-team-add' ? intent.team.name : undefined })}`;
  void changeTeams(intent, fail.checked).then((error) => {
    view.settleAction(error);
    // The league page would go back to the teams; here the form shows the teams still to add.
    if (!error) {
      log.textContent = 'Added. The league page would now open the season teams.';
      show();
    }
  });
});

show();

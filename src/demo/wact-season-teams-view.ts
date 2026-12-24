import '../register.js';
import type { SeasonSimIntent } from '../components/league/season-actions.js';
import { WACTSeasonTeamsView } from '../components/league/wact-season-teams-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTSeasonTeamsView.tagName)]);
const { currentSeason, preSeason, simulate } = await import('./league-teams.js');

const view = document.getElementById('season-teams-view') as WACTSeasonTeamsView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;
// ?pre shows the 2026 pre-season; otherwise the 2025 season, under way.
const pre = new URLSearchParams(location.search).has('pre');

function show(): void {
  const season = pre ? preSeason() : currentSeason();
  view.setAttribute('year', String(season.year));
  view.weeks = season.weeks;
  view.teams = season.teams;
  view.conferences = season.conferences;
  view.standings = season.standings;
}

view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});

view.addEventListener('wact-league-intent', (event) => {
  const intent = (event as CustomEvent<SeasonSimIntent>).detail;
  log.textContent = `wact-league-intent ${JSON.stringify(intent)}`;
  void simulate(intent, fail.checked).then((error) => {
    show();
    view.settleAction(error);
  });
});

show();

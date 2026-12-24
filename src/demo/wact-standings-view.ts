import '../register.js';
import type { LeagueTeamRecord } from '@whatsacomputertho/fbsim-core/web';
import type { SeasonSimIntent } from '../views/season-actions.js';
import { WACTStandingsView } from '../views/wact-standings-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTStandingsView.tagName)]);
const teamsDemo = await import('./league-teams.js');
const playoffsDemo = await import('./league-playoffs.js');
const conferencesDemo = await import('./league-conferences.js');

const view = document.getElementById('standings-view') as WACTStandingsView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;
/*
 * By default East has a North and a South division, so the Conference / Division tabs show.
 * ?conferences: two conferences of one division each, and the menu's simulate actions play the
 * season. ?league: a season without conferences, one league table.
 */
const params = new URLSearchParams(location.search);

view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});

if (params.has('conferences')) {
  const show = (): void => {
    const values = teamsDemo.currentSeason();
    view.year = values.year;
    view.weeks = values.weeks;
    view.teams = values.teams;
    view.conferences = values.conferences;
    view.standings = values.standings;
  };
  show();
  view.addEventListener('wact-league-intent', async (event) => {
    const intent = (event as CustomEvent<SeasonSimIntent>).detail;
    log.textContent = `wact-league-intent ${JSON.stringify(intent)}`;
    const error = await teamsDemo.simulate(intent, fail.checked);
    if (!error) show();
    view.settleAction(error);
  });
} else {
  if (params.has('league')) {
    const { season } = playoffsDemo.playedSeason(false);
    const values = playoffsDemo.seasonValues(season);
    view.year = playoffsDemo.YEAR;
    view.weeks = values.weeks;
    view.teams = values.teams;
    view.conferences = values.conferences;
    view.standings = season.standings as [number, LeagueTeamRecord][];
  } else {
    const values = conferencesDemo.seasonValues(true);
    view.year = conferencesDemo.YEAR;
    view.weeks = values.weeks;
    view.teams = values.teams;
    view.conferences = values.conferences;
    view.standings = values.standings;
  }
  view.addEventListener('wact-league-intent', (event) => {
    log.textContent = `wact-league-intent ${JSON.stringify((event as CustomEvent).detail)}`;
    view.settleAction('This season does not simulate in the demo: open it with ?conferences.');
  });
}

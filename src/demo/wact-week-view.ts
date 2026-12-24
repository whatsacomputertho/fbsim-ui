import '../register.js';
import type { SeasonSimIntent } from '../components/league/season-actions.js';
import { WACTWeekView } from '../components/league/wact-week-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTWeekView.tagName)]);
const { YEAR, simulate, teams, weeks } = await import('./league-season.js');

const view = document.getElementById('week-view') as WACTWeekView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;

function show(week: number): void {
  view.setAttribute('year', String(YEAR));
  view.setAttribute('week', String(week));
  view.teams = teams();
  view.weeks = weeks();
}

// The pager's routes change the week here; every other route is only logged.
view.addEventListener('breadcrumb-navigate', (event) => {
  const { route } = (event as CustomEvent<{ route: string }>).detail;
  log.textContent = `breadcrumb-navigate ${route}`;
  const week = /\/weeks\/(\d+)$/.exec(route);
  if (week) show(Number(week[1]));
});

view.addEventListener('wact-league-intent', (event) => {
  const intent = (event as CustomEvent<SeasonSimIntent>).detail;
  log.textContent = `wact-league-intent ${JSON.stringify(intent)}`;
  void simulate(intent, fail.checked).then((error) => {
    view.weeks = weeks();
    view.settleAction(error);
  });
});

// ?week=7 opens that week.
show(Number(new URLSearchParams(location.search).get('week')) || 8);

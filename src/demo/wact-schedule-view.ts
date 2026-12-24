import '../register.js';
import type { SeasonSimIntent } from '../components/league/season-actions.js';
import { WACTScheduleView } from '../components/league/wact-schedule-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTScheduleView.tagName)]);
const { YEAR, simulate, teams, weeks } = await import('./league-season.js');

const view = document.getElementById('schedule-view') as WACTScheduleView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;

view.setAttribute('year', String(YEAR));
view.teams = teams();
// ?empty shows a season with no schedule yet.
view.weeks = new URLSearchParams(location.search).has('empty') ? [] : weeks();

view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});

view.addEventListener('wact-league-intent', (event) => {
  const intent = (event as CustomEvent<SeasonSimIntent>).detail;
  log.textContent = `wact-league-intent ${JSON.stringify(intent)}`;
  void simulate(intent, fail.checked).then((error) => {
    view.weeks = weeks();
    view.settleAction(error);
  });
});

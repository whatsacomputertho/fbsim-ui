import '../register.js';
import { WACTConferenceView } from '../views/wact-conference-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTConferenceView.tagName)]);
const { YEAR, seasonValues } = await import('./league-conferences.js');

const view = document.getElementById('conference-view') as WACTConferenceView;
const log = document.getElementById('event-log') as HTMLElement;
// ?regular-season shows the season scheduled and three weeks played; ?conference=1 shows West.
const params = new URLSearchParams(location.search);
const played = params.has('regular-season');
const values = seasonValues(played);

view.year = YEAR;
view.conference = Number(params.get('conference') ?? 0);
view.phase = played ? 'regular-season' : 'pre-season';
view.weeks = values.weeks;
view.teams = values.teams;
view.conferences = values.conferences;
view.standings = values.standings;

view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});

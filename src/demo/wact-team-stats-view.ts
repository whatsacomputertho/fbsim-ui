import '../register.js';
import { WACTTeamStatsView } from '../components/league/wact-team-stats-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTTeamStatsView.tagName)]);
const { currentSeason } = await import('./league-teams.js');

const view = document.getElementById('team-stats-view') as WACTTeamStatsView;
const log = document.getElementById('event-log') as HTMLElement;
// ?all-time shows the league's history (this league has one season); ?category=rushing opens a tab.
const params = new URLSearchParams(location.search);
const season = currentSeason();

view.setAttribute('year', String(season.year));
if (params.has('all-time')) {
  view.setAttribute('scope', 'all-time');
  view.years = [season.year];
}
const category = params.get('category');
if (category) view.setAttribute('category', category);
view.weeks = season.weeks;
view.teams = season.teams;

view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});

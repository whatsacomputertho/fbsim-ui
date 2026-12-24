import '../register.js';
import { Rng } from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonPlayoffs } from '@whatsacomputertho/fbsim-core/web';
import type { SeasonSimIntent } from '../views/season-actions.js';
import { WACTPlayoffBracketView } from '../views/wact-playoff-bracket-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTPlayoffBracketView.tagName)]);
const { YEAR, PLAYOFF_SEED, demoOptions, playedSeason, playoffsComplete, seasonValues, simulate } =
  await import('./league-playoffs.js');

const view = document.getElementById('playoff-bracket-view') as WACTPlayoffBracketView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;
// ?conferences: conference brackets feeding the winners bracket; ?combined: one bracket across
// both conferences; ?pending: just generated, no game played.
const params = new URLSearchParams(location.search);
const conferences = params.has('conferences') || params.has('combined');
const { season, rng } = playedSeason(conferences);
const options = demoOptions(conferences);
if (params.has('combined')) options.use_conference_brackets = false;
season.generatePlayoffs(options, Rng.fromSeed(PLAYOFF_SEED));
// The first game of the first round is played, unless the bracket is to show untouched.
if (!params.has('pending')) season.simPlayoffMatchup(0, 0, 0, rng);

function show(): void {
  const values = seasonValues(season);
  view.year = YEAR;
  view.phase = playoffsComplete(season) ? 'complete' : 'playoffs';
  view.weeks = values.weeks;
  view.teams = values.teams;
  view.conferences = values.conferences;
  view.playoffs = season.playoffs as LeagueSeasonPlayoffs;
}
show();

view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});
view.addEventListener('wact-league-intent', async (event) => {
  const intent = (event as CustomEvent<SeasonSimIntent>).detail;
  log.textContent = `wact-league-intent ${JSON.stringify(intent)}`;
  const error = await simulate(season, rng, intent, fail.checked);
  if (!error) show();
  view.settleAction(error);
});

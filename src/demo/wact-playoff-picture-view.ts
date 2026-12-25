import '../register.js';
import type { PlayoffPicture } from '@whatsacomputertho/fbsim-core/web';
import type { SeasonPhase, SeasonSimIntent } from '../views/season-actions.js';
import { WACTPlayoffPictureView } from '../views/wact-playoff-picture-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTPlayoffPictureView.tagName)]);
const { YEAR, buildSeason, demoOptions, pictureCount, seasonValues, simulate } =
  await import('./league-playoffs.js');

const view = document.getElementById('playoff-picture-view') as WACTPlayoffPictureView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;
// ?conferences shows two conferences with conference brackets.
const conferences = new URLSearchParams(location.search).has('conferences');
const { season, rng } = buildSeason(conferences);
const options = demoOptions(conferences);
// Most of the regular season played: two weeks left.
const total = (season.weeks as unknown[]).length;
for (let week = 0; week < total - 2; week++) season.simWeek(week, rng);

function show(): void {
  const values = seasonValues(season);
  const left = values.weeks.some((week) => week.matchups.some((m) => !m.context.game_over));
  view.year = YEAR;
  view.phase = (left ? 'regular-season' : 'regular-season-complete') as SeasonPhase;
  view.weeks = values.weeks;
  view.teams = values.teams;
  view.conferences = values.conferences;
  view.playoffOptions = options;
  view.picture = season.playoffPicture(pictureCount(season, options)) as PlayoffPicture;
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

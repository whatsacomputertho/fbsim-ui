import '../register.js';
import { Rng } from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonScheduleOptions } from '@whatsacomputertho/fbsim-core/web';
import type { SeasonSettingsSaveIntent } from '../views/wact-season-settings-view.js';
import { WACTSeasonSettingsView } from '../views/wact-season-settings-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTSeasonSettingsView.tagName)]);
const { YEAR, PLAYOFF_SEED, buildSeason, demoOptions, seasonValues } =
  await import('./league-playoffs.js');

const view = document.getElementById('season-settings-view') as WACTSeasonSettingsView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;
// ?locked: the playoffs have started, so the format is locked and the form has only Back.
const params = new URLSearchParams(location.search);
const locked = params.has('locked');

// The season of two conferences, scheduled by fbsim-core with seed 21 and the core's defaults
// (the demo builds it so), three weeks played; or played through with the playoffs started.
const { season, rng } = buildSeason(true);
for (let week = 0; week < 3; week++) season.simWeek(week, rng);
let playoffs = demoOptions(true);
if (locked) {
  season.simRegularSeason(rng);
  season.generatePlayoffs(playoffs, Rng.fromSeed(PLAYOFF_SEED));
}
const scheduleOptions: LeagueSeasonScheduleOptions = {
  weeks: undefined,
  shift: undefined,
  permute: undefined,
  division_games: undefined,
  conference_games: undefined,
  cross_conference_games: undefined,
};

const values = seasonValues(season);
view.year = YEAR;
view.phase = locked ? 'playoffs' : 'regular-season';
view.weeks = values.weeks;
view.teams = values.teams;
view.conferences = values.conferences;
view.scheduleOptions = scheduleOptions;
view.seed = 21;
view.playoffOptions = playoffs;

view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});
view.addEventListener('wact-league-intent', (event) => {
  const intent = (event as CustomEvent<SeasonSettingsSaveIntent>).detail;
  log.textContent = `wact-league-intent ${JSON.stringify(intent)}`;
  // fbsim-core keeps no playoff options before the playoffs (request 19): the page keeps them.
  setTimeout(() => {
    if (fail.checked) {
      view.settleAction('The league could not save the settings. Try again.');
      return;
    }
    playoffs = intent.playoffs;
    view.settleAction();
    log.textContent = `Saved: ${JSON.stringify(playoffs)}. The league page would now return to the season.`;
  }, 500);
});

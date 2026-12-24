import '../register.js';
import { Rng } from '@whatsacomputertho/fbsim-core/web';
import type { LeagueSeasonPlayoffs } from '@whatsacomputertho/fbsim-core/web';
import type { PlayoffsStartIntent } from '../views/wact-playoffs-start-view.js';
import { WACTPlayoffsStartView } from '../views/wact-playoffs-start-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTPlayoffsStartView.tagName)]);
const { YEAR, PLAYOFF_SEED, demoOptions, playedSeason, previewPlayoffs, seasonValues } =
  await import('./league-playoffs.js');

const view = document.getElementById('playoffs-start-view') as WACTPlayoffsStartView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;
// ?conferences shows two conferences, starting from conference brackets.
const conferences = new URLSearchParams(location.search).has('conferences');
const { season } = playedSeason(conferences);
const values = seasonValues(season);

view.year = YEAR;
view.phase = 'regular-season-complete';
view.weeks = values.weeks;
view.teams = values.teams;
view.conferences = values.conferences;
view.playoffOptions = demoOptions(conferences);

view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});

view.addEventListener('wact-league-intent', (event) => {
  const intent = (event as CustomEvent<PlayoffsStartIntent>).detail;
  log.textContent = `wact-league-intent ${JSON.stringify(intent)}`;
  setTimeout(() => {
    if (fail.checked) return view.settleAction('The league could not do that. Try again.');
    try {
      if (intent.type === 'playoffs-preview') {
        const { picture, preview } = previewPlayoffs(conferences, intent.playoffs);
        view.picture = picture;
        view.preview = preview;
        view.settleAction();
        return;
      }
      // The same seed as the preview, so the bracket is the one previewed.
      const rng = Rng.fromSeed(PLAYOFF_SEED);
      season.generatePlayoffs(intent.playoffs, rng);
      rng.free();
      const playoffs = season.playoffs as LeagueSeasonPlayoffs;
      const games = [...playoffs.conference_brackets.values()]
        .map((rounds) => rounds[0]?.matchups.length ?? 0)
        .reduce((sum, count) => sum + count, 0);
      view.settleAction();
      log.textContent = `Started the playoffs: ${games} first-round games. The league page would now open the bracket.`;
    } catch (err) {
      view.settleAction(String(err));
    }
  }, 600);
});

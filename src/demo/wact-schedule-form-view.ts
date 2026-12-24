import '../register.js';
import {
  FootballTeam,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
  Rng,
} from '@whatsacomputertho/fbsim-core/web';
import type { ScheduleGenerateIntent } from '../views/wact-schedule-form-view.js';
import { WACTScheduleFormView } from '../views/wact-schedule-form-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTScheduleFormView.tagName)]);
const { preSeason } = await import('./league-teams.js');

const view = document.getElementById('schedule-form-view') as WACTScheduleFormView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;
// ?no-conferences shows the season before it has conferences; ?copied starts from a copied
// season's options.
const params = new URLSearchParams(location.search);
const season = preSeason();
const conferences = params.has('no-conferences') ? [] : season.conferences;

view.setAttribute('year', String(season.year));
if (params.has('copied')) {
  view.scheduleOptions = { weeks: 9, shift: 1, permute: true };
  view.playoffOptions = { num_playoff_teams: 4 };
}
view.weeks = season.weeks;
view.teams = season.teams;
view.conferences = conferences;

view.addEventListener('breadcrumb-navigate', (event) => {
  log.textContent = `breadcrumb-navigate ${(event as CustomEvent<{ route: string }>).detail.route}`;
});

/** Generates the schedule with fbsim-core on a copy of the season, as the league page would. */
function generate(intent: ScheduleGenerateIntent): string {
  const copy = new LeagueSeason();
  const rng = intent.seed === null ? new Rng() : Rng.fromSeed(BigInt(intent.seed));
  try {
    for (const [id, team] of season.teams) copy.addTeam(id, FootballTeam.fromJSON(team));
    for (const data of conferences) {
      const conference = LeagueConference.withName(data.name);
      for (const { name, teams } of data.divisions) {
        const division = LeagueDivision.withName(name);
        for (const id of teams) division.addTeam(id);
        conference.addDivision(division);
      }
      copy.addConference(conference);
    }
    copy.generateSchedule(intent.options, rng);
    const weeks = (copy.weeks as unknown[]).length;
    return `Generated ${weeks} weeks. The league page would now open the schedule.`;
  } finally {
    copy.free();
    rng.free();
  }
}

view.addEventListener('wact-league-intent', (event) => {
  const intent = (event as CustomEvent<ScheduleGenerateIntent>).detail;
  log.textContent = `wact-league-intent ${JSON.stringify(intent)}`;
  setTimeout(() => {
    if (fail.checked)
      return view.settleAction('The league could not generate the schedule. Try again.');
    try {
      const message = generate(intent);
      view.settleAction();
      log.textContent = message;
    } catch (err) {
      view.settleAction(String(err));
    }
  }, 600);
});

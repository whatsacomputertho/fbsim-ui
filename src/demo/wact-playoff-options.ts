import '../register.js';
import {
  FootballTeam,
  LeagueConference,
  LeagueDivision,
  LeagueSeason,
} from '@whatsacomputertho/fbsim-core/web';
import {
  WACTPlayoffOptions,
  type PlayoffOptionsChangeDetail,
} from '../components/wact-playoff-options.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTPlayoffOptions.tagName)]);

type Conferences = WACTPlayoffOptions['conferences'];

const NAMES = ['Bears', 'Lions', 'Packers', 'Vikings', 'Rams', 'Saints', 'Falcons', 'Seahawks'];

/** A season built by fbsim-core with East and West of the given sizes, two divisions each. */
function conferencesOf(sizes: [number, number]): Conferences {
  const season = new LeagueSeason();
  let id = 0;
  ['East', 'West'].forEach((name, index) => {
    const conference = LeagueConference.withName(name);
    ['North', 'South'].forEach((divisionName) => {
      const division = LeagueDivision.withName(`${name} ${divisionName}`);
      for (let i = 0; i < sizes[index] / 2; i++, id++) {
        season.addTeam(id, FootballTeam.fromOveralls(NAMES[id], NAMES[id].slice(0, 3), 60, 60));
        division.addTeam(id);
      }
      conference.addDivision(division);
    });
    season.addConference(conference);
  });
  // Cast: the conference list's type is `any` (doc/fbsim-core-requests.md, request 3).
  const conferences = season.conferences as Conferences;
  season.free();
  return conferences;
}

const equal = conferencesOf([4, 4]);
const unequal = conferencesOf([4, 2]);

const options = (id: string): WACTPlayoffOptions =>
  document.getElementById(id) as WACTPlayoffOptions;

options('plain').value = { num_playoff_teams: 4 };

const conferenceBrackets = {
  num_playoff_teams: 4,
  use_conference_brackets: true,
  playoff_teams_per_conference: 2,
  division_winners_guaranteed: true,
};
for (const id of ['brackets', 'combined', 'too-many', 'locked']) options(id).conferences = equal;
options('brackets').value = conferenceBrackets;
options('combined').value = { ...conferenceBrackets, use_conference_brackets: false };
options('too-many').value = { ...conferenceBrackets, playoff_teams_per_conference: 5 };
options('too-many').reportValidity();
options('locked').value = conferenceBrackets;

options('unequal').conferences = unequal;
options('unequal').value = { num_playoff_teams: 4, use_conference_brackets: true };

const log = document.getElementById('event-log') as HTMLElement;
document.addEventListener('field-change', (e) => {
  const { name, value } = (e as CustomEvent<PlayoffOptionsChangeDetail>).detail;
  const target = e.target as WACTPlayoffOptions;
  log.textContent = `field-change { name: "${name}", value: ${value} } from #${target.id}; value = ${JSON.stringify(target.value)}`;
});

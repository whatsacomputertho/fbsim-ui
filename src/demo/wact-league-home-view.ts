import '../register.js';
import { League } from '@whatsacomputertho/fbsim-core/web';
import type {
  LeagueCreateIntent,
  LeagueImportIntent,
  LeagueOpenRecentIntent,
  RecentLeague,
} from '../views/wact-league-home-view.js';
import { WACTLeagueHomeView } from '../views/wact-league-home-view.js';
import { initFbsimCore } from '../services/fbsim-core.js';

await Promise.all([initFbsimCore(), customElements.whenDefined(WACTLeagueHomeView.tagName)]);

/*
 * The league page's side of the home view (layer 5). New League makes a `League`; Open from File
 * reads the file and hands it to `League.fromJSON`, which today refuses the CLI's own files
 * (JSON keys are strings: doc/fbsim-core-requests.md, request 21), so the demo shows fbsim-core's
 * message. The recent leagues are the page's own list; the demo only logs what it would open.
 */
const view = document.getElementById('league-home-view') as WACTLeagueHomeView;
const log = document.getElementById('event-log') as HTMLElement;
const fail = document.getElementById('fail-next') as HTMLInputElement;
// ?no-import: a page that cannot read files; ?no-recent: nothing opened before.
const params = new URLSearchParams(location.search);
view.importable = !params.has('no-import');

const day = 86_400_000;
const recent: RecentLeague[] = params.has('no-recent')
  ? []
  : [
      ['dynasty', 'Dynasty League', 'dynasty.json', 0, true],
      ['office', 'Office League', 'office-league.json', 12, false],
      ['test', 'Test League', 'league.json', 24, false],
    ].map(([id, name, fileName, days, reopenable]) => ({
      id: id as string,
      name: name as string,
      fileName: fileName as string,
      source: 'Local file',
      openedAt: new Date(Date.now() - (days as number) * day),
      reopenable: reopenable as boolean,
    }));
view.recent = recent;

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Opens a league file as the page would, resolving with fbsim-core's refusal or nothing. */
async function openFile(file: File): Promise<string | undefined> {
  try {
    League.fromJSON(JSON.parse(await file.text())).free();
  } catch (err) {
    return `This file could not be opened as a league: ${String(err).replace(/^(Error: )+/, '')}`;
  }
  return undefined;
}

view.addEventListener('wact-league-intent', async (event) => {
  const intent = (
    event as CustomEvent<LeagueCreateIntent | LeagueImportIntent | LeagueOpenRecentIntent>
  ).detail;
  log.textContent = `wact-league-intent ${JSON.stringify({ ...intent, file: 'file' in intent ? intent.file?.name : undefined })}`;
  await wait(500);
  if (fail.checked) {
    view.settleAction('The league could not be opened. Try again.');
    return;
  }
  if (intent.type === 'league-create') {
    new League().free();
    view.settleAction();
    log.textContent = 'Created a new League. The page would now open its dashboard.';
    return;
  }
  const error = intent.file ? await openFile(intent.file) : undefined;
  view.settleAction(error);
  if (!error) log.textContent = 'Opened. The page would now show the league dashboard.';
});

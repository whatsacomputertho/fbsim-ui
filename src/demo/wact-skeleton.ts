import '../register.js';

await customElements.whenDefined('wact-skeleton');

const LOAD_TIME_MS = 2000;

const region = document.getElementById('teams');
const skeleton = document.getElementById('teams-skeleton');
const list = document.getElementById('teams-list');
let timer: ReturnType<typeof setTimeout> | undefined;

/** Shows the skeleton while a pretend network request runs, then the list. */
const load = (): void => {
  if (!region || !skeleton || !list) return;
  clearTimeout(timer);
  region.setAttribute('aria-busy', 'true');
  skeleton.hidden = false;
  list.hidden = true;
  timer = setTimeout(() => {
    skeleton.hidden = true;
    list.hidden = false;
    region.setAttribute('aria-busy', 'false');
  }, LOAD_TIME_MS);
};

document.getElementById('reload')?.addEventListener('click', load);
load();

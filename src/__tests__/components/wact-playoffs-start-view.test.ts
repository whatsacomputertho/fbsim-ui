import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type {
  PlayoffsStartIntent,
  WACTPlayoffsStartView,
} from '../../views/wact-playoffs-start-view.js';
import type { WACTPlayoffOptions } from '../../components/wact-playoff-options.js';
import type { WACTPlayoffPicture } from '../../components/wact-playoff-picture.js';
import type { WACTMatchupCard } from '../../components/wact-matchup-card.js';
import { playoffsFixture } from '../fixtures/league.js';
import type { PlayoffSeason } from '../fixtures/league.js';

// The start playoffs flow as the page drives it, on regular seasons fbsim-core played; the page
// answers a preview with the season's picture and the bracket the core generated.
const fixture = playoffsFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTPlayoffsStartView', () => {
  let el: WACTPlayoffsStartView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`playoffs-start-view__${id}`) as unknown as T;
  const routes: string[] = [];
  const intents: PlayoffsStartIntent[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };
  const onIntent = (e: Event): void => {
    intents.push((e as CustomEvent<PlayoffsStartIntent>).detail);
  };

  const show = async (season: PlayoffSeason = fixture.combined): Promise<void> => {
    el.weeks = season.weeks;
    el.teams = season.teams;
    el.conferences = season.conferences;
    el.playoffOptions = season.options;
    await flush();
  };

  const formEvent = (form: string, type: 'form-submit' | 'form-cancel'): void => {
    part(form).dispatchEvent(new CustomEvent(type, { bubbles: true, detail: { values: {} } }));
  };

  /** Next on the format step, answered by the page with the season's preview. */
  const toSeeding = async (season: PlayoffSeason = fixture.combined): Promise<void> => {
    formEvent('format', 'form-submit');
    el.picture = season.picture;
    el.preview = season.pending;
    el.settleAction();
    await flush();
  };

  const summary = (): string[][] =>
    Array.from(part('summary').children).map((row) =>
      Array.from(row.children).map((cell) => cell.textContent ?? ''),
    );
  const stepItems = (): HTMLElement[] => Array.from(part('steps').children) as HTMLElement[];
  const current = (): string =>
    stepItems().find((item) => item.getAttribute('aria-current') === 'step')?.textContent ?? '';

  beforeEach(async () => {
    routes.length = 0;
    intents.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    document.addEventListener('wact-league-intent', onIntent);
    el = document.createElement('wact-playoffs-start-view') as WACTPlayoffsStartView;
    el.setAttribute('year', String(fixture.year));
    el.setAttribute('phase', 'regular-season-complete');
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    document.removeEventListener('wact-league-intent', onIntent);
    el.remove();
  });

  it('shows placeholders, busy, until the conferences are set too', async () => {
    el.weeks = fixture.combined.weeks;
    el.teams = fixture.combined.teams;
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('format').hidden).toBe(true);
    expect(part('steps').hidden).toBe(true);
  });

  describe('format', () => {
    it('starts on the format, prefilled, with what it means', async () => {
      await show();
      expect(part('header').getAttribute('heading')).toBe('Start Playoffs');
      expect(part('header').getAttribute('subheading')).toBe(
        '2025 Season · Regular Season · Complete · Step 1 of 3',
      );
      expect(current()).toBe('1 Format');
      expect(part('format').hidden).toBe(false);
      expect(part('seeding').hidden).toBe(true);
      expect(part<WACTPlayoffOptions>('options').value.num_playoff_teams).toBe(4);
      expect(part('options-note').textContent).toBe('Teams are seeded by regular-season record.');
      expect(summary()).toEqual([
        ['Rounds', '2'],
        ['First-round byes', 'None'],
        ['Games', '3'],
      ]);
    });

    it('follows the options as they change', async () => {
      await show();
      const options = part<WACTPlayoffOptions>('options');
      options.value = { num_playoff_teams: 3 };
      options.dispatchEvent(new CustomEvent('field-change', { bubbles: true }));
      expect(summary()).toEqual([
        ['Rounds', '2'],
        ['First-round byes', '1 (seed 1)'],
        ['Games', '2'],
      ]);
    });

    it('sums up conference brackets', async () => {
      await show(fixture.conferences);
      expect(part('header').getAttribute('subheading')).toBe(
        '2 Conferences · 2025 Season · Regular Season · Complete · Step 1 of 3',
      );
      expect(summary()).toEqual([
        ['Conference brackets', 'East, West'],
        ['Rounds', '1 per conference, then the winners bracket'],
        ['Games', '3'],
      ]);
    });

    it('asks the page for a preview, busy until it answers', async () => {
      await show();
      formEvent('format', 'form-submit');
      expect(intents).toEqual([
        { type: 'playoffs-preview', year: 2025, playoffs: fixture.combined.options },
      ]);
      expect(part('format').hasAttribute('busy')).toBe(true);
      el.settleAction('The league could not do that.');
      await flush();
      expect(part('format').hasAttribute('busy')).toBe(false);
      expect(part('format').getAttribute('error')).toBe('The league could not do that.');
      expect(part('format').hidden).toBe(false);
    });

    it('goes back to the season on Cancel', async () => {
      await show();
      formEvent('format', 'form-cancel');
      expect(routes).toEqual(['/league/seasons/2025']);
    });
  });

  describe('seeding', () => {
    it('shows the seeds the preview gives, and focuses the step', async () => {
      await show();
      await toSeeding();
      await flush();
      expect(el.step).toBe('seeding');
      expect(current()).toBe('2 Seeding');
      expect(stepItems()[0].className).toBe('done');
      expect(stepItems()[0].textContent).toContain('Format');
      expect(el.root.activeElement).toBe(stepItems()[1]);
      expect(part('header').getAttribute('subheading')).toContain('Step 2 of 3');
      expect(part('format').hidden).toBe(true);
      expect(part('format').hasAttribute('busy')).toBe(false);
      const seeds = part<WACTPlayoffPicture>('seeds');
      expect(part('seeding').hidden).toBe(false);
      expect(seeds.getAttribute('columns')).toBe('seeding');
      expect(seeds.picture).toEqual(fixture.combined.picture);
      expect(seeds.hasAttribute('split')).toBe(false);
      expect(part('seeding-note').textContent).toBe(
        'Seeded by regular-season record. Higher seeds host every playoff game.',
      );
    });

    it('splits the seeds by conference with conference brackets', async () => {
      await show(fixture.conferences);
      await toSeeding(fixture.conferences);
      expect(part('seeds').hasAttribute('split')).toBe(true);
      expect(part('seeding-note').textContent).toBe(
        'Seeded within each conference. Higher seeds host every playoff game.',
      );
    });

    it('goes back to the format with what was chosen', async () => {
      await show();
      await toSeeding();
      formEvent('seeding', 'form-cancel');
      await flush();
      expect(el.step).toBe('format');
      expect(part('format').hidden).toBe(false);
      expect(part<WACTPlayoffOptions>('options').value.num_playoff_teams).toBe(4);
    });
  });

  describe('first round', () => {
    const cards = (): WACTMatchupCard[] =>
      Array.from(part('preview').querySelectorAll('wact-matchup-card'));

    it("previews the first round's games, then starts the playoffs", async () => {
      await show();
      await toSeeding();
      formEvent('seeding', 'form-submit');
      await flush();
      expect(current()).toBe('3 First Round');
      const list = part('preview').querySelector('wact-matchup-list') as HTMLElement;
      expect(list.getAttribute('label')).toBe('Semifinals');
      expect(list.getAttribute('meta')).toBe('2 games');
      expect(list.hasAttribute('preview')).toBe(true);
      expect(cards().map((card) => card.getAttribute('home-seed'))).toEqual(['1', '2']);
      expect(cards().map((card) => card.homeTeam?.name)).toEqual(['Bears', 'Lions']);
      expect(part('preview-note').textContent).toBe('Winners meet in the Championship.');
      expect(part('first-round').textContent).toContain("This can't be undone.");

      formEvent('first-round', 'form-submit');
      expect(intents.at(-1)).toEqual({
        type: 'playoffs-start',
        year: 2025,
        playoffs: fixture.combined.options,
      });
      expect(part('first-round').hasAttribute('busy')).toBe(true);
      el.settleAction('Could not start the playoffs.');
      expect(part('first-round').getAttribute('error')).toBe('Could not start the playoffs.');
      expect(part('first-round').hasAttribute('busy')).toBe(false);
    });

    it('lists each conference bracket with conference brackets', async () => {
      await show(fixture.conferences);
      await toSeeding(fixture.conferences);
      formEvent('seeding', 'form-submit');
      await flush();
      const groups = part('preview').querySelector('wact-matchup-groups') as HTMLElement;
      expect(groups.getAttribute('label')).toBe('Conference Final');
      const lists = Array.from(groups.querySelectorAll('wact-matchup-list'));
      expect(lists.map((list) => list.getAttribute('label'))).toEqual([
        'East Conference',
        'West Conference',
      ]);
      expect(cards().map((card) => card.homeTeam?.name)).toEqual(['Packers', 'Steelers']);
      expect(part('preview-note').textContent).toBe(
        'Conference champions meet in the winners bracket.',
      );
    });

    it('goes back to the seeds', async () => {
      await show();
      await toSeeding();
      formEvent('seeding', 'form-submit');
      await flush();
      formEvent('first-round', 'form-cancel');
      await flush();
      expect(el.step).toBe('seeding');
      expect(part('seeding').hidden).toBe(false);
    });
  });

  it('shows the format for a later step without its preview', async () => {
    el.step = 'first-round';
    await show();
    expect(part('format').hidden).toBe(false);
    expect(current()).toBe('1 Format');
  });
});

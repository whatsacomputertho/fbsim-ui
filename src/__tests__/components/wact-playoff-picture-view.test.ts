import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import '../../register.js';
import type { WACTPlayoffPictureView } from '../../views/wact-playoff-picture-view.js';
import type { WACTPlayoffPicture } from '../../components/wact-playoff-picture.js';
import type { WACTSelect } from '../../components/wact-select.js';
import { playoffsFixture } from '../fixtures/league.js';
import type { PlayoffSeason } from '../fixtures/league.js';

// The playoff picture view as the page drives it, on seasons fbsim-core played to two weeks
// before the end of the regular season.
const fixture = playoffsFixture();
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('WACTPlayoffPictureView', () => {
  let el: WACTPlayoffPictureView;

  const part = <T extends Element = HTMLElement>(id: string): T =>
    el.root.getElementById(`playoff-picture-view__${id}`) as unknown as T;
  const routes: string[] = [];
  const onNavigate = (e: Event): void => {
    routes.push((e as CustomEvent<{ route: string }>).detail.route);
  };

  const show = async (season: PlayoffSeason = fixture.combined, played = false): Promise<void> => {
    el.weeks = played ? season.weeks : season.race.weeks;
    el.teams = season.teams;
    el.conferences = season.conferences;
    el.playoffOptions = season.options;
    el.picture = played ? season.picture : season.race.picture;
    await flush();
  };

  beforeEach(async () => {
    routes.length = 0;
    document.addEventListener('breadcrumb-navigate', onNavigate);
    el = document.createElement('wact-playoff-picture-view') as WACTPlayoffPictureView;
    el.setAttribute('year', String(fixture.year));
    document.body.appendChild(el);
    await el.whenReady();
  });

  afterEach(() => {
    document.removeEventListener('breadcrumb-navigate', onNavigate);
    el.remove();
  });

  it('shows placeholders, busy, until the picture and options are set too', async () => {
    el.weeks = fixture.combined.race.weeks;
    el.teams = fixture.combined.teams;
    el.conferences = [];
    await flush();
    expect(part('body').getAttribute('aria-busy')).toBe('true');
    expect(part('picture').hidden).toBe(true);
  });

  it("shows the league's race with how many make it and the weeks left", async () => {
    await show();
    const header = part('header');
    expect(header.getAttribute('heading')).toBe('Playoff Picture');
    expect(header.getAttribute('subheading')).toBe(
      'Top 4 teams make the playoffs · 2 weeks remaining',
    );
    const picture = part<WACTPlayoffPicture>('picture');
    expect(picture.hidden).toBe(false);
    expect(picture.getAttribute('columns')).toBe('race');
    expect(picture.hasAttribute('conference')).toBe(false);
    expect(picture.picture).toEqual(fixture.combined.race.picture);
    expect(picture.marks?.get(0)?.color).toBe(fixture.combined.teams.get(0)?.color);
    expect(part('conference').hidden).toBe(true);
  });

  it('says the regular season is complete when no week is left', async () => {
    el.setAttribute('phase', 'regular-season-complete');
    await show(fixture.combined, true);
    expect(part('header').getAttribute('subheading')).toBe(
      'Top 4 teams make the playoffs · Regular Season · Complete',
    );
  });

  it('chooses the conference with conference brackets', async () => {
    await show(fixture.conferences);
    expect(part('header').getAttribute('subheading')).toBe(
      'Top 2 teams per conference make the playoffs · 2 weeks remaining',
    );
    const select = part<WACTSelect>('conference');
    const picture = part<WACTPlayoffPicture>('picture');
    expect(select.hidden).toBe(false);
    expect(Array.from(select.children).map((option) => option.textContent)).toEqual([
      'East Conference',
      'West Conference',
    ]);
    expect(select.value).toBe('East');
    expect(picture.getAttribute('conference')).toBe('East');

    select.dispatchEvent(
      new CustomEvent('field-change', { bubbles: true, detail: { name: '', value: 'West' } }),
    );
    await flush();
    expect(picture.getAttribute('conference')).toBe('West');
  });

  it('lists the whole league with one bracket across conferences', async () => {
    await show(fixture.crossConference);
    expect(part('header').getAttribute('subheading')).toBe(
      'Combined bracket · Top 4 teams make the playoffs · 2 weeks remaining',
    );
    expect(part('conference').hidden).toBe(true);
    expect(part('picture').hasAttribute('conference')).toBe(false);
  });

  it("opens a team's season view from its row", async () => {
    await show();
    part('picture').dispatchEvent(
      new CustomEvent('team-open', { bubbles: true, detail: { id: 2 } }),
    );
    expect(routes).toEqual(['/league/seasons/2025/teams/2']);
  });
});

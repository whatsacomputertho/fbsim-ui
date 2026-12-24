import type {
  LeagueSeasonPlayoffOptions,
  LeagueSeasonWeek,
  PlayoffPicture,
} from '@whatsacomputertho/fbsim-core/web';
import type { ConferenceData } from '../components/core-stand-ins.js';
import type { PlayoffPictureTeamOpenDetail } from '../components/wact-playoff-picture.js';
import type { WACTPlayoffPicture } from '../components/wact-playoff-picture.js';
import type { WACTSelect } from '../components/wact-select.js';
import type { TeamMark } from '../components/wact-team-mark.js';
import { weekComplete } from '../components/core-stand-ins.js';
import { conferenceLabel } from '../components/league-labels.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import {
  SEASON_ACTION_PARTS,
  SEASON_ACTIONS_MENU,
  SEASON_CRUMBS,
  SEASON_VIEW_CSS,
  SeasonView,
  seasonStageText,
} from './season-view.js';
import type { SeasonTeam } from './season-view.js';

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}
    ${SEASON_VIEW_CSS}

    #playoff-picture-view__body {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
      margin-top: var(--wact-sys-spacing-lg);
    }
  </style>
  <wact-page-header id="playoff-picture-view__header" heading="Playoff Picture">
    ${SEASON_CRUMBS('playoff-picture-view')}
    <wact-breadcrumb>Playoff Picture</wact-breadcrumb>
    ${SEASON_ACTIONS_MENU('playoff-picture-view')}
  </wact-page-header>
  <div id="playoff-picture-view__body" aria-busy="true">
    <wact-feedback-ribbon id="playoff-picture-view__error" tone="error" removable hidden></wact-feedback-ribbon>
    <wact-skeleton id="playoff-picture-view__skeleton" shape="row" lines="6"></wact-skeleton>
    <wact-select id="playoff-picture-view__conference" label="Conference" hide-label hidden></wact-select>
    <wact-playoff-picture id="playoff-picture-view__picture" columns="race" hidden></wact-playoff-picture>
  </div>
  ${SEASON_ACTION_PARTS('playoff-picture-view')}
`;

/**
 * The playoff race during the regular season (layer 4): who is in playoff position, who is in
 * the hunt and who is eliminated, as a `wact-playoff-picture` (`columns="race"`, with clinch
 * letters, magic numbers, games behind and the legend). With conference brackets, a
 * `wact-select` above it chooses the conference, since a league can have many; with one
 * combined bracket the picture lists the whole league, each team tagged with its conference.
 *
 * Attributes: `year`; `phase` (as on the other season views).
 *
 * Properties (fbsim-core values, as the page has them): `weeks`, `teams` (by id, with logo and
 * color), `conferences` (`LeagueSeason.conferences`), `picture`
 * (`LeagueSeason.playoffPicture(n)` for the season's playoff options) and `playoffOptions`
 * (the `LeagueSeasonPlayoffOptions` chosen for the season, for the subtitle and whether the
 * picture is by conference). Until all are set, placeholders show and the body is `aria-busy`.
 *
 * Method `settleAction(error?)`: the simulate action the page was asked for is done (or failed,
 * with the message to show).
 *
 * Events (bubble, composed): `breadcrumb-navigate { route }` from the breadcrumbs, the menu's
 * view items and a team's row (its season team view); `wact-league-intent`
 * (`SeasonSimIntent`) after a simulate action is confirmed.
 */
export class WACTPlayoffPictureView extends SeasonView {
  static readonly tagName = 'wact-playoff-picture-view' as const;
  static readonly observedAttributes = ['year', 'phase'] as const;

  private _conferences: ConferenceData[] | null = null;
  private _picture: PlayoffPicture | null = null;
  private _playoffOptions: LeagueSeasonPlayoffOptions | null = null;
  /** The conference chosen in the select, by name. */
  private conference: string | null = null;

  constructor() {
    super(template);
    this.byName('picture').addEventListener('team-open', (event) => {
      event.stopPropagation();
      const { id } = (event as CustomEvent<PlayoffPictureTeamOpenDetail>).detail;
      this.navigate(`${this.seasonRoute}/teams/${id}`);
    });
    this.byName('conference').addEventListener('field-change', (event) => {
      event.stopPropagation();
      this.conference = (event as CustomEvent<{ value: string }>).detail.value;
      this.queueRender();
    });
  }

  protected get partPrefix(): string {
    return 'playoff-picture-view';
  }

  get conferences(): ConferenceData[] | null {
    return this._conferences;
  }

  set conferences(value: ConferenceData[] | null) {
    this._conferences = value;
    this.queueRender();
  }

  /** The race as fbsim-core sees it (`LeagueSeason.playoffPicture`). */
  get picture(): PlayoffPicture | null {
    return this._picture;
  }

  set picture(value: PlayoffPicture | null) {
    this._picture = value;
    this.queueRender();
  }

  /** The playoff options chosen for the season. */
  get playoffOptions(): LeagueSeasonPlayoffOptions | null {
    return this._playoffOptions;
  }

  set playoffOptions(value: LeagueSeasonPlayoffOptions | null) {
    this._playoffOptions = value;
    this.queueRender();
  }

  protected get dataReady(): boolean {
    return this._conferences !== null && this._picture !== null && this._playoffOptions !== null;
  }

  /** Whether the playoffs are conference brackets: as fbsim-core reads the options. */
  private get byConference(): boolean {
    return (this._conferences?.length ?? 0) > 1 && !!this._playoffOptions?.use_conference_brackets;
  }

  protected renderHeader(): void {
    const options = this._playoffOptions;
    const weeks = this.weeks;
    const count = this._conferences?.length ?? 0;
    const left = weeks ? weeks.filter((week) => !weekComplete(week)).length : 0;
    const teamsText = !options
      ? null
      : this.byConference
        ? `Top ${options.playoff_teams_per_conference} teams per conference make the playoffs`
        : `Top ${options.num_playoff_teams} teams make the playoffs`;
    this.byName('header').setAttribute(
      'subheading',
      [
        count > 1 && options && !this.byConference ? 'Combined bracket' : null,
        teamsText,
        !weeks
          ? null
          : left > 0
            ? `${left} week${left === 1 ? '' : 's'} remaining`
            : seasonStageText(this.phase, weeks),
      ]
        .filter(Boolean)
        .join(' · '),
    );
  }

  protected renderBody(_weeks: LeagueSeasonWeek[], teams: ReadonlyMap<number, SeasonTeam>): void {
    const conferences = this._conferences ?? [];
    const select = this.byName<WACTSelect>('conference');
    const picture = this.byName<WACTPlayoffPicture>('picture');

    const marks = new Map<number, TeamMark>();
    for (const [id, team] of teams) marks.set(id, { logo: team.logo, color: team.color });
    picture.conferences = conferences;
    picture.marks = marks;
    picture.picture = this._picture;

    select.hidden = !this.byConference;
    if (this.byConference) {
      const names = conferences.map((conference) => conference.name);
      const chosen =
        this.conference && names.includes(this.conference) ? this.conference : names[0];
      select.replaceChildren(
        ...conferences.map((conference) => {
          const option = document.createElement('wact-option');
          option.setAttribute('value', conference.name);
          option.textContent = conferenceLabel(conference.name);
          return option;
        }),
      );
      select.value = chosen;
      picture.setAttribute('conference', chosen);
    } else {
      picture.removeAttribute('conference');
    }
    picture.hidden = false;
  }
}

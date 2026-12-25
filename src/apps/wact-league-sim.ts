import type { LeagueSeasonMatchup, LeagueTeamRecord } from '@whatsacomputertho/fbsim-core/web';
import type { SeasonData } from '../components/core-stand-ins.js';
import type { BreadcrumbNavigateDetail } from '../components/wact-page-header.js';
import { WACTElement } from '../components/wact-element.js';
import { emit } from '../components/shared.js';
import { COLOR_CSS, SPACING_CSS, TYPEFACE_CSS } from '../styles/index.js';
import type { LeagueService, MatchupRef, SeasonSnapshot } from '../services/league-service.js';
import type { RecentLeagueStore } from '../services/recent-leagues.js';
import type { SeasonCreateIntent } from '../views/season-create.js';
import type { SeasonSimIntent } from '../views/season-actions.js';
import type { SeasonTeamIntent } from '../views/season-teams.js';
import type { SeasonTeam } from '../views/season-view.js';
import type { ConferenceFormIntent } from '../views/wact-conference-form-view.js';
import type { LeagueSaveIntent } from '../views/wact-league-dashboard-view.js';
import type {
  LeagueCreateIntent,
  LeagueImportIntent,
  LeagueOpenRecentIntent,
} from '../views/wact-league-home-view.js';
import type { LeagueTeamCreateIntent } from '../views/wact-league-teams-view.js';
import type { MatchupPlayIntent } from '../views/wact-matchup-view.js';
import type { PlayoffsStartIntent } from '../views/wact-playoffs-start-view.js';
import type { ScheduleGenerateIntent } from '../views/wact-schedule-form-view.js';
import type { SeasonSettingsSaveIntent } from '../views/wact-season-settings-view.js';
import type { LeagueRoute, LeagueRouteName } from './league-routes.js';
import { isFormRoute, matchLeagueRoute } from './league-routes.js';

/** Every `wact-league-intent` a league view sends. */
export type LeagueIntent =
  | LeagueCreateIntent
  | LeagueImportIntent
  | LeagueOpenRecentIntent
  | LeagueSaveIntent
  | LeagueTeamCreateIntent
  | SeasonCreateIntent
  | SeasonTeamIntent
  | ConferenceFormIntent
  | ScheduleGenerateIntent
  | SeasonSettingsSaveIntent
  | PlayoffsStartIntent
  | SeasonSimIntent
  | MatchupPlayIntent;

/** What a view is given: attributes to set (null removes one) and properties to assign. */
interface ViewValues {
  attrs?: Record<string, string | null>;
  props?: Record<string, unknown>;
}

/** A view element as the league sim drives it: any league view. */
type LeagueView = HTMLElement & {
  settleAction?: (error?: string) => void;
  startFailed?: (message: string) => void;
} & Record<string, unknown>;

const VIEW_TAGS: Record<LeagueRouteName, string> = {
  home: 'wact-league-home-view',
  dashboard: 'wact-league-dashboard-view',
  'league-teams': 'wact-league-teams-view',
  'all-time-stats': 'wact-team-stats-view',
  'league-team': 'wact-league-team-view',
  seasons: 'wact-season-list-view',
  season: 'wact-season-dashboard-view',
  'season-teams': 'wact-season-teams-view',
  'season-team-new': 'wact-season-team-form-view',
  'season-stats': 'wact-team-stats-view',
  'season-team': 'wact-season-team-view',
  'conference-new': 'wact-conference-form-view',
  conference: 'wact-conference-view',
  'conference-edit': 'wact-conference-form-view',
  'division-assign': 'wact-division-assign-view',
  'schedule-new': 'wact-schedule-form-view',
  schedule: 'wact-schedule-view',
  week: 'wact-week-view',
  'week-matchup': 'wact-matchup-view',
  standings: 'wact-standings-view',
  'playoff-picture': 'wact-playoff-picture-view',
  'playoffs-new': 'wact-playoffs-start-view',
  playoffs: 'wact-playoff-bracket-view',
  'playoff-matchup': 'wact-matchup-view',
  'conference-playoff-matchup': 'wact-matchup-view',
  'winners-playoff-matchup': 'wact-matchup-view',
  settings: 'wact-season-settings-view',
};

const template = document.createElement('template');
template.innerHTML = `
  <style>
    ${COLOR_CSS}
    ${SPACING_CSS}
    ${TYPEFACE_CSS}

    :host {
      display: block;
    }

    [hidden] {
      display: none !important;
    }

    #league-sim__problem {
      display: flex;
      flex-direction: column;
      gap: var(--wact-sys-spacing-lg);
    }
  </style>
  <div id="league-sim__problem" hidden>
    <wact-page-header heading="Page Not Available"></wact-page-header>
    <wact-empty-state id="league-sim__problem-message">
      <wact-button id="league-sim__problem-action" slot="action" variant="primary">Go to the League</wact-button>
    </wact-empty-state>
  </div>
  <div id="league-sim__view"></div>
`;

const errorText = (err: unknown): string =>
  (err instanceof Error ? err.message : String(err)).replace(/^(Error: )+/, '');

/**
 * The league sim (layer 5): renders the one league view its `route` names, gives it the open
 * league's values from the `LeagueService`, and turns the views' `wact-league-intent`s into
 * service calls. It never reads or writes the URL: navigation leaves it as
 * `breadcrumb-navigate { route }` (from its views, and its own after an intent or a redirect),
 * and the host answers by setting `route`.
 *
 * - **Values.** On each route it creates the view and sets its attributes; the view shows its
 *   placeholders until the values come, and a response for a route the user has left is
 *   dropped.
 * - **Intents.** Each is a service call. The view's control stays busy until it resolves; the
 *   view is then settled (`settleAction()`, or `startFailed()` for a game) and its values are
 *   reloaded, or the sim moves on: a new league or season opens, a form returns to where it was
 *   opened from, a generated schedule opens the season, started playoffs open the bracket.
 * - **Files and recents.** New League, Open from File, Save and the Recent list, through the
 *   service and the `RecentLeagueStore`.
 * - A `/league/…` route with no open league goes to `/leagues`; a route that names nothing, or
 *   a season or team the league does not have, shows why with a way back.
 *
 * Attribute / property `route`: the path to show (`/leagues`, `/league/seasons/2025/weeks/8`).
 * Methods: `setLeagueService(service)` (required before a league route shows),
 * `setRecentLeagues(store)`.
 * Events (bubble, composed): `breadcrumb-navigate { route }`.
 */
export class WACTLeagueSim extends WACTElement {
  static readonly tagName = 'wact-league-sim' as const;
  static readonly observedAttributes = ['route'] as const;

  private service: LeagueService | null = null;
  private recents: RecentLeagueStore | null = null;
  private view: LeagueView | null = null;
  private current: LeagueRoute | null = null;
  /** Where a form route was opened from, to return to once it is saved. */
  private returnTo: string | null = null;
  /** Counts navigations, so a response for a route the user has left is dropped. */
  private navigation = 0;

  constructor() {
    super(template);
    this.addEventListener('wact-league-intent', (event) => {
      event.stopPropagation();
      void this.handle((event as CustomEvent<LeagueIntent>).detail);
    });
    this.el('league-sim__problem-action').addEventListener('click', () =>
      this.navigate(this.service?.isOpen ? '/league' : '/leagues'),
    );
  }

  /** The path shown. */
  get route(): string {
    return this.getAttribute('route') ?? '/leagues';
  }

  set route(value: string) {
    this.setAttribute('route', value);
  }

  setLeagueService(service: LeagueService): void {
    this.service = service;
    if (this._initialized) void this.show();
  }

  setRecentLeagues(store: RecentLeagueStore): void {
    this.recents = store;
    if (this._initialized && this.current?.name === 'home') void this.refresh();
  }

  /** The view shown, for a host or a test. */
  get activeView(): HTMLElement | null {
    return this.view;
  }

  // ---- Routing ------------------------------------------------------------------------------

  private navigate(route: string): void {
    emit<BreadcrumbNavigateDetail>(this, 'breadcrumb-navigate', { route }, { composed: true });
  }

  private async show(): Promise<void> {
    const navigation = ++this.navigation;
    const previous = this.current;
    const route = matchLeagueRoute(this.route);
    if (!route) {
      this.problem('This page is not part of the league.');
      return;
    }
    if (route.name !== 'home' && !this.service?.isOpen) {
      this.navigate('/leagues');
      return;
    }
    if (isFormRoute(route.name) && previous && previous.path !== route.path) {
      if (!isFormRoute(previous.name)) this.returnTo = this.routeText(previous);
    } else if (!isFormRoute(route.name)) {
      this.returnTo = null;
    }
    this.current = route;
    const view = document.createElement(VIEW_TAGS[route.name]) as LeagueView;
    this.view = view;
    this.el('league-sim__problem').hidden = true;
    this.el('league-sim__view').replaceChildren(view);
    await this.load(navigation);
  }

  /** Loads the active view's values again, as after an intent. */
  private async refresh(): Promise<void> {
    await this.load(this.navigation);
  }

  private async load(navigation: number): Promise<void> {
    const route = this.current;
    const view = this.view;
    if (!route || !view) return;
    let values: ViewValues;
    try {
      values = await this.valuesFor(route);
    } catch (err) {
      if (navigation === this.navigation) this.problem(errorText(err));
      return;
    }
    if (navigation !== this.navigation || view !== this.view) return;
    for (const [name, value] of Object.entries(values.attrs ?? {})) {
      if (value === null) view.removeAttribute(name);
      else view.setAttribute(name, value);
    }
    Object.assign(view, values.props ?? {});
  }

  private problem(message: string): void {
    this.view = null;
    this.el('league-sim__view').replaceChildren();
    this.el('league-sim__problem-message').setAttribute('message', message);
    this.el('league-sim__problem-action').textContent = this.service?.isOpen
      ? 'Go to the League'
      : 'Go to Leagues';
    this.el('league-sim__problem').hidden = false;
  }

  private routeText(route: LeagueRoute): string {
    const query = route.query.toString();
    return query ? `${route.path}?${query}` : route.path;
  }

  private seasonRoute(year: number): string {
    return `/league/seasons/${year}`;
  }

  // ---- Values -------------------------------------------------------------------------------

  private async valuesFor(route: LeagueRoute): Promise<ViewValues> {
    const service = this.service;
    const { name, params, query } = route;
    if (name === 'home') {
      return { attrs: { importable: '' }, props: { recent: this.recents?.list() ?? [] } };
    }
    if (!service) throw new Error('No league service.');
    const league = await service.league();
    const all = [...league.seasons, ...(league.current ? [league.current] : [])];
    switch (name) {
      case 'dashboard':
        return {
          attrs: { saveable: '' },
          props: {
            teams: league.teams,
            championships: league.championships,
            current: league.current,
            seasons: league.seasons,
          },
        };
      case 'league-teams':
        return {
          props: { teams: league.teams, seasons: all, championships: league.championships },
        };
      case 'all-time-stats': {
        const ordered = [...all].sort((a, b) => a.year - b.year);
        const teams = new Map<number, SeasonTeam>();
        for (const [id, team] of league.teams) if (team) teams.set(id, team);
        return {
          attrs: { scope: 'all-time' },
          props: {
            years: ordered.map((s) => s.year),
            weeks: ordered.flatMap((s) => s.weeks),
            teams,
          },
        };
      }
      case 'league-team': {
        if (!league.teams.has(params.team)) throw new Error('The league has no such team.');
        const history = await service.teamHistory(params.team);
        return {
          attrs: { team: String(params.team) },
          props: {
            latest: league.teams.get(params.team) ?? null,
            seasons: all,
            playoffRecord: history.playoffRecord,
            championshipWins: history.championshipWins,
            championshipAppearances: history.championshipAppearances,
          },
        };
      }
      case 'seasons':
        return { props: { current: league.current, seasons: league.seasons } };
      default:
        return this.seasonValues(route, await service.season(params.year), query);
    }
  }

  private async seasonValues(
    route: LeagueRoute,
    season: SeasonSnapshot,
    query: URLSearchParams,
  ): Promise<ViewValues> {
    const { name, params } = route;
    const { data } = season;
    const attrs: Record<string, string | null> = {
      year: String(data.year),
      phase: season.phase,
    };
    const base = { weeks: data.weeks, teams: data.teams };
    const structure = { ...base, conferences: data.conferences };
    const ranked = { ...structure, standings: season.standings };
    switch (name) {
      case 'season':
        return {
          attrs: {
            ...attrs,
            'copied-from': season.copiedFrom === null ? null : String(season.copiedFrom),
          },
          props: { ...ranked, playoffs: data.playoffs, picture: season.picture },
        };
      case 'season-teams':
      case 'standings':
      case 'conference':
      case 'division-assign':
        return {
          attrs: {
            ...attrs,
            conference: 'conference' in params ? String(params.conference) : null,
            division: 'division' in params ? String(params.division) : null,
          },
          props: ranked,
        };
      case 'season-team-new': {
        const league = await this.service!.league();
        return {
          attrs: { ...attrs, conference: query.get('conference') },
          props: { ...structure, leagueTeams: league.teams },
        };
      }
      case 'season-stats':
        return { attrs: { ...attrs, scope: 'season' }, props: base };
      case 'season-team':
        return {
          attrs: { ...attrs, team: String(params.team) },
          props: {
            ...ranked,
            picture: season.picture?.entries.find((e) => e.team_id === params.team) ?? null,
          },
        };
      case 'conference-new':
        return { attrs: { ...attrs, mode: 'create' }, props: structure };
      case 'conference-edit':
        return {
          attrs: {
            ...attrs,
            mode: 'edit',
            conference: String(params.conference),
            'add-division': query.has('add-division') ? '' : null,
          },
          props: structure,
        };
      case 'schedule-new':
        return {
          attrs,
          props: {
            ...structure,
            scheduleOptions: season.scheduleOptions,
            playoffOptions: season.playoffOptions,
          },
        };
      case 'schedule':
        return { attrs, props: base };
      case 'week':
        return { attrs: { ...attrs, week: String(params.week) }, props: base };
      case 'playoff-picture':
        return {
          attrs,
          props: { ...structure, picture: season.picture, playoffOptions: season.playoffOptions },
        };
      case 'playoffs-new':
        return { attrs, props: { ...structure, playoffOptions: season.playoffOptions } };
      case 'playoffs':
        return { attrs, props: { ...structure, playoffs: data.playoffs } };
      case 'settings':
        return {
          attrs,
          props: {
            ...structure,
            playoffOptions: season.playoffOptions,
            scheduleOptions: season.scheduleOptions,
            seed: season.seed,
          },
        };
      default:
        return this.matchupValues(route, season);
    }
  }

  /** The matchup a matchup route names: a week's, or a playoff bracket's. */
  private matchupRef(route: LeagueRoute): MatchupRef {
    const { name, params } = route;
    if (name === 'week-matchup') {
      return { kind: 'week', week: params.week - 1, matchup: params.matchup };
    }
    return {
      kind: 'playoff',
      bracket:
        name === 'winners-playoff-matchup'
          ? 'winners'
          : name === 'conference-playoff-matchup'
            ? params.conference
            : 0,
      round: params.round - 1,
      matchup: params.matchup,
    };
  }

  private findMatchup(data: SeasonData, ref: MatchupRef): LeagueSeasonMatchup {
    const rounds =
      ref.kind === 'week'
        ? data.weeks
        : ref.bracket === 'winners'
          ? (data.playoffs.winners_bracket ?? [])
          : (data.playoffs.conference_brackets.get(ref.bracket) ?? []);
    const index = ref.kind === 'week' ? ref.week : ref.round;
    const matchup = rounds[index]?.matchups[ref.matchup];
    if (!matchup) throw new Error('The season has no such game.');
    return matchup;
  }

  private async matchupValues(route: LeagueRoute, season: SeasonSnapshot): Promise<ViewValues> {
    const ref = this.matchupRef(route);
    const matchup = this.findMatchup(season.data, ref);
    const records = new Map<number, LeagueTeamRecord>(season.standings);
    const teams = season.data.teams as Map<number, SeasonTeam>;
    return {
      attrs: {
        year: String(season.data.year),
        // A playoff game has no week; the matchup view knows only weeks (reported gap).
        week: ref.kind === 'week' ? String(ref.week + 1) : null,
        'matchup-index': String(ref.matchup),
      },
      props: {
        homeTeam: teams.get(matchup.home_team) ?? null,
        awayTeam: teams.get(matchup.away_team) ?? null,
        homeRecord: records.get(matchup.home_team) ?? null,
        awayRecord: records.get(matchup.away_team) ?? null,
        matchup,
        replay: await this.service!.replay(season.data.year, ref),
      },
    };
  }

  // ---- Intents ------------------------------------------------------------------------------

  private async handle(intent: LeagueIntent): Promise<void> {
    const service = this.service;
    const view = this.view;
    const route = this.current;
    const navigation = this.navigation;
    if (!service || !view || !route) return;
    let next: string | null = null;
    try {
      next = await this.perform(service, intent, view, route);
    } catch (err) {
      if (navigation !== this.navigation) return;
      if (intent.type === 'matchup-play') view.startFailed?.(errorText(err));
      else view.settleAction?.(errorText(err));
      return;
    }
    if (navigation !== this.navigation) return;
    if (intent.type !== 'matchup-play') view.settleAction?.();
    if (next) this.navigate(next);
    else if (intent.type !== 'playoffs-preview' && intent.type !== 'matchup-play') {
      await this.refresh();
    }
  }

  /** Makes the service call for an intent; resolves with where to go next, or null to stay. */
  private async perform(
    service: LeagueService,
    intent: LeagueIntent,
    view: LeagueView,
    route: LeagueRoute,
  ): Promise<string | null> {
    const back = (fallback: string): string => this.returnTo ?? fallback;
    switch (intent.type) {
      case 'league-create':
        await service.createLeague();
        return '/league';
      case 'league-import':
        await service.openLeague(intent.file);
        this.remember(intent.file.name);
        return '/league';
      case 'league-open-recent':
        if (!intent.file) throw new Error('Choose the league’s file to open it again.');
        await service.openLeague(intent.file);
        this.remember(intent.file.name);
        return '/league';
      case 'league-save':
        this.remember(await service.saveLeague());
        return null;
      case 'league-team-create':
        await service.addLeagueTeam();
        return null;
      case 'season-create':
        return this.seasonRoute(await service.createSeason(intent.copyFrom));
      case 'season-team-add':
        await service.addSeasonTeam(intent.year, intent.teamId, intent.team, intent.conference);
        return back(`${this.seasonRoute(intent.year)}/teams`);
      case 'season-team-assign':
        await service.assignTeam(intent.year, intent.teamId, intent.conference, intent.division);
        return route.name === 'division-assign'
          ? `${this.seasonRoute(intent.year)}/conferences/${intent.conference}`
          : null;
      case 'conference-create':
        await service.createConference(intent.year, intent.name, intent.divisions);
        return back(`${this.seasonRoute(intent.year)}/teams`);
      case 'conference-update':
        await service.updateConference(
          intent.year,
          intent.conference,
          intent.name,
          intent.divisions,
        );
        return back(`${this.seasonRoute(intent.year)}/conferences/${intent.conference}`);
      case 'schedule-generate':
        await service.generateSchedule(intent.year, intent.options, intent.playoffs, intent.seed);
        return this.seasonRoute(intent.year);
      case 'season-settings-save':
        await service.savePlayoffOptions(intent.year, intent.playoffs);
        return null;
      case 'playoffs-preview': {
        const { picture, preview } = await service.previewPlayoffs(intent.year, intent.playoffs);
        Object.assign(view, { picture, preview });
        return null;
      }
      case 'playoffs-start':
        await service.startPlayoffs(intent.year, intent.playoffs);
        return `${this.seasonRoute(intent.year)}/playoffs`;
      case 'matchup-play': {
        // The route says which game, a playoff game included; the intent names only weeks.
        const ref = this.matchupRef(route);
        const replay = await service.playMatchup(intent.year, ref, intent.colors);
        const season = await service.season(intent.year);
        Object.assign(view, { matchup: this.findMatchup(season.data, ref) });
        Object.assign(view, { replay });
        return null;
      }
      default:
        await service.simulate(intent);
        return null;
    }
  }

  private remember(fileName: string): void {
    this.recents?.remember({
      name: fileName.replace(/\.json$/i, ''),
      fileName,
      source: 'Local file',
    });
  }

  attributeChangedCallback(_name: string, oldValue: string | null, newValue: string | null): void {
    if (this._initialized && oldValue !== newValue) void this.show();
  }

  connectedCallback(): void {
    if (this._initialized) return;
    this._initialized = true;
    void this.show().then(() => this.resolveReady());
  }
}

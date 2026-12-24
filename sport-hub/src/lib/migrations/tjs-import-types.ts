/**
 * TJS (slackline-tjs.com) API shapes for the results import migration.
 *
 * Reference fixtures:
 * - home-example.json — one element from `GET …/public/home` (`ended[]`)
 * - bootstrap-example.json — `GET …/public/{public_code}/bootstrap`
 */

// ---------------------------------------------------------------------------
// Shared primitives
// ---------------------------------------------------------------------------

export interface TjsCountry {
  id?: number | null;
  name?: string | null;
  iso2?: string | null;
  emoji?: string | null;
  currency_symbol?: string | null;
  prefix?: string | null;
}

export interface TjsIdName {
  id?: number;
  name?: string;
}

export interface TjsPrizeBreakdown {
  first?: string | null;
  second?: string | null;
  third?: string | null;
  fourth?: string | null;
  total?: string | null;
}

export interface TjsSocialLinks {
  website?: string;
  instagram?: string;
  youtube?: string;
  [key: string]: string | undefined;
}

export interface TjsUser {
  id?: number;
  name?: string;
  surname?: string;
  full_name?: string;
  username?: string | null;
  img_path?: string | null;
  country?: TjsCountry;
  social_links?: TjsSocialLinks | Record<string, unknown> | unknown[];
}

export interface TjsCoOrganizer {
  competition_user_id?: number;
  role_id?: number;
  status_id?: number;
  user?: TjsUser;
}

export interface TjsCompetitionFormatDetails {
  is_open?: boolean;
  is_vs?: boolean;
  is_qualification_dual?: boolean;
  participant_size?: number | null;
  judges?: number | null;
  days_online?: number | null;
  athletes_min?: number | null;
}

export interface TjsCompetitionInfo {
  fees?: string;
  gender?: string;
  category?: string;
  prize_amount?: number;
  prize_breakdown?: TjsPrizeBreakdown;
  url_event?: string;
  url_social?: string;
}

export interface TjsCompetitionOverview {
  name?: string;
  image?: string;
  country?: TjsCountry;
  location?: string;
}

export interface TjsCompetitionLinks {
  event?: string;
  social?: string;
  location?: string;
}

export interface TjsCompetitionDescriptions {
  rule?: TjsIdName;
  type?: TjsIdName;
  category?: string;
  gender?: string;
}

export interface TjsCompetitionCore {
  id?: number;
  channel_code?: string;
  name?: string;
  timer_access_code?: string;
  active_timer_round_id?: number | null;
  rule?: TjsIdName;
  type?: TjsIdName;
  organizer?: TjsUser;
  co_organizers?: TjsCoOrganizer[];
  dates?: { start?: string; end?: string };
  country?: TjsCountry;
  location?: string;
  image?: string;
  details?: TjsCompetitionFormatDetails;
  info?: TjsCompetitionInfo;
  overview?: TjsCompetitionOverview;
  schedule?: { start?: string; end?: string };
  format?: TjsCompetitionFormatDetails;
  pricing?: {
    fees?: string;
    prize_amount?: number;
    currency_symbol?: string;
    prefix?: string | null;
    prize_breakdown?: TjsPrizeBreakdown;
  };
  descriptions?: TjsCompetitionDescriptions;
  links?: TjsCompetitionLinks;
}

// ---------------------------------------------------------------------------
// Home list (`…/public/home` → ended[] item)
// ---------------------------------------------------------------------------

export interface TjsHomeChannelSettings {
  preferred_language?: string | null;
  preferred_theme?: string | null;
}

/** One channel row from the home API (metadata / event level on TJS). */
export interface TjsHomeChannel {
  competition_id?: number;
  channel_code?: string;
  public_code?: string;
  public_path?: string;
  title?: string;
  short_description?: string | null;
  status?: string;
  is_online?: boolean;
  poster_image?: string | null;
  settings?: TjsHomeChannelSettings;
  published_at?: string | null;
  competition?: TjsCompetitionCore;
  updated_at?: string;
}

export interface TjsHomeResponse {
  live?: TjsHomeChannel[];
  offline?: TjsHomeChannel[];
  upcoming?: TjsHomeChannel[];
  ended?: TjsHomeChannel[];
  server_now?: string;
}

// ---------------------------------------------------------------------------
// Bootstrap (`…/public/{public_code}/bootstrap`)
// ---------------------------------------------------------------------------

export interface TjsVsBracket {
  source?: string;
  contract_version?: string;
  mapping_status?: string;
  is_complete?: boolean;
  uses_legacy_overlay?: boolean;
  group?: string | null;
  match_number?: number | null;
  side?: string | null;
  block?: string | null;
  display_order?: number | null;
  seed_number?: number | null;
  slot_order?: number | null;
  match_key?: string | null;
  is_vs_winner?: boolean | null;
  legacy_overlay?: unknown;
}

export interface TjsAthleteStatsTrick {
  trick_id?: number;
  score?: number;
  level_id?: number;
  name?: string;
  detail?: string;
  subname?: string;
}

export interface TjsAthleteStatsRecentCompetition {
  competition_id?: number;
  name?: string;
  image?: string;
  host_country?: TjsCountry;
  date_start?: string;
  date_end?: string;
  participated_at?: string | null;
  position?: number;
  score?: number;
}

export interface TjsAthleteStats {
  country_code?: string | null;
  competitions_count?: number;
  scored_rounds_count?: number;
  rounds_scored_count?: number;
  average_round_score?: number;
  average_round_score_normalized?: number;
  average_round_score_raw?: number;
  round_duration_unit?: string;
  recent_competitions?: TjsAthleteStatsRecentCompetition[];
  top_tricks?: TjsAthleteStatsTrick[];
  top_positions?: { first?: number; second?: number; third?: number };
}

export interface TjsRoundAthlete {
  id?: number;
  round_id?: number;
  name?: string;
  subtitle?: string;
  tag?: string;
  stats?: TjsAthleteStats;
  round_status_id?: number;
  injured_at?: string | null;
  disqualified_at?: string | null;
  round_score?: number;
  round_variety?: number;
  round_style?: number;
  round_total_score?: number;
  vs_bracket?: TjsVsBracket;
  image?: string;
  default_image?: string;
  live_image?: string | null;
}

export interface TjsRound {
  id?: number;
  label?: string;
  round_number?: number;
  round_name?: string | null;
  round_size_id?: number | null;
  vs_group?: string | null;
  vs_match_number?: number | null;
  is_vs_winner?: boolean | null;
  vs_bracket?: TjsVsBracket;
  stage_code?: string;
  stage_label?: string;
  video_link?: string | null;
  injured_at?: string | null;
  disqualified_at?: string | null;
  started_scoring_at?: string | null;
  completed_scoring_at?: string | null;
  judging_duration_seconds?: number | null;
  athlete?: TjsRoundAthlete;
  live_image?: string | null;
}

export interface TjsRoundGroup {
  round_number?: number;
  stage_code?: string;
  stage_label?: string;
  rounds?: TjsRound[];
}

export interface TjsChannelModules {
  online_status?: boolean;
  operator_message?: boolean;
  athletes?: boolean;
  alerts?: boolean;
  audience_count?: boolean;
  public_vote?: boolean;
  youtube_embed?: boolean;
}

export interface TjsBootstrapAthleteListItem {
  competition_user_id?: number;
  user_id?: number;
  full_name?: string;
  order_number?: number;
  img_path?: string;
  birthday?: string | null;
  age?: number | null;
  country?: TjsCountry;
  slackline_since?: string | null;
  brand?: string | null;
  group?: string | null;
  is_isa_member?: boolean;
  stats?: TjsAthleteStats;
}

export interface TjsCompetitionUserProfile {
  country_name?: string;
  birthday?: string | null;
  age?: number | null;
  slackline_since?: string | null;
  brand?: string | null;
  group?: string | null;
  is_isa_member?: boolean;
}

export interface TjsCompetitionUser {
  id?: number;
  competition_user_id?: number;
  role_id?: number;
  role?: TjsIdName;
  status_id?: number;
  status?: TjsIdName;
  order_number?: number | null;
  fees_paid?: boolean;
  description?: string | null;
  is_creator?: boolean;
  source?: string;
  user?: TjsUser;
  profile?: TjsCompetitionUserProfile;
  stats?: TjsAthleteStats;
  /** Set when caching bootstrap with stats stripped (from stats.recent_competitions position). */
  final_position?: number;
}

/** Full `channel` object from bootstrap (contest level on TJS). */
export interface TjsBootstrapChannel {
  competition_id?: number;
  channel_code?: string;
  public_code?: string;
  public_path?: string;
  status?: string;
  is_online?: boolean;
  operator_message?: string | null;
  featured_on_home?: boolean;
  published_at?: string | null;
  last_operator_message_at?: string | null;
  modules?: TjsChannelModules;
  timer_access_code?: string;
  active_timer_round_id?: number | null;
  rounds?: TjsRound[];
  round_groups?: TjsRoundGroup[];
  settings?: unknown[] | Record<string, unknown>;
  services?: unknown[];
  approved_athletes_count?: number;
  updated_at?: string;
  version?: number;
  server_now?: string;
  title?: string;
  short_description?: string | null;
  poster_image?: string | null;
  competition?: TjsCompetitionCore;
  competition_users?: TjsCompetitionUser[];
  athletes?: TjsBootstrapAthleteListItem[];
}

export interface TjsBootstrapResponse {
  channel: TjsBootstrapChannel;
  visitor_token?: string;
  visitor_expires_at?: string;
  visitor_key?: string;
}

// ---------------------------------------------------------------------------
// Import cache & SportHub transform output
// ---------------------------------------------------------------------------

export interface TjsCachedChannel {
  home_data: TjsHomeChannel;
  bootstrap_data: TjsBootstrapResponse;
}

/** Persisted pull from TJS; keyed by `public_code`. */
export type TjsImportCache = Record<string, TjsCachedChannel>;

export interface TjsImportCacheEnvelope {
  fetchedAt: string;
  homeUrl: string;
  channels: TjsImportCache;
}
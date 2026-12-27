#!/usr/bin/env node
/**
 * Import events, contests, results, and judges from TJS (slackline-tjs.com).
 *
 * APIs:
 *   GET https://slackline-tjs.com/api/live-channels/public/home
 *   GET https://slackline-tjs.com/api/live-channels/public/{public_code}/bootstrap
 *
 * Cached locally as `tjs-import-cache.json`: `{ [public_code]: { home_data, bootstrap_data }, _meta? }`.
 * Bootstrap entries in the cache omit `stats` (athlete `final_position` is denormalized on competition_users).
 * TJS types: ./tjs-import-types.ts (see home-example.json, bootstrap-example.json).
 *
 * Gender-specific TJS channels (e.g. "… - Women" / "Male - …") are merged into one SportHub event
 * with one contest per channel.
 *
 * Usage:
 *   pnpm migrate:tjs-results:dry-run   → transform + write tjs-to-sporthub.json only
 *   pnpm migrate:tjs-results:execute   → transform + write JSON, prompt, then apply JSON to DynamoDB
 *
 * Edit DEFAULT_DISCIPLINE, DEFAULT_CONTEST_SIZE, REFRESH_TJS_BUNDLES_CACHE in this file before running.
 */

import { createInterface } from 'readline';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { normalizeCountryToIoc, isIocCountry } from '@utils/countries';
import { DISCIPLINE_ENUM_VALUES } from '@utils/discipline-enum-values';
import { normalizeContestGender, normalizeGender, parseGenderFromEventName, stripGenderFromEventName } from '@utils/gender';
import { calculatePointsForRank } from '@utils/points';
import {
  generateContestId,
  generateEventId,
  getContestSortKey,
  putEventItem,
  syncContestParticipationRecords,
} from '../event-contest-service';
import { getAllUserProfiles } from '../user-query-service';
import { slugBase } from '../user-service';
import type {
  ContestJudge,
  ContestRecord,
  ContestResult,
  EventMetadataRecord,
  EventOrganizer,
  UserProfileRecord,
} from '../relational-types';
import type { PendingUserData } from 'src/app/events/submit/types';
import type {
  TjsBootstrapChannel,
  TjsBootstrapResponse,
  TjsCachedChannel,
  TjsCompetitionUser,
  TjsHomeChannel,
  TjsHomeResponse,
  TjsImportCache,
  TjsImportCacheEnvelope,
  TjsRound,
} from './tjs-import-types';

export type {
  TjsBootstrapChannel,
  TjsBootstrapResponse,
  TjsCachedChannel,
  TjsHomeChannel,
  TjsHomeResponse,
  TjsImportCache,
} from './tjs-import-types';

const TJS_HOME_URL = 'https://slackline-tjs.com/api/live-channels/public/home';
const TJS_FETCH_DELAY_MS = 250;
const TJS_IMPORT_CACHE_FILE = resolve(process.cwd(), 'tjs-import-cache.json');
const TJS_IMPORT_OUTPUT_FILE = resolve(process.cwd(), 'tjs-to-sporthub.json');
/** When true, call TJS APIs and overwrite the cache file; when false, use the cache if present. */
const REFRESH_TJS_BUNDLES_CACHE = false;

const tjsBootstrapUrl = (publicCode: string) =>
  `https://slackline-tjs.com/api/live-channels/public/${encodeURIComponent(publicCode)}/bootstrap`;

const DEFAULT_DISCIPLINE = String(DISCIPLINE_ENUM_VALUES.TRICKLINE_AERIAL);
const DEFAULT_CONTEST_SIZE = 'OPEN' as ContestType;

/** Attribution for events imported from TJS. */
const TJS_IMPORT_CREATED_BY = 'ISA_F46B06EB';
const TJS_IMPORT_CREATED_BY_NAME = 'Muhammad Martinez';

const TJS_COMPETITION_VIEW_BASE = 'https://app.slackline-tjs.com/#/competitionView?id=';

const CACHE_META_KEY = '_meta';

const DRY_RUN = process.argv.includes('--dry-run');
const EXECUTE = process.argv.includes('--execute');
const VERBOSE = process.argv.includes('--verbose');

if (process.argv[1]?.includes('import-tjs-results') && !DRY_RUN && !EXECUTE) {
  console.error('❌ Error: Must specify either --dry-run or --execute');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// TJS → SportHub transform
// ---------------------------------------------------------------------------

export interface TjsSportHubEventImport {
  eventKey: string;
  metadata: EventMetadataRecord;
  contests: ContestRecord[];
}

export interface TjsImportOutputFile {
  generatedAt: string;
  sourceCacheFile: string;
  events: TjsSportHubEventImport[];
}

function tjsDateToIso(dateTime: string | undefined): string {
  if (!dateTime) return '';
  const m = dateTime.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : dateTime.slice(0, 10);
}

function stripDiacritics(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function normalizeEventName(name: string): string {
  return stripDiacritics(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function resolveContestGender(home: TjsHomeChannel, bootstrap: TjsBootstrapResponse): ContestGender {
  const channel = bootstrap.channel;
  const names = [
    channel.competition?.info?.gender,
    channel.competition?.descriptions?.gender,
    home.competition?.info?.gender,
    home.competition?.descriptions?.gender,
  ];
  for (const raw of names) {
    const mapped = normalizeContestGender(raw);
    if (mapped) return mapped;
  }
  for (const title of [channel.competition?.name, channel.title, home.competition?.name, home.title]) {
    if (!title) continue;
    const fromName = parseGenderFromEventName(title);
    if (fromName) return fromName;
  }
  return 'MIXED';
}

function displayEventName(home: TjsHomeChannel, bootstrap: TjsBootstrapResponse): string {
  const raw =
    home.competition?.name ??
    bootstrap.channel.competition?.name ??
    home.title ??
    bootstrap.channel.title ??
    '';

  return stripGenderFromEventName(raw) || raw;
}

function countryIocFromCompetition(home: TjsHomeChannel, bootstrap: TjsBootstrapResponse): string {
  const country =
    bootstrap.channel.competition?.country ??
    home.competition?.country;
  const label = country?.name ?? country?.iso2 ?? '';
  return (
    normalizeCountryToIoc(label) ??
    (country?.iso2 && isIocCountry(country.iso2) ? country.iso2.toUpperCase() : label)
  );
}

function competitionDates(home: TjsHomeChannel, bootstrap: TjsBootstrapResponse): { start: string; end: string } {
  const startRaw =
    bootstrap.channel.competition?.dates?.start ??
    home.competition?.dates?.start ??
    '';
  const endRaw =
    bootstrap.channel.competition?.dates?.end ??
    home.competition?.dates?.end ??
    startRaw;
  const start = tjsDateToIso(startRaw);
  const end = tjsDateToIso(endRaw) || start;
  return { start, end };
}

export function sportHubEventGroupKey(entry: TjsCachedChannel): string {
  const { home_data: home, bootstrap_data: bootstrap } = entry;
  const { start } = competitionDates(home, bootstrap);
  const baseName = displayEventName(home, bootstrap);
  const ioc = countryIocFromCompetition(home, bootstrap);
  return `${normalizeEventName(baseName)}|${start}|${ioc}`;
}

function eventLinks(home: TjsHomeChannel, bootstrap: TjsBootstrapResponse): string[] {
  const links = bootstrap.channel.competition?.links ?? home.competition?.links;
  const urls = [links?.event, links?.social, links?.location].filter(Boolean) as string[];
  return [...new Set(urls)];
}

function posterUrl(home: TjsHomeChannel, bootstrap: TjsBootstrapResponse): string | undefined {
  return (
    home.poster_image ??
    bootstrap.channel.poster_image ??
    home.competition?.image ??
    bootstrap.channel.competition?.image ??
    undefined
  );
}

/** YouTube URL from the `final` stage in bootstrap `round_groups` (used as contest/event thumbnail). */
function finalRoundVideoLink(bootstrap: TjsBootstrapResponse): string | undefined {
  const finalGroup = bootstrap.channel.round_groups?.find((g) => g.stage_code === 'final');
  if (!finalGroup?.rounds?.length) return undefined;
  for (const round of finalGroup.rounds) {
    const link = round.video_link?.trim();
    if (link) return link;
  }
  return undefined;
}

function prizeAmount(home: TjsHomeChannel, bootstrap: TjsBootstrapResponse): number | undefined {
  const raw =
    bootstrap.channel.competition?.info?.prize_amount ??
    bootstrap.channel.competition?.pricing?.prize_amount ??
    home.competition?.info?.prize_amount ??
    home.competition?.pricing?.prize_amount;
  return typeof raw === 'number' ? raw : undefined;
}

function normalizePersonName(name: string, surname: string): string {
  return stripDiacritics(`${name} ${surname}`)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function displayPersonName(name: string, surname: string): string {
  return `${name} ${surname}`.replace(/\s+/g, ' ').trim();
}

function personCountryIoc(country: string): string | undefined {
  return (
    normalizeCountryToIoc(country) ??
    (isIocCountry(country) ? country.toUpperCase() : undefined)
  );
}

interface ResolvedPerson {
  userId?: string;
  displayName: string;
  countryIoc?: string;
  athleteGender?: Gender;
  pendingUser?: PendingUserData;
}

function profileAthleteGender(profile: UserProfileRecord | undefined): Gender | undefined {
  if (!profile?.gender) return undefined;
  const normalized = normalizeGender(profile.gender);
  return normalized === 'MEN' || normalized === 'WOMEN' ? normalized : undefined;
}

function buildProfileNameIndex(profiles: UserProfileRecord[]): Map<string, UserProfileRecord[]> {
  const index = new Map<string, UserProfileRecord[]>();
  for (const profile of profiles) {
    if (!profile.name?.trim()) continue;
    const key = normalizePersonName(profile.name, profile.surname || '');
    const list = index.get(key) ?? [];
    list.push(profile);
    index.set(key, list);
  }
  return index;
}

function resolveProfile(
  name: string,
  surname: string,
  country: string,
  index: Map<string, UserProfileRecord[]>,
): ResolvedPerson {
  const displayName = displayPersonName(name, surname);
  const key = normalizePersonName(name, surname);
  const sourceIoc = personCountryIoc(country);
  let candidates = index.get(key) ?? [];
  if (candidates.length === 0 && name && surname) {
    candidates = index.get(normalizePersonName(surname, name)) ?? [];
  }

  let match: UserProfileRecord | undefined;
  if (candidates.length === 1) {
    match = candidates[0];
  } else if (candidates.length > 1 && sourceIoc) {
    match =
      candidates.find((p) => {
        const profileIoc = personCountryIoc(p.country || '');
        return profileIoc && profileIoc === sourceIoc;
      }) ?? candidates[0];
  }

  if (match) {
    return {
      userId: match.userId,
      displayName: displayPersonName(match.name || name, match.surname || surname),
      countryIoc: personCountryIoc(match.country || country) ?? sourceIoc,
      athleteGender: profileAthleteGender(match),
    };
  }

  const pendingSlug = slugBase(name, surname) || 'unknown';
  return {
    displayName,
    countryIoc: sourceIoc,
    pendingUser: {
      name,
      surname,
      email: `tjs-import+${pendingSlug}@pending.sporthub.local`,
      country: sourceIoc ?? country,
    },
  };
}

function personCountryLabel(user: TjsCompetitionUser['user'], profile?: TjsCompetitionUser['profile']): string {
  return profile?.country_name ?? user?.country?.name ?? user?.country?.iso2 ?? '';
}

function resolveTjsUser(
  user: TjsCompetitionUser['user'],
  country: string,
  index: Map<string, UserProfileRecord[]>,
): ResolvedPerson {
  const name = user?.name ?? '';
  const surname = user?.surname ?? '';
  const fallbackName = user?.full_name ?? '';
  const [fallbackFirst, ...fallbackRest] = fallbackName.trim().split(/\s+/);
  return resolveProfile(name || fallbackFirst || '', surname || fallbackRest.join(' '), country, index);
}

/** Manually determined by sports commission (offline discussion). */
const CONTEST_SIZE_OVERRIDES: Record<string, ContestType> = {
  'Can Batllo 2026': 'GRAND_SLAM',
  'Waterline meeting zaidin 2026': 'GRAND_SLAM',
  'URBAN AIRLINE Cup': 'GRAND_SLAM',
  'Hrimmeeting vol.3(SlackHighJump)': 'GRAND_SLAM',

  'Trickline Worldcup Munich 2026': 'WORLD_CUP',
  'Trickline Worldcup Munich 2026 - Men': 'WORLD_CUP', 
  'Trickline Worldcup Munich 2026 - Women': 'WORLD_CUP', 

  'XtremeDays 2026': 'GRAND_SLAM',

  'OutdoorMix 2026': 'WORLD_CUP',
  'OutdoorMix 2026 - Male': 'WORLD_CUP',
  'OutdoorMix 2026 - Female': 'WORLD_CUP',

  'TCN': 'OPEN',
  'Xmasters 2024': 'GRAND_SLAM',
  'Natural Games 2024': 'MASTERS',
  'CanBatllo2024': 'GRAND_SLAM',
  'XtremeDays': 'GRAND_SLAM',

  'WorldCup GIBBON': 'WORLD_CUP',
  'WorldCup GIBBON Munich': 'WORLD_CUP',
  'Male - WorldCup GIBBON': 'WORLD_CUP',
  'Female - WorldCup GIBBON': 'WORLD_CUP',
  'Male - WorldCup GIBBON Munich': 'WORLD_CUP', 
  'Female - WorldCup GIBBON Munich': 'WORLD_CUP', 

  'CanBatllo 2025': 'GRAND_SLAM',
  'Slack That Beach XII': 'GRAND_SLAM',
  "Santaline Wine'rs Cup III / Profesional": 'GRAND_SLAM',
  "Santaline Wine'rs Cup III / Iniciante": 'OPEN',
};

function resolveContestSize(entry: TjsCachedChannel): ContestType {
  const { home_data: home, bootstrap_data: bootstrap } = entry;
  const names = [
    home.competition?.name,
    home.title,
    bootstrap.channel.competition?.name,
    bootstrap.channel.title,
    displayEventName(home, bootstrap),
  ];

  for (const name of names) {
    const fromName = CONTEST_SIZE_OVERRIDES[name || ''];
    if (fromName) return fromName;
  }

  return DEFAULT_CONTEST_SIZE;
}

/** Later elimination stages sort before qualification when picking a score per athlete. */
const TJS_ROUND_STAGE_PRIORITY = [
  'final',
  'third_place',
  'stage4',
  'stage3',
  'stage2',
  'stage1',
  'qualification_2',
  'qualification_1',
] as const;

function tjsRoundStagePriority(stageCode: string | undefined): number {
  const idx = TJS_ROUND_STAGE_PRIORITY.indexOf(stageCode as (typeof TJS_ROUND_STAGE_PRIORITY)[number]);
  return idx >= 0 ? idx : TJS_ROUND_STAGE_PRIORITY.length;
}

function bestScoringRoundForAthleteUserId(rounds: TjsRound[], athleteUserId: number): TjsRound | undefined {
  const athleteRounds = rounds.filter(
    (round) =>
      round.athlete?.id === athleteUserId && typeof round.athlete.round_total_score === 'number',
  );
  if (athleteRounds.length === 0) return undefined;

  return athleteRounds.reduce((best, round) => {
    const bestPriority = tjsRoundStagePriority(best.stage_code);
    const roundPriority = tjsRoundStagePriority(round.stage_code);
    if (roundPriority < bestPriority) return round;
    if (roundPriority > bestPriority) return best;
    const bestScore = best.athlete!.round_total_score!;
    const roundScore = round.athlete!.round_total_score!;
    return roundScore > bestScore ? round : best;
  });
}

/** Rank athletes by `round_total_score` from each athlete's most advanced scored round. */
export function guessRanksFromRounds(channel: TjsBootstrapChannel): Map<number, number> {
  const rounds = channel.rounds ?? [];
  const scored: Array<{ userId: number; score: number }> = [];

  for (const cu of channel.competition_users ?? []) {
    if ((cu.role?.name ?? '').toLowerCase() !== 'athlete') continue;
    const userId = cu.user?.id;
    if (!userId) continue;
    const bestRound = bestScoringRoundForAthleteUserId(rounds, userId);
    const score = bestRound?.athlete?.round_total_score;
    if (typeof score !== 'number') continue;
    scored.push({ userId, score });
  }

  scored.sort((a, b) => b.score - a.score);

  const ranks = new Map<number, number>();
  let rank = 0;
  for (let i = 0; i < scored.length; i++) {
    const row = scored[i]!;
    if (i === 0 || row.score < scored[i - 1]!.score) {
      rank = i + 1;
    }
    ranks.set(row.userId, rank);
  }
  return ranks;
}

function competitionLabelFromChannel(channel: TjsBootstrapChannel): string {
  return channel.competition?.name ?? channel.title ?? channel.public_code ?? 'competition';
}

function finalPositionForCompetition(
  cu: TjsCompetitionUser,
  competitionId: number | undefined,
  options?: {
    channel?: TjsBootstrapChannel;
    roundRankByUserId?: Map<number, number>;
    competitionLabel?: string;
  },
): number | null {
  if (typeof cu.final_position === 'number' && cu.final_position > 0) {
    return cu.final_position;
  }
  if (competitionId) {
    const recent = cu.stats?.recent_competitions ?? [];
    const row = recent.find((c) => c.competition_id === competitionId);
    const position = row?.position;
    if (typeof position === 'number' && position > 0) return position;
  }

  const athleteName = cu.user?.full_name ?? cu.user?.name ?? 'unknown athlete';
  const userId = cu.user?.id;
  const roundRanks =
    options?.roundRankByUserId ??
    (options?.channel ? guessRanksFromRounds(options.channel) : undefined);

  if (userId && roundRanks?.has(userId)) {
    const guessed = roundRanks.get(userId)!;
    console.warn(
      `⚠️  Missing final_position for ${athleteName} @ ${options?.competitionLabel} (${competitionId}); guessed rank ${guessed}`,
    );
    return guessed;
  }

  console.warn(`⚠️  Missing final_position for ${athleteName} @ ${options?.competitionLabel}; could not guess from rounds`);
  return null;
}

/** Remove bulky `stats` trees from bootstrap payloads before writing the import cache. */
export function stripStatsDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripStatsDeep(item)) as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value)) {
      if (key === 'stats') continue;
      out[key] = stripStatsDeep(child);
    }
    return out as T;
  }
  return value;
}

/** Cache-sized bootstrap: denormalize athlete final ranks, then drop all `stats` fields. */
export function sanitizeBootstrapForCache(bootstrap: TjsBootstrapResponse): TjsBootstrapResponse {
  const data = structuredClone(bootstrap);
  const channel = data.channel;
  const competitionId = channel.competition?.id ?? channel.competition_id;
  const competitionLabel = competitionLabelFromChannel(channel);
  const roundRankByUserId = guessRanksFromRounds(channel);

  for (const cu of channel.competition_users ?? []) {
    if ((cu.role?.name ?? '').toLowerCase() !== 'athlete') continue;
    const position = finalPositionForCompetition(cu, competitionId, {
      roundRankByUserId,
      competitionLabel,
    });
    if (position != null) {
      cu.final_position = position;
    }
  }

  return stripStatsDeep(data);
}

function tjsCompetitionInfoUrl(home: TjsHomeChannel): string | undefined {
  const competitionId = home.competition_id;
  return competitionId != null ? `${TJS_COMPETITION_VIEW_BASE}${competitionId}` : undefined;
}

function organizerRoleFromTjsCompetitionUser(cu: TjsCompetitionUser): EventOrganizer['role'] {
  if (cu.source === 'co_organizer') return 'co-organizer';
  return 'organizer';
}

function mergeOrganizersInto(target: EventOrganizer[], additions: EventOrganizer[]): void {
  for (const o of additions) {
    const idx = target.findIndex(
      (e) => (e.userId && o.userId && e.userId === o.userId) || e.name === o.name,
    );
    if (idx < 0) {
      target.push(o);
      continue;
    }
    const existing = target[idx]!;
    const role: EventOrganizer['role'] =
      existing.role === 'organizer' || o.role === 'organizer' ? 'organizer' : 'co-organizer';
    target[idx] = {
      ...existing,
      ...o,
      userId: existing.userId || o.userId,
      role,
    };
  }
}

function collectOrganizers(
  home: TjsHomeChannel,
  bootstrap: TjsBootstrapResponse,
  profileIndex: Map<string, UserProfileRecord[]>,
): EventOrganizer[] {
  const organizers: EventOrganizer[] = [];
  const comp = bootstrap.channel.competition ?? home.competition;

  const addUser = (
    user: TjsCompetitionUser['user'] | undefined,
    country?: string,
    role: EventOrganizer['role'] = 'organizer',
  ) => {
    if (!user) return;
    const resolved = resolveTjsUser(user, country ?? personCountryLabel(user), profileIndex);

    organizers.push({
      userId: resolved.userId || '',
      name: resolved.displayName,
      role,
      ...(resolved.pendingUser ? { pendingUser: resolved.pendingUser } : {}),
    });
  };

  for (const cu of bootstrap.channel.competition_users ?? []) {
    if ((cu.role?.name ?? '').toLowerCase() !== 'organizer') continue;
    addUser(cu.user, personCountryLabel(cu.user, cu.profile), organizerRoleFromTjsCompetitionUser(cu));
  }
  addUser(comp?.organizer, personCountryLabel(comp?.organizer));
  for (const co of comp?.co_organizers ?? []) {
    addUser(co.user, personCountryLabel(co.user), 'co-organizer');
  }

  const deduped: EventOrganizer[] = [];
  mergeOrganizersInto(deduped, organizers);
  return deduped;
}

function collectJudges(
  bootstrap: TjsBootstrapResponse,
  profileIndex: Map<string, UserProfileRecord[]>,
): ContestJudge[] {
  const judges: ContestJudge[] = [];
  for (const cu of bootstrap.channel.competition_users ?? []) {
    if ((cu.role?.name ?? '').toLowerCase() !== 'judge') continue;
    const resolved = resolveTjsUser(cu.user, personCountryLabel(cu.user, cu.profile), profileIndex);
    judges.push(
      resolved.userId
        ? { userId: resolved.userId, name: resolved.displayName, role: 'judge' }
        : {
            userId: '',
            name: resolved.displayName,
            role: 'judge',
            pendingUser: resolved.pendingUser,
          },
    );
  }
  return judges;
}

function collectResults(
  bootstrap: TjsBootstrapResponse,
  contestSize: ContestType,
  profileIndex: Map<string, UserProfileRecord[]>,
): ContestResult[] {
  const channel = bootstrap.channel;
  const competitionId = channel.competition?.id ?? channel.competition_id;
  const competitionLabel = competitionLabelFromChannel(channel);
  const roundRankByUserId = guessRanksFromRounds(channel);
  const numContestants = channel.athletes?.length ?? 0;
  const athletes: Array<{ cu: TjsCompetitionUser; rank: number }> = [];

  for (const cu of channel.competition_users ?? []) {
    if ((cu.role?.name ?? '').toLowerCase() !== 'athlete') continue;
    const rank = finalPositionForCompetition(cu, competitionId, {
      roundRankByUserId,
      competitionLabel,
    });
    if (!rank) continue;
    athletes.push({ cu, rank });
  }
  athletes.sort((a, b) => a.rank - b.rank);
  if (athletes.length === 0) return [];

  return athletes.map(({ cu, rank }) => {
    const person = resolveTjsUser(cu.user, personCountryLabel(cu.user, cu.profile), profileIndex);    
    const isaPoints = calculatePointsForRank(rank, contestSize, numContestants);
    const isPending = !person.userId && Boolean(person.pendingUser);

    return {
      rank,
      id: person.userId || '',
      name: person.displayName,
      country: person.countryIoc,
      isaPoints,
      isPending,
      ...(isPending ? { pendingUser: person.pendingUser } : {}),
    };
  });
}

function buildContestFromChannel(
  entry: TjsCachedChannel,
  eventId: string,
  eventName: string,
  profileIndex: Map<string, UserProfileRecord[]>,
  contestIndex: number,
): ContestRecord | null {
  const { home_data: home, bootstrap_data: bootstrap } = entry;
  const channel = bootstrap.channel;
  const { start, end } = competitionDates(home, bootstrap);
  const countryIoc = countryIocFromCompetition(home, bootstrap);
  const contestGender = resolveContestGender(home, bootstrap);
  const contestSize = resolveContestSize(entry);
  const results = collectResults(bootstrap, contestSize, profileIndex);
  if (results.length === 0) {
    const label = channel.competition?.name ?? channel.title ?? channel.public_code ?? '?';
    console.warn(`⚠️  Skipping contest (no final results): ${label}`);
    return null;
  }

  const contestId = generateContestId();
  const ruleName = channel.competition?.rule?.name ?? home.competition?.rule?.name;
  const ruleId = channel.competition?.rule?.id ?? home.competition?.rule?.id;
  const prize = prizeAmount(home, bootstrap);
  const poster = posterUrl(home, bootstrap);
  const thumbnailUrl = finalRoundVideoLink(bootstrap) ?? poster;
  const organizers = collectOrganizers(home, bootstrap, profileIndex);

  return {
    eventId,
    sortKey: getContestSortKey({ contestId, discipline: String(DEFAULT_DISCIPLINE) } as ContestRecord),
    contestId,
    discipline: String(DEFAULT_DISCIPLINE),
    startDate: start,
    endDate: end,
    contestDate: start,
    dateSortKey: `${start}#${eventId}`,
    country: countryIoc,
    eventName,
    gender: contestGender,
    ageCategory: 'ALL',
    contestSize,
    prize,
    profileUrl: poster,
    thumbnailUrl,
    infoUrl: tjsCompetitionInfoUrl(home),
    results,
    judges: collectJudges(bootstrap, profileIndex),
    organizers,
    judgingSystem: ruleName === "TJS v4.0" || ruleId === 4 ? 'TJS_V4' : ruleName as JudgingSystem,
    createdAt: Date.now(),
    contestIndex,
  };
}

function publishedAtFromChannel(entry: TjsCachedChannel): string | null {
  const fromHome = entry.home_data.published_at;
  const fromBootstrap = entry.bootstrap_data.channel.published_at;
  return (fromHome ?? fromBootstrap) || null;
}

function earliestPublishedAt(channels: Array<{ entry: TjsCachedChannel }>): string | null {
  let earliest: string | null = null;
  let earliestMs = Number.POSITIVE_INFINITY;
  for (const { entry } of channels) {
    const publishedAt = publishedAtFromChannel(entry);
    if (!publishedAt) continue;
    const ms = Date.parse(publishedAt);
    if (!Number.isFinite(ms)) continue;
    if (ms < earliestMs) {
      earliestMs = ms;
      earliest = publishedAt;
    }
  }
  return earliest;
}

/**
 * Group TJS channels by de-gendered title + start date + country; emit SportHub metadata + contests.
 */
export function transformTjsCacheToSportHub(
  cache: TjsImportCache,
  profileIndex: Map<string, UserProfileRecord[]>,
): TjsSportHubEventImport[] {
  const byEvent = new Map<string, Array<{ publicCode: string; entry: TjsCachedChannel }>>();

  for (const [publicCode, entry] of Object.entries(cache)) {
    if (publicCode === CACHE_META_KEY) continue;
    const key = sportHubEventGroupKey(entry);
    const list = byEvent.get(key) ?? [];
    list.push({ publicCode, entry });
    byEvent.set(key, list);
  }

  const imports: TjsSportHubEventImport[] = [];

  for (const [eventKey, channels] of byEvent) {
    if (VERBOSE) console.log(`\n🗓️ Event: ${eventKey}`);
    channels.sort((a, b) => a.publicCode.localeCompare(b.publicCode));
    const primary = channels[0]!.entry;
    const eventName = displayEventName(primary.home_data, primary.bootstrap_data);
    let startDate = '';
    let endDate = '';
    let countryIoc = '';
    const links = new Set<string>();
    let poster: string | undefined;
    let finalVideoThumbnail: string | undefined;
    const organizers: EventOrganizer[] = [];
    const contests: ContestRecord[] = [];

    for (const { entry } of channels) {
      const dates = competitionDates(entry.home_data, entry.bootstrap_data);
      if (!startDate || dates.start < startDate) startDate = dates.start;
      if (!endDate || dates.end > endDate) endDate = dates.end;
      countryIoc = countryIoc || countryIocFromCompetition(entry.home_data, entry.bootstrap_data);
      for (const link of eventLinks(entry.home_data, entry.bootstrap_data)) links.add(link);
      poster = poster ?? posterUrl(entry.home_data, entry.bootstrap_data);
      finalVideoThumbnail =
        finalVideoThumbnail ?? finalRoundVideoLink(entry.bootstrap_data);
      mergeOrganizersInto(
        organizers,
        collectOrganizers(entry.home_data, entry.bootstrap_data, profileIndex),
      );
    }

    if (!startDate || !eventName) continue;

    const publishedAt = earliestPublishedAt(channels);
    const eventId = generateEventId(startDate || publishedAt);
    if (!publishedAt && VERBOSE) {
      console.warn(`   No published_at for "${eventName}" — eventId uses start date fallback`);
    }
    const metadata: EventMetadataRecord = {
      eventId,
      sortKey: 'Metadata',
      eventName,
      startDate,
      endDate,
      country: countryIoc,
      contestCount: 0,
      links: [...links],
      type: 'competition',
      status: 'published',
      createdAt: Date.now(),
      createdBy: TJS_IMPORT_CREATED_BY,
      createdByName: TJS_IMPORT_CREATED_BY_NAME,
      disciplines: [String(DEFAULT_DISCIPLINE)],
      organizers,
      thumbnailUrl: finalVideoThumbnail ?? poster,
      profileUrl: poster,
    };

    channels.forEach(({ entry }, idx) => {
      const contest = buildContestFromChannel(entry, eventId, eventName, profileIndex, idx);
      if (contest) contests.push(contest);
    });

    if (contests.length === 0) continue;
    metadata.contestCount = contests.length;
    if (!metadata.thumbnailUrl && contests[0]?.thumbnailUrl) {
      metadata.thumbnailUrl = contests[0].thumbnailUrl;
    }
    imports.push({ eventKey, metadata, contests });
  }

  return imports;
}

// ---------------------------------------------------------------------------
// Cache I/O & API fetch
// ---------------------------------------------------------------------------

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json() as Promise<T>;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function isCacheEnvelope(value: unknown): value is TjsImportCacheEnvelope {
  return (
    typeof value === 'object' &&
    value !== null &&
    'channels' in value &&
    typeof (value as TjsImportCacheEnvelope).channels === 'object'
  );
}

function readImportCache(): TjsImportCache | null {
  if (!existsSync(TJS_IMPORT_CACHE_FILE)) return null;
  try {
    const parsed: unknown = JSON.parse(readFileSync(TJS_IMPORT_CACHE_FILE, 'utf8'));
    if (isCacheEnvelope(parsed)) return parsed.channels;
    if (typeof parsed === 'object' && parsed !== null) {
      const { _meta, ...channels } = parsed as TjsImportCache & { _meta?: unknown };
      void _meta;
      return channels as TjsImportCache;
    }
    return null;
  } catch (err) {
    console.warn(
      `⚠️  Could not read ${TJS_IMPORT_CACHE_FILE}: ${err instanceof Error ? err.message : err}`,
    );
    return null;
  }
}

function writeImportCache(channels: TjsImportCache): void {
  const slimChannels: TjsImportCache = {};
  for (const [publicCode, entry] of Object.entries(channels)) {
    if (publicCode === CACHE_META_KEY) continue;
    slimChannels[publicCode] = {
      home_data: entry.home_data,
      bootstrap_data: sanitizeBootstrapForCache(entry.bootstrap_data),
    };
  }
  const payload = {
    [CACHE_META_KEY]: { fetchedAt: new Date().toISOString(), homeUrl: TJS_HOME_URL },
    ...slimChannels,
  };
  writeFileSync(TJS_IMPORT_CACHE_FILE, `${JSON.stringify(payload, null, 2)}\n`);
}

async function fetchImportCacheFromApi(): Promise<TjsImportCache> {
  const cache: TjsImportCache = {};
  console.log(`Fetching ${TJS_HOME_URL}…`);
  const home = await fetchJson<TjsHomeResponse>(TJS_HOME_URL);
  const items = home.ended ?? [];
  console.log(`/home returned ${items.length} ended channel(s)`);

  for (let i = 0; i < items.length; i++) {
    const home_data = items[i]!;
    const code = home_data.public_code;
    if (!code) continue;
    try {
      const bootstrap_data = await fetchJson<TjsBootstrapResponse>(tjsBootstrapUrl(code));
      cache[code] = { home_data, bootstrap_data };
    } catch (err) {
      console.warn(`⚠️  /bootstrap failed with ${code}: ${err instanceof Error ? err.message : err}`);
    }
    if (TJS_FETCH_DELAY_MS > 0 && i < items.length - 1) await sleep(TJS_FETCH_DELAY_MS);
  }
  return cache;
}

async function loadImportCache(): Promise<TjsImportCache> {
  if (!REFRESH_TJS_BUNDLES_CACHE) {
    const cached = readImportCache();
    if (cached && Object.keys(cached).filter((k) => k !== CACHE_META_KEY).length > 0) {
      const count = Object.keys(cached).length;
      console.log(`Using ${count} channel(s) from cache: ${TJS_IMPORT_CACHE_FILE}`);
      return cached;
    }
  }
  const channels = await fetchImportCacheFromApi();

  writeImportCache(channels);
  console.log(`Wrote ${Object.keys(channels).length} channel(s) to ${TJS_IMPORT_CACHE_FILE}`);
  return channels;
}

function writeImportOutput(events: TjsSportHubEventImport[]): void {
  const payload: TjsImportOutputFile = {
    generatedAt: new Date().toISOString(),
    sourceCacheFile: TJS_IMPORT_CACHE_FILE,
    events,
  };
  writeFileSync(TJS_IMPORT_OUTPUT_FILE, `${JSON.stringify(payload, null, 2)}\n`);
}

function readImportOutput(): TjsImportOutputFile {
  if (!existsSync(TJS_IMPORT_OUTPUT_FILE)) {
    throw new Error(`Import output not found: ${TJS_IMPORT_OUTPUT_FILE}`);
  }
  const parsed = JSON.parse(readFileSync(TJS_IMPORT_OUTPUT_FILE, 'utf8')) as TjsImportOutputFile;
  if (!Array.isArray(parsed.events)) {
    throw new Error(`Invalid import output (missing events[]): ${TJS_IMPORT_OUTPUT_FILE}`);
  }
  return parsed;
}

async function promptToApplyImport(outputPath: string): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await new Promise<string>((resolve) => {
      rl.question(
        `\nReview and edit ${outputPath}, then type "yes" to write these records to DynamoDB: `,
        resolve,
      );
    });
    return answer.trim().toLowerCase() === 'yes';
  } finally {
    rl.close();
  }
}

async function applyImportOutput(file: TjsImportOutputFile): Promise<void> {
  let metadataWritten = 0;
  let contestsWritten = 0;

  for (const { metadata, contests } of file.events) {
    const eventId = metadata.eventId;
    const eventName = metadata.eventName;
    const metaRecord: EventMetadataRecord = {
      ...metadata,
      contestCount: contests.length,
    };

    await putEventItem(metaRecord as unknown as Record<string, unknown>);
    metadataWritten += 1;

    for (const contest of contests) {
      const contestRecord: ContestRecord = {
        ...contest,
        eventId,
        eventName,
      };
      await putEventItem(contestRecord as unknown as Record<string, unknown>);
      await syncContestParticipationRecords(eventId, contestRecord);
      contestsWritten += 1;
    }
  }

  console.log(`\nWrote ${metadataWritten} Metadata record(s) and ${contestsWritten} Contest record(s).`);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  console.log(`\n=== TJS results import (${DRY_RUN ? 'DRY RUN' : 'EXECUTE'}) ===\n`);

  const cache = await loadImportCache();
  const channelCount = Object.keys(cache).filter((k) => k !== CACHE_META_KEY).length;
  console.log(`Loaded ${channelCount} TJS channel(s)\n`);

  const profiles = await getAllUserProfiles();
  const profileIndex = buildProfileNameIndex(profiles);
  console.log(`Loaded ${profiles.length} user Profile record(s) for name matching\n`);

  const eventImports = transformTjsCacheToSportHub(cache, profileIndex);
  const contestCount = eventImports.reduce((n, e) => n + e.contests.length, 0);
  console.log(`Transformed into ${eventImports.length} SportHub event(s), ${contestCount} contest(s)\n`);

  writeImportOutput(eventImports);
  console.log(`Wrote import payload → ${TJS_IMPORT_OUTPUT_FILE}`);

  console.log('\n--- Summary ---');
  console.log(`TJS channels: ${channelCount}`);
  console.log(`SportHub events: ${eventImports.length}`);
  console.log(`Contests: ${contestCount}`);

  if (DRY_RUN) {
    console.log('\nDry run complete. Edit the JSON if needed, then run with --execute to apply.');
    return;
  }

  const proceed = await promptToApplyImport(TJS_IMPORT_OUTPUT_FILE);
  if (!proceed) {
    console.log('\nAborted — no DynamoDB writes.');
    return;
  }

  const output = readImportOutput();
  console.log(`\nApplying ${output.events.length} event(s) from ${TJS_IMPORT_OUTPUT_FILE}…`);
  await applyImportOutput(output);
}

const isMigrationCli = Boolean(process.argv[1]?.includes('import-tjs-results'));
if (isMigrationCli) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
import { revalidateTag, unstable_cache } from 'next/cache';
import type {
  ContestJudge,
  ContestRecord,
  ContestResult,
  EventMetadataRecord,
  ContestParticipant,
  AthleteParticipationRecord,
  UserProfileRecord,
  EventRecord,
  UserRecord,
} from './relational-types';
import {
  getAthleteParticipations as getAthleteParticipationsOptimized,
  getAllUserProfiles,
  getAthleteProfilesBatch,
} from './user-query-service';
import { dynamodb, USERS_TABLE } from './dynamodb';
import { getEvent, getContest, scanAllEventItems, isPublishedEventStatus } from './event-contest-service';
import { MAP_CONTEST_TYPE_ENUM_TO_NAME, MAP_CONTEST_GENDER_ENUM_TO_NAME } from '@utils/consts';
import { searchIncludes } from '@utils/strings';

function parseContestGender(raw: unknown): ContestGender | undefined {
  const normalized = String(raw ?? '').trim();
  if (normalized === 'MEN_ONLY' || normalized === 'WOMEN_ONLY' || normalized === 'MIXED') {
    return normalized;
  }
  const asNum = Number(normalized);
  if (Number.isInteger(asNum) && MAP_CONTEST_GENDER_ENUM_TO_NAME[asNum]) {
    return MAP_CONTEST_GENDER_ENUM_TO_NAME[asNum];
  }
  return undefined;
}

function parseContestSize(raw: Record<string, unknown>): string | undefined {
  const explicit = raw.contestSize;
  if (explicit != null && String(explicit) !== '') {
    return String(explicit);
  }
  const category = raw.category;
  if (category != null && category !== '') {
    return MAP_CONTEST_TYPE_ENUM_TO_NAME[Number(category)];
  }
  return undefined;
}

import { getWorldRecordsSheet, getWorldFirstsSheet } from './google-sheets';
import { firstTitle, recordTitle } from './records-logic';
import {
  getPublicWorldFirsts,
  getPublicWorldRecords,
  hasRecordsData,
  type WorldFirst,
  type WorldRecord,
} from './records-service';
import { isContestDateInSeason, resolveSeasonYears } from '@utils/season';

// PERFORMANCE OPTIMIZATION: Simple in-memory cache with TTL
interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number; // Time to live in milliseconds
}

class SimpleCache {
  private cache = new Map<string, CacheEntry<unknown>>();

  set<T>(key: string, data: T, ttlMs: number = 60000): void { // Default 1 minute TTL
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl: ttlMs
    });
  }

  get<T>(key: string): T | null {
    const entry = this.cache.get(key) as CacheEntry<T> | undefined;

    if (!entry) return null;

    // Check if cache entry has expired
    if (Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      return null;
    }

    return entry.data;
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }
}

const cache = new SimpleCache();

// Export cache utilities
export const invalidateUsersCache = () => {
  // Clear all user caches regardless of subtype
  ['', 'athlete', 'admin'].forEach(subtype => {
    cache.delete(`users-data-${subtype}`);
  });
};

export const invalidateContestsCache = () => {
  cache.delete('contests-data');
};

// ===========================================
// USER DATA SERVICES
// ===========================================
export async function getUsers({ subtype }: { subtype: string }): Promise<Partial<UserRecord>[]> {
  const cacheKey = `users-data-${subtype}`;
  const cached = cache.get<UserRecord[]>(cacheKey);
  if (cached) return cached;

  try {
    const items = await getAllUserProfiles();
    if (!items || items.length === 0) {
      return [];
    }

    const users = items
      .filter(item => item.name || item.surname || item.athleteSlug)
      .map(userRecord => ({
        name: (userRecord.name || userRecord.athleteSlug || '') as string,
        surname: (userRecord.surname || '') as string,
        userId: (userRecord.userId || '') as string,
      }));

    // Cache the results
    cache.set(cacheKey, users, 120000); // Cache for 2 minutes

    return users;
  } catch (error) {
    console.error('Error fetching user data:', error);
    return [];
  }
}

// ===========================================
// RANKINGS AND ATHLETES DATA SERVICES
// ===========================================

interface ParticipationMetadata { 
  participations: AthleteParticipationRecord[];
  total: number;
};

export interface AthleteRanking {
  userId: string;
  name: string;
  surname?: string;
  fullName?: string;
  country: string;
  gender?: 'male' | 'female' | 'other';
  ageCategory?: string;
  age?: number;
  disciplines: string[];
  points: number;
  profileImage?: string;
  contestsParticipated?: number;
  topParticipations: AthleteParticipationRecord[];
  rank?: number;
}

function mapProfileToRanking(profile: UserProfileRecord, participationMetadata?: ParticipationMetadata): AthleteRanking {
  const name = (profile.name as string) || (profile.athleteSlug as string)?.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) || '';
  const surname = (profile.surname as string) || '';
  const country = (profile.country as string) || '-';
  const fullName = `${name} ${surname}`.trim();
  const birthdate = profile.birthdate as string | undefined;
  const age = (() => {
    if (!birthdate) return undefined;
    const birth = new Date(birthdate);
    const now = new Date();
    let a = now.getFullYear() - birth.getFullYear();
    if (now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())) a--;
    return a;
  })();

  return {
    userId: (profile.userId as string) || '',
    name,
    surname,
    fullName,
    country,
    gender: (profile.gender as 'male' | 'female' | undefined) ?? undefined,
    ageCategory: 'Open',
    age,
    disciplines: [],
    points: participationMetadata?.total || 0,
    profileImage: (profile.thumbnailUrl as string) || (profile.profileUrl as string) || undefined,
    contestsParticipated: (profile.contestCount as number) || 0,
    topParticipations: participationMetadata?.participations || [],
  };
}

/**
 * Aggregate season-specific points from Participation records.
 * Participation records store per-contest points and contestDate, making them
 * the authoritative source for season totals (unlike Ranking records which
 * may store all-time aggregates depending on how they were seeded/migrated).
 */
async function getRankingsForSeason(
  season: string,
  discipline?: string,
): Promise<{ men: AthleteRanking[]; women: AthleteRanking[] }> {

  // Scan all participation records — filter by contestDate and discipline client-side
  const participations: AthleteParticipationRecord[] = await dynamodb.scanItems(USERS_TABLE, {
    filterExpression: 'begins_with(sortKey, :pfix)',
    expressionAttributeValues: { ':pfix': 'Participation:' },
    projectionExpression: 'userId, #pts, contestDate, discipline, eventId, contestId',
    expressionAttributeNames: { '#pts': 'points' },
  });

  const participationsByUserId = participations.reduce((participationsByUserId, participationRecord) => {
    const { contestDate, discipline: contestDiscipline, userId } = participationRecord;

    const isInSeason = isContestDateInSeason(contestDate, season);
    const isSelectedDiscipline = !discipline || (discipline && discipline == contestDiscipline);

    if (isInSeason && isSelectedDiscipline) {
      if (participationsByUserId[userId]) {
        participationsByUserId[userId].push(participationRecord);
      } else {
        participationsByUserId[userId] = [participationRecord];
      }
    }

    return participationsByUserId;
  }, {} as Record<string, AthleteParticipationRecord[]>);

  if (Object.entries(participationsByUserId).length === 0) {
    return { men: [], women: [] };
  }

  const topParticipationsByUserId = Object.entries(participationsByUserId).reduce(
    (topParticipationsByUserId, [userId, participations]) => {
      // Sort highest to lowest
      const topParticipations = participations.sort((a, b) => Number(b.points) - Number(a.points)).slice(0, 2);
      const mostPoints = Number(topParticipations?.[0]?.points || 0);
      const secondMostPoints = Number(topParticipations?.[1]?.points || 0);
      topParticipationsByUserId[userId] = {
        participations: topParticipations,
        total: mostPoints + secondMostPoints,
      };
      return topParticipationsByUserId;
    },
    {} as Record<string, ParticipationMetadata>
  );

  const userIds = Object.keys(participationsByUserId);
  const athleteProfiles = await getAthleteProfilesBatch(userIds);

  const rankings = Object.entries(topParticipationsByUserId)
    .map(([userId, participationData]) => {
      const profile = athleteProfiles.get(userId);
      if (!profile) return null;
      return mapProfileToRanking(profile, participationData);
    })
    .filter((r): r is AthleteRanking => r !== null)
    .sort((a, b) => b.points - a.points);

  const men = rankings.filter(r => r.gender === 'male');
  const women = rankings.filter(r => r.gender === 'female');

  men.forEach((r, idx) => r.rank = idx + 1);
  women.forEach((r, idx) => r.rank = idx + 1);

  return { men, women };
}

/**
 * Get athletes for the rankings table, optionally scoped to a specific year.
 * - season = undefined or 'LAST_3_YEARS': aggregate the 3 most recent competition years
 * - season = '2024' (or any specific year): aggregate that year's Ranking records
 */
export async function getRankingsData(
  season: string = "LAST_3_YEARS",
  discipline?: string,
  gender?: Gender,
): Promise<AthleteRanking[]> {
  const resolvedYears = resolveSeasonYears(season)

  const cacheKey = `rankings-data-${resolvedYears.join(',')}-${discipline ?? 'all'}-${gender ?? 'all'}`;
  const cached = cache.get<AthleteRanking[]>(cacheKey);

  if (cached) return cached;

  const { men, women } = await getRankingsForSeason(season, discipline);
  const rankings = 
    gender === 'MEN' ? men
    : gender === 'WOMEN' ? women
    : [...women, ...men];

  cache.set(cacheKey, rankings, 120000);
  return rankings;
}

/**
 * Get featured athletes (top athletes)
 */
export async function getFeaturedAthletes(options?: {
  discipline?: string;
  gender?: Gender;
  season?: string;
}): Promise<AthleteRanking[]> {
  const limit = 3;
  const { discipline, gender, season } = options ?? {};
  const rankings = await getRankingsData(season, discipline, gender);

  return rankings
    .filter((athlete) => {
      const isProfileComplete = athlete.name && athlete.surname && athlete.country && athlete.profileImage;
      return isProfileComplete;
    })
    .slice(0, limit);
}

// ===========================================
// CONTESTS AND EVENTS DATA SERVICES
// ===========================================

export const sortByDateRangeDesc = (a: ContestRecord | EventMetadataRecord, b: ContestRecord | EventMetadataRecord) => {
  return new Date(b.startDate).getTime() - new Date(a.startDate).getTime();
};

export async function getAllEventDataRaw(): Promise<EventRecord[]> {
  const cacheKey = 'events-data-all-items-raw';
  const cached = cache.get<EventRecord[]>(cacheKey);
  if (cached) return cached;

  try {
    const allItems = await scanAllEventItems();

    if (!allItems || allItems.length === 0) {
      return [];
    }

    // Cache the results (10 min TTL to reduce scan frequency)
    cache.set(cacheKey, allItems, 600000); // Cache for 10 minutes (was 3 min)
    return allItems;
  } catch (error) {
    console.error('Error fetching all event data:', error);
    return [];
  }
}

export async function getEventsData(): Promise<EventMetadataRecord[]> {
  const cacheKey = 'events-data';
  const cached = cache.get<EventMetadataRecord[]>(cacheKey);
  if (cached) return cached;

  try {
    // Scan with projection to reduce data transfer
    const allItems = await scanAllEventItems({
      projectionExpression: 'eventId, eventName, sortKey, country, city, profileUrl, thumbnailUrl, startDate, endDate'
    });

    if (!allItems || allItems.length === 0) {
      return [];
    }
    
    const eventRecords: EventMetadataRecord[] = allItems.filter(item => item.sortKey === 'Metadata') as unknown as EventMetadataRecord[];
    const sortedEvents = eventRecords.sort(sortByDateRangeDesc);

    // Cache the results (10 min TTL to reduce scan frequency)
    cache.set(cacheKey, sortedEvents, 600000); // Cache for 10 minutes (was 3 min)
    return sortedEvents;
  } catch (error) {
    console.error('Error fetching events data:', error);
    return [];
  }
}

/**
 * Get all contests from events table
 * OPTIMIZED: Scan with projection expression (reduces data transfer) + 10-min caching
 *
 * NOTE: Table scan is necessary here because we need ALL contests across ALL events.
 * The hierarchical schema (eventId partition key) means we can't query without knowing event IDs.
 * Future optimization: Add GSI on contestDate to query recent contests without full scan.
 *
 * Current optimizations:
 * - Projection expression: Only fetches needed fields (~70% data reduction)
 * - 10-minute cache: Reduces scan frequency (was 3 min)
 * - Embedded participants: No N+1 queries for athlete data
 */
export async function getContestsData(): Promise<ContestRecord[]> {
  const cacheKey = 'contests-data';
  const cached = cache.get<ContestRecord[]>(cacheKey);
  if (cached) return cached;

  try {
    // Scan with projection to reduce data transfer.
    // Covers both old-format Contest:* fields (contestName/athletes) and
    // new-format Contest:* fields (results/contestSize/totalPrizeValue) plus Metadata.
    const allItems = await scanAllEventItems({
      projectionExpression: 'eventId, sortKey, contestName, contestDate, country, city, discipline, prize, gender, ageCategory, category, profileUrl, thumbnailUrl, athletes, results, contestSize, totalPrizeValue, contestIndex, eventName, #eventName, startDate, endDate, #eventStatus, contests, judges',
      expressionAttributeNames: {
        '#eventName': 'name',     // reserved word
        '#eventStatus': 'status', // reserved word
      }
    });

    if (!allItems || allItems.length === 0) {
      return [];
    }

    // Separate metadata and contests using sortKey
    const eventRecords = new Map<string, EventMetadataRecord>();
    const contestRecords: ContestRecord[] = [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (allItems as any[]).forEach(item => {
      if (item.sortKey === 'Metadata') {
        eventRecords.set(item.eventId, item as EventMetadataRecord);
      } else if (item.sortKey?.startsWith('Contest:')) {
        contestRecords.push(item as ContestRecord);
      }
    });

    // Map all Contest:* records of published events — handles both old-format
    // (athletes) and new-format (results). Draft, pending or cancelled events stay hidden.
    const publishedContestRecords = contestRecords.filter(contest =>
      isPublishedEventStatus(eventRecords.get(contest.eventId)?.status)
    );
    const contests: ContestRecord[] = publishedContestRecords.map(contest => {
      const event = eventRecords.get(contest.eventId);
      const raw = contest as unknown as Record<string, unknown>;
      const meta = event as unknown as Record<string, unknown> | undefined;

      // contestId may not be stored explicitly on form-submitted contests (only in sortKey).
      // sortKey format: "Contest:{discipline}:{contestId}"
      const contestId = contest.contestId || contest.sortKey.replace(/^Contest:[^:]+:/, '');
      const eventName = String(meta?.eventName || meta?.name || raw.contestName || '');
      const country = String(meta?.country || 'N/A');
      const metaStart = meta?.startDate != null ? String(meta.startDate) : '';
      const metaEnd = meta?.endDate != null ? String(meta.endDate) : '';
      const startDate = metaStart || String(raw.startDate || raw.contestDate || '');
      const endDate = metaEnd || metaStart || String(raw.endDate || raw.contestDate || startDate);
      const contestDate = String(raw.contestDate || raw.startDate || startDate);
      const dateSortKey = String(contest.dateSortKey || `${contestDate}#${contest.eventId}`);

      // New-format: written by saveEventContestRecords / updateEventScores
      // Detected by absence of 'contestDate' — a field only legacy migrated
      // records carry (new-format records use startDate/endDate instead).
      // Can't key off 'results' presence: a future event with no results
      // yet is submitted with 'results' undefined (stripped before save),
      // which would otherwise misclassify it as old-format and lose its date.
      const hasResults = Array.isArray(raw.results) && raw.results.length > 0;
      if (!('contestDate' in raw) || hasResults) {
        const rawResults = (raw.results as Record<string, unknown>[] | undefined) ?? [];
        const results: ContestResult[] = rawResults
          .slice()
          .sort((a, b) => Number(a.rank ?? 999) - Number(b.rank ?? 999))
          .map(r => ({
            rank: Number(r.rank ?? 0),
            id: r.id != null ? String(r.id) : undefined,
            name: String(r.name ?? ''),
            country: r.country != null ? String(r.country) : undefined,
            isaPoints: Number(r.isaPoints ?? 0),
            isPending: Boolean(r.isPending),
            stats: r.stats != null ? String(r.stats) : undefined,
          }));

        return {
          eventId: contest.eventId,
          sortKey: contest.sortKey,
          contestId,
          discipline: String(raw.discipline ?? ''),
          startDate,
          endDate,
          contestDate,
          dateSortKey,
          country,
          eventName,
          city: String(raw.city || meta?.city || ''),
          prize: Number(raw.totalPrizeValue ?? raw.prize ?? 0),
          gender: parseContestGender(raw.gender),
          ageCategory: String(raw.ageCategory ?? ''),
          contestSize: parseContestSize(raw),
          profileUrl: (meta?.profileUrl as string | undefined) || (raw.profileUrl as string | undefined),
          thumbnailUrl: (meta?.thumbnailUrl as string | undefined) || (raw.thumbnailUrl as string | undefined),
          judges: raw.judges as ContestJudge[] | undefined,
          results,
        };
      }

      // Old-format: written by seed/migration (contestName, contestDate, athletes)
      const legacyAthletes = (raw.athletes as ContestParticipant[] | undefined) ?? [];
      const results: ContestResult[] = legacyAthletes
        .map((p: ContestParticipant) => {
          const points = parseFloat(p.points || '0');
          const rank = parseInt(p.place || '0', 10);
          const displayName = [p.name, p.surname].filter(Boolean).join(' ');
          return {
            rank: Number.isNaN(rank) ? 0 : rank,
            id: p.userId || undefined,
            name: displayName,
            isaPoints: Number.isNaN(points) ? 0 : points,
            isPending: false,
          };
        })
        .sort((a, b) => a.rank - b.rank);

      return {
        eventId: contest.eventId,
        sortKey: contest.sortKey,
        contestId,
        discipline: contest.discipline || '',
        startDate,
        endDate,
        contestDate,
        dateSortKey,
        country,
        eventName,
        city: contest.city || event?.city || '',
        prize: contest.prize || 0,
        gender: parseContestGender(contest.gender),
        ageCategory: String(raw.ageCategory ?? ''),
        contestSize: parseContestSize(raw),
        profileUrl: contest.profileUrl,
        thumbnailUrl: contest.thumbnailUrl,
        judges: raw.judges as ContestJudge[] | undefined,
        results,
      };
    });

    const sortedContests = [...contests].sort(sortByDateRangeDesc);

    // Cache the results (10 min TTL to reduce scan frequency)
    cache.set(cacheKey, sortedContests, 600000); // Cache for 10 minutes (was 3 min)
    return sortedContests;
  } catch (error) {
    console.error('Error fetching contests data:', error);
    return [];
  }
}

// ===========================================
// ATHLETE PROFILE DATA SERVICES
// ===========================================

/**
 * One athlete results row for the profile Contests tab.
 * Assembled from Participation + Contest + Event Metadata (not its own sort key).
 */
export interface AthleteContest {
  rank: number;
  eventId: string;
  contestId: string;
  eventName: string;
  contest: string;
  discipline: string;
  gender?: ContestGender;
  ageCategory?: string;
  points: number;
  contestSize: string;
  dates: string;
}

export type { DisplayAthlete, WorldRecord, WorldFirst } from './records-service';

/**
 * Get athlete contests/results by athlete ID
 * OPTIMIZED: Uses getAthleteParticipations - eliminates N+1 pattern (20x faster)
 * Single query returns all participation records with begins_with(sortKey, "Participation:")
 */
export async function getAthleteContests(athleteId: string): Promise<AthleteContest[]> {
  try {
    const { participations } = await getAthleteParticipationsOptimized(athleteId, 100);

    if (!participations || participations.length === 0) {
      return [];
    }

    const uniqueEventIds = [...new Set(participations.map(p => p.eventId))];
    const eventMetadataResults = await Promise.all(uniqueEventIds.map(id => getEvent(id)));
    const eventMetadataMap = new Map<string, EventMetadataRecord>();
    eventMetadataResults.forEach(metadata => {
      if (metadata) {
        eventMetadataMap.set(metadata.eventId, metadata);
      }
    });

    const contestResults = await Promise.all(
      participations.map(p => getContest(p.eventId, `Contest:${p.discipline}:${p.contestId}`))
    );
    const contestMap = new Map<string, ContestRecord>();
    contestResults.forEach(contest => {
      if (contest) {
        contestMap.set(`${contest.eventId}:${contest.contestId}`, contest);
      }
    });

    const contests: AthleteContest[] = participations.map(participation => {
      const eventMetadata = eventMetadataMap.get(participation.eventId);
      const contest = contestMap.get(`${participation.eventId}:${participation.contestId}`);

      return {
        rank: participation.place,
        eventId: participation.eventId,
        contestId: participation.contestId,
        eventName: eventMetadata?.eventName || 'Unknown Event',
        contest: participation.contestName,
        discipline: participation.discipline,
        gender: contest?.gender,
        ageCategory: contest?.ageCategory,
        points: parseFloat(participation.points || '0'),
        contestSize: contest?.contestSize || '',
        dates: participation.contestDate,
      };
    });

    return contests.sort((a, b) => b.points - a.points);
  } catch (error) {
    console.error('Error fetching athlete contests:', error);
    return [];
  }
}

function isJudgeOnContest(judges: ContestJudge[] | undefined, userId: string): ContestJudge | undefined {
  return judges?.find(j => j.userId === userId);
}

/**
 * Published contests this user has judged (from judges[] on Contest records).
 */
export async function getAthleteJudgedContests(userId: string): Promise<ContestRecord[]> {
  try {
    const contests = await getContestsData();
    return contests
      .filter(contest => isJudgeOnContest(contest.judges, userId))
      .sort(
        (a, b) =>
          new Date(b.endDate || b.startDate).getTime() -
          new Date(a.endDate || a.startDate).getTime(),
      );
  } catch (error) {
    console.error('Error fetching judged contests:', error);
    return [];
  }
}

/**
 * Published events this user created or is listed on as an organizer.
 */
export async function getAthleteOrganizedEvents(userId: string): Promise<EventMetadataRecord[]> {
  try {
    const allItems = await getAllEventDataRaw();

    const organized = allItems.filter((item): item is EventMetadataRecord => {
      if (item.sortKey !== 'Metadata') return false;
      const event = item as EventMetadataRecord;
      if (!isPublishedEventStatus(event.status)) return false;
      const isCreator = event.createdBy === userId;
      const listedOrganizer = event.organizers?.some(o => o.userId === userId);
      return isCreator || Boolean(listedOrganizer);
    }) as EventMetadataRecord[];

    return organized.sort(
      (a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
    );
  } catch (error) {
    console.error('Error fetching organized events:', error);
    return [];
  }
}

/** Build a lowercase-email → userId map from all user profiles (used for sheet joins). */
const buildEmailToUserIdMap = async () =>
  (await getAllUserProfiles()).reduce((map, { email, userId }) => {
    if (email && userId) {
      map.set(email.toLocaleLowerCase().trim(), userId);
    }
    return map;
  }, new Map<string, string>());

const sheetGender = (gender: Gender): 'MEN' | 'WOMEN' => (gender === 'WOMEN' ? 'WOMEN' : 'MEN');
const sheetEntryGender = (gender: Gender): ContestGender => (gender === 'WOMEN' ? 'WOMEN_ONLY' : 'MEN_ONLY');

/**
 * Fallback while the records table has not been imported in an environment:
 * maps the certificates sheet rows to the same display shape.
 * TODO: remove with the Google Sheets read path once the import is verified (FR-35).
 */
async function getWorldRecordsFromSheet(): Promise<WorldRecord[]> {
  const [rows, emailToUserId] = await Promise.all([getWorldRecordsSheet(), buildEmailToUserIdMap()]);
  return rows.map((row, idx) => ({
    entryId: `sheet-${idx}`,
    title: recordTitle(sheetEntryGender(row.gender)),
    standing: 'world_record' as const,
    isCurrent: true,
    categoryId: row.recordType,
    categoryName: row.recordType,
    categoryGroup: row.lineType,
    categoryStatus: 'active',
    value: row.specs,
    specs: '',
    gender: sheetEntryGender(row.gender),
    athletes: [{ userId: emailToUserId.get(row.athleteEmail), name: row.name, country: row.country, gender: sheetGender(row.gender) }],
    date: row.date,
    location: row.eventName,
    links: (row.links ?? []).filter(Boolean) as string[],
  }));
}

async function getWorldFirstsFromSheet(): Promise<WorldFirst[]> {
  const [rows, emailToUserId] = await Promise.all([getWorldFirstsSheet(), buildEmailToUserIdMap()]);
  return rows.map((row, idx) => ({
    entryId: `sheet-${idx}`,
    title: firstTitle(sheetEntryGender(row.gender)),
    categoryId: row.lineType,
    categoryName: row.lineType,
    trickName: row.description,
    description: '',
    lineDetails: row.specs,
    gender: sheetEntryGender(row.gender),
    athletes: [{ userId: emailToUserId.get(row.athleteEmail), name: row.name, country: row.country, gender: sheetGender(row.gender) }],
    date: row.date,
    links: (row.links ?? []).filter(Boolean) as string[],
  }));
}

/**
 * The public lists live in the Next.js data cache under this tag for a day. It is
 * shared by server actions, pages and all server instances, so revalidating the tag
 * after an admin change shows the change everywhere (an in-memory cache would only
 * be cleared in the instance that ran the action).
 */
export const WORLD_RECORDS_CACHE_TAG = 'world-records';

/** Drops the cached lists so an admin change shows up right away (FR-25). Server actions only. */
export function invalidateWorldRecordsCache(): void {
  revalidateTag(WORLD_RECORDS_CACHE_TAG);
}

const loadWorldRecords = unstable_cache(
  async (): Promise<WorldRecord[]> =>
    (await hasRecordsData()) ? getPublicWorldRecords() : getWorldRecordsFromSheet(),
  ['world-records'],
  { tags: [WORLD_RECORDS_CACHE_TAG], revalidate: 86400 },
);

const loadWorldFirsts = unstable_cache(
  async (): Promise<WorldFirst[]> =>
    (await hasRecordsData()) ? getPublicWorldFirsts() : getWorldFirstsFromSheet(),
  ['world-firsts'],
  { tags: [WORLD_RECORDS_CACHE_TAG], revalidate: 86400 },
);

export async function getWorldRecords(): Promise<WorldRecord[]> {
  try {
    return await loadWorldRecords();
  } catch (error) {
    console.error('Error fetching world records:', error);
    return [];
  }
}

export async function getWorldFirsts(): Promise<WorldFirst[]> {
  try {
    return await loadWorldFirsts();
  } catch (error) {
    console.error('Error fetching world firsts:', error);
    return [];
  }
}

/**
 * World records of one athlete (by userId). Filters the cached public list, so
 * profiles cost no extra queries and show the same titles as /world_records.
 */
export async function getAthleteWorldRecords(athleteId: string): Promise<WorldRecord[]> {
  return (await getWorldRecords()).filter(r => r.athletes.some(a => a.userId === athleteId));
}

/** World firsts of one athlete (by userId), from the cached public list. */
export async function getAthleteWorldFirsts(athleteId: string): Promise<WorldFirst[]> {
  return (await getWorldFirsts()).filter(f => f.athletes.some(a => a.userId === athleteId));
}

// ===========================================
// SEARCH AND FILTER FUNCTIONS
// ===========================================

export async function searchAthletes(query: string): Promise<AthleteRanking[]> {
  const rankings = await getRankingsData();

  return rankings.filter(athlete =>
    searchIncludes(athlete.fullName || `${athlete.name} ${athlete.surname ?? ''}`, query) ||
    searchIncludes(athlete.country, query)
  );
}

export async function searchContests(query: string): Promise<ContestRecord[]> {
  const contests = await getContestsData();
  const searchTerm = query.toLowerCase();

  return contests.filter(contest =>
    (contest.eventName ?? '').toLowerCase().includes(searchTerm) ||
    (contest.country ?? '').toLowerCase().includes(searchTerm) ||
    contest.city?.toLowerCase().includes(searchTerm)
  );
}
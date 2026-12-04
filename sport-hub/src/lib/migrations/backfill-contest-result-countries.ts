#!/usr/bin/env node
/**
 * Migration: backfill `country` on embedded contest results
 *
 * Contest:* records store results[] on the events table. This script adds
 * `country` to each result that is missing it, using (in order):
 *   1. pendingUser.country on the result (unregistered athletes)
 *   2. SportHub Profile.country for result.id
 *   3. isa-users reference DB country via profile.isaUsersId
 *
 * Values are stored as IOC codes (run migrate:countries-ioc first when upgrading
 * legacy ISO-2 / country names on profiles and events).
 *
 * Also updates proposedResults / previousResults on PendingScoreEdit:* records
 * when present.
 *
 * Idempotent — safe to re-run; skips results that already have IOC country.
 *
 * Usage:
 *   pnpm migrate:result-countries:dry-run
 *   pnpm migrate:result-countries:execute
 *   pnpm migrate:result-countries:aws:dry-run
 *   pnpm migrate:result-countries:aws:execute
 */

import { dynamodb, USERS_TABLE } from '../dynamodb';
import { putEventItem, scanAllEventItems } from '../event-contest-service';
import { getReferenceUserById } from '../reference-db-service';
import { isIocCountry, normalizeCountryToIoc } from '@utils/countries';
import type { ContestRecord, ContestResult, PendingScoreEditRecord, UserProfileRecord } from '../relational-types';

const DRY_RUN = process.argv.includes('--dry-run');
const EXECUTE = process.argv.includes('--execute');
const VERBOSE = process.argv.includes('--verbose');

if (process.argv[1]?.includes('backfill-contest-result-countries') && !DRY_RUN && !EXECUTE) {
  console.error('❌ Error: Must specify either --dry-run or --execute');
  process.exit(1);
}

function storedCountry(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function toStoredIoc(value: unknown): string | undefined {
  const raw = storedCountry(value);
  if (!raw) return undefined;
  return normalizeCountryToIoc(raw) ?? (isIocCountry(raw) ? raw.toUpperCase() : undefined);
}

async function loadProfiles(userIds: string[]): Promise<Map<string, UserProfileRecord>> {
  const unique = [...new Set(userIds.filter(Boolean))];
  const map = new Map<string, UserProfileRecord>();
  for (let i = 0; i < unique.length; i += 100) {
    const chunk = unique.slice(i, i + 100);
    const keys = chunk.map((userId) => ({ userId, sortKey: 'Profile' }));
    const items = (await dynamodb.batchGetItems(USERS_TABLE, keys)) as UserProfileRecord[];
    for (const item of items) map.set(item.userId, item);
  }
  return map;
}

async function resolveCountry(
  result: ContestResult,
  profiles: Map<string, UserProfileRecord>,
  refCache: Map<string, string | undefined>,
): Promise<string | undefined> {
  const fromPending = toStoredIoc(result.pendingUser?.country);
  if (fromPending) return fromPending;

  const userId = result.id?.trim();
  if (!userId) return undefined;

  const profile = profiles.get(userId);
  const fromProfile = toStoredIoc(profile?.country);
  if (fromProfile) return fromProfile;

  const isaUsersId = profile?.isaUsersId?.trim();
  if (!isaUsersId) return undefined;

  if (refCache.has(isaUsersId)) {
    return refCache.get(isaUsersId);
  }

  const refUser = await getReferenceUserById(isaUsersId);
  const fromRef = toStoredIoc(refUser?.country);
  refCache.set(isaUsersId, fromRef);
  return fromRef;
}

async function enrichResults(
  results: ContestResult[] | undefined,
  profiles: Map<string, UserProfileRecord>,
  refCache: Map<string, string | undefined>,
): Promise<{ next: ContestResult[]; changed: number; unresolved: number }> {
  if (!results?.length) return { next: results ?? [], changed: 0, unresolved: 0 };

  let changed = 0;
  let unresolved = 0;
  const next: ContestResult[] = [];

  for (const result of results) {
    const raw = storedCountry(result.country);
    if (raw && isIocCountry(raw) && raw === raw.toUpperCase()) {
      next.push(result);
      continue;
    }

    const country = toStoredIoc(result.country) ?? await resolveCountry(result, profiles, refCache);
    if (country) {
      changed += 1;
      next.push({ ...result, country });
    } else {
      unresolved += 1;
      next.push(result);
    }
  }

  return { next, changed, unresolved };
}

function collectUserIds(results: ContestResult[] | undefined): string[] {
  return (results ?? []).map((r) => r.id).filter((id): id is string => Boolean(id?.trim()));
}

async function main(): Promise<void> {
  console.log(`\n=== Backfill contest result countries (${DRY_RUN ? 'DRY RUN' : 'EXECUTE'}) ===\n`);

  const contestItems = (await scanAllEventItems({
    filterExpression: 'begins_with(sortKey, :contest)',
    expressionAttributeValues: { ':contest': 'Contest:' },
  })) as unknown as ContestRecord[];

  const pendingItems = (await scanAllEventItems({
    filterExpression: 'begins_with(sortKey, :pending)',
    expressionAttributeValues: { ':pending': 'PendingScoreEdit:' },
  })) as unknown as PendingScoreEditRecord[];

  const userIds = [
    ...contestItems.flatMap((c) => collectUserIds(c.results)),
    ...pendingItems.flatMap((p) => [...collectUserIds(p.proposedResults), ...collectUserIds(p.previousResults)]),
  ];

  console.log(`Found ${contestItems.length} Contest record(s), ${pendingItems.length} PendingScoreEdit record(s)`);
  console.log(`Loading ${new Set(userIds).size} athlete profile(s)...`);
  const profiles = await loadProfiles(userIds);
  const refCache = new Map<string, string | undefined>();

  let recordsWritten = 0;
  let resultsUpdated = 0;
  let resultsUnresolved = 0;

  for (const contest of contestItems) {
    if (!contest.results?.length) continue;

    const { next, changed, unresolved } = await enrichResults(contest.results, profiles, refCache);
    if (changed === 0) continue;

    resultsUpdated += changed;
    resultsUnresolved += unresolved;
    contest.results = next;

    const label = `${contest.eventId} ${contest.sortKey}`;
    console.log(
      `${DRY_RUN ? '[dry-run] would update' : 'Updating'} ${label}: ` +
      `${changed} result(s) with country, ${unresolved} still without country`,
    );

    if (EXECUTE) {
      await putEventItem(contest as unknown as Record<string, unknown>);
    }
    recordsWritten += 1;
  }

  for (const pending of pendingItems) {
    const proposed = await enrichResults(pending.proposedResults, profiles, refCache);
    const previous = await enrichResults(pending.previousResults, profiles, refCache);
    const changed = proposed.changed + previous.changed;
    if (changed === 0) continue;

    resultsUpdated += changed;
    resultsUnresolved += proposed.unresolved + previous.unresolved;
    pending.proposedResults = proposed.next;
    pending.previousResults = previous.next;

    const label = `${pending.eventId} ${pending.sortKey}`;
    console.log(
      `${DRY_RUN ? '[dry-run] would update' : 'Updating'} ${label}: ` +
      `${changed} staged result(s) with country`,
    );

    if (EXECUTE) {
      await putEventItem(pending as unknown as Record<string, unknown>);
    }
    recordsWritten += 1;
  }

  console.log(
    `\n${DRY_RUN ? 'Would update' : 'Updated'} ${recordsWritten} event-table record(s); ` +
    `${resultsUpdated} result(s) gained country; ${resultsUnresolved} result(s) still missing country.`,
  );

  if (VERBOSE && resultsUnresolved > 0) {
    console.log('Unresolved results have no pendingUser.country and no linked profile / reference country.');
  }

  if (EXECUTE && recordsWritten > 0) {
    console.log('Run `pnpm revalidate:all` after changing production data.');
  }
}

main().catch((error) => {
  console.error('❌ Migration failed:', error);
  process.exit(1);
});
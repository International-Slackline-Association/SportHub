#!/usr/bin/env node
/**
 * Migration: store country fields as IOC codes (e.g. FRA, USA)
 *
 * Converts legacy ISO-2, country names, and mixed casing to IOC on:
 *   - User Profile.country
 *   - Event Metadata.country
 *   - Contest result.country and pendingUser.country (in-place on result objects)
 *
 * Idempotent — skips values that are already uppercase IOC in the catalog.
 *
 * Usage:
 *   pnpm migrate:countries-ioc:dry-run
 *   pnpm migrate:countries-ioc:execute
 *   pnpm migrate:countries-ioc:aws:dry-run
 *   pnpm migrate:countries-ioc:aws:execute
 */

import { isIocCountry, normalizeCountryToIoc } from '@utils/countries';
import { dynamodb, USERS_TABLE } from '../dynamodb';
import { putEventItem, scanAllEventItems } from '../event-contest-service';
import type {
  ContestRecord,
  ContestResult,
  EventMetadataRecord,
  PendingScoreEditRecord,
  UserProfileRecord,
} from '../relational-types';

const DRY_RUN = process.argv.includes('--dry-run');
const EXECUTE = process.argv.includes('--execute');

if (process.argv[1]?.includes('migrate-countries-to-ioc') && !DRY_RUN && !EXECUTE) {
  console.error('❌ Error: Must specify either --dry-run or --execute');
  process.exit(1);
}

function toIoc(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (isIocCountry(trimmed) && trimmed === trimmed.toUpperCase()) return undefined;
  return normalizeCountryToIoc(trimmed);
}

function migrateResults(results: ContestResult[] | undefined): { next: ContestResult[]; changed: number } {
  if (!results?.length) return { next: results ?? [], changed: 0 };
  let changed = 0;
  const next = results.map((result) => {
    const resultIoc = toIoc(result.country);
    const pendingIoc = toIoc(result.pendingUser?.country);
    if (!resultIoc && !pendingIoc) return result;
    changed += (resultIoc ? 1 : 0) + (pendingIoc ? 1 : 0);
    return {
      ...result,
      ...(resultIoc ? { country: resultIoc } : {}),
      ...(pendingIoc && result.pendingUser
        ? { pendingUser: { ...result.pendingUser, country: pendingIoc } }
        : {}),
    };
  });
  return { next, changed };
}

async function main(): Promise<void> {
  console.log(`\n=== Migrate countries to IOC (${DRY_RUN ? 'DRY RUN' : 'EXECUTE'}) ===\n`);

  let profileUpdates = 0;
  const profiles = (await dynamodb.scanItems(USERS_TABLE, {
    filterExpression: 'sortKey = :profile AND attribute_exists(country)',
    expressionAttributeValues: { ':profile': 'Profile' },
  })) as UserProfileRecord[];

  for (const profile of profiles) {
    const ioc = toIoc(profile.country);
    if (!ioc) continue;
    profileUpdates += 1;
    console.log(`${DRY_RUN ? '[dry-run] would set' : 'Set'} Profile ${profile.userId}: ${profile.country} → ${ioc}`);
    if (EXECUTE) {
      await dynamodb.updateItem(USERS_TABLE, { userId: profile.userId, sortKey: 'Profile' }, {
        updateExpression: 'SET country = :country',
        expressionAttributeValues: { ':country': ioc },
      });
    }
  }

  let eventRecordsWritten = 0;
  const metadataItems = (await scanAllEventItems({
    filterExpression: 'sortKey = :metadata',
    expressionAttributeValues: { ':metadata': 'Metadata' },
  })) as EventMetadataRecord[];

  for (const meta of metadataItems) {
    const ioc = toIoc(meta.country);
    if (!ioc) continue;
    console.log(`${DRY_RUN ? '[dry-run] would set' : 'Set'} ${meta.eventId} Metadata: ${meta.country} → ${ioc}`);
    if (EXECUTE) {
      await putEventItem({ ...meta, country: ioc });
    }
    eventRecordsWritten += 1;
  }

  const contestItems = (await scanAllEventItems({
    filterExpression: 'begins_with(sortKey, :contest)',
    expressionAttributeValues: { ':contest': 'Contest:' },
  })) as unknown as ContestRecord[];

  for (const contest of contestItems) {
    const { next, changed } = migrateResults(contest.results);
    if (changed === 0) continue;
    contest.results = next;
    console.log(
      `${DRY_RUN ? '[dry-run] would update' : 'Update'} ${contest.eventId} ${contest.sortKey}: ` +
      `${changed} result country field(s)`,
    );
    if (EXECUTE) {
      await putEventItem(contest as unknown as Record<string, unknown>);
    }
    eventRecordsWritten += 1;
  }

  const pendingItems = (await scanAllEventItems({
    filterExpression: 'begins_with(sortKey, :pending)',
    expressionAttributeValues: { ':pending': 'PendingScoreEdit:' },
  })) as unknown as PendingScoreEditRecord[];

  for (const pending of pendingItems) {
    const proposed = migrateResults(pending.proposedResults);
    const previous = migrateResults(pending.previousResults);
    const changed = proposed.changed + previous.changed;
    if (changed === 0) continue;
    pending.proposedResults = proposed.next;
    pending.previousResults = previous.next;
    console.log(
      `${DRY_RUN ? '[dry-run] would update' : 'Update'} ${pending.eventId} ${pending.sortKey}: ` +
      `${changed} staged result country field(s)`,
    );
    if (EXECUTE) {
      await putEventItem(pending as unknown as Record<string, unknown>);
    }
    eventRecordsWritten += 1;
  }

  console.log(
    `\n${DRY_RUN ? 'Would update' : 'Updated'} ${profileUpdates} profile(s) and ${eventRecordsWritten} event record(s).`,
  );

  if (EXECUTE && (profileUpdates > 0 || eventRecordsWritten > 0)) {
    console.log('Run `pnpm migrate:result-countries:dry-run` if contest results still need country backfill.');
    console.log('Run `pnpm revalidate:all` after changing production data.');
  }
}

main().catch((error) => {
  console.error('❌ Migration failed:', error);
  process.exit(1);
});
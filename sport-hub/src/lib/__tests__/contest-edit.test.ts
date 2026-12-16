/**
 * Editing an event must not lose stored contest data.
 * Run with: pnpm test
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ContestRecord } from '../relational-types';
import { transformContestFormToRecord } from '../event-contest-service';
import { carriedContest, contestPrize, contestRecordToFormValues, followEventCity, storedContestId } from '../../utils/contests';
import { isContestDateInSeason, resolveSeasonYears } from '../../utils/season';

// A contest as saved before #181: the prize is `totalPrizeValue`, and it has
// fields the edit form does not show.
const stored = {
  eventId: 'event-1',
  sortKey: 'Contest:TRICKLINE:c1',
  contestId: 'c1',
  contestIndex: 0,
  discipline: 'TRICKLINE',
  startDate: '2026-05-01',
  endDate: '2026-05-02',
  contestDate: '2026-05-02',
  dateSortKey: '2026-05-02#event-1',
  gender: 'MIXED',
  ageCategory: 'ALL',
  contestSize: 'OPEN',
  judgingSystem: 'OTHER',
  totalPrizeValue: 500,
  infoUrl: 'https://example.org/info',
  thumbnailUrl: 'https://example.org/thumb.jpg',
  profileUrl: 'https://example.org/profile.jpg',
  city: 'Laax',
  createdAt: 123,
  judges: [{ userId: 'j1', name: 'Judge' }],
  results: [{ id: 'a1', name: 'Athlete', rank: 1, isaPoints: 100, isPending: false }],
} as unknown as ContestRecord;

const resave = (form = contestRecordToFormValues(stored, {})) =>
  transformContestFormToRecord(form, 'event-1', 0, stored) as ContestRecord & { totalPrizeValue?: number };

test('saving an unchanged contest keeps its prize and the fields outside the form', () => {
  const saved = resave();
  assert.equal(saved.prize, 500);
  assert.equal(saved.totalPrizeValue, undefined);
  assert.equal(saved.infoUrl, 'https://example.org/info');
  assert.equal(saved.thumbnailUrl, 'https://example.org/thumb.jpg');
  assert.equal(saved.profileUrl, 'https://example.org/profile.jpg');
  assert.equal(saved.city, 'Laax');
  assert.equal(saved.createdAt, 123);
  assert.deepEqual(saved.judges, stored.judges);
  assert.deepEqual(saved.results, stored.results);
});

test('a prize cleared or set to 0 in the form is not brought back', () => {
  const form = contestRecordToFormValues(stored, {});
  assert.equal(resave({ ...form, totalPrizeValue: undefined }).prize, undefined);
  assert.equal(resave({ ...form, totalPrizeValue: undefined }).totalPrizeValue, undefined);
  assert.equal(resave({ ...form, totalPrizeValue: 0 }).prize, 0);
});

test('contestPrize reads both field names', () => {
  assert.equal(contestPrize({ prize: 0, totalPrizeValue: 500 }), 0);
  assert.equal(contestPrize({ totalPrizeValue: 500 }), 500);
  assert.equal(contestPrize({}), undefined);
});

test('"Last 3 Years" follows the date it is asked on', () => {
  assert.deepEqual(resolveSeasonYears('LAST_3_YEARS', new Date('2027-01-02T12:00:00Z')), ['2027', '2026', '2025']);
  assert.equal(isContestDateInSeason('2024-06-01', 'LAST_3_YEARS', new Date('2026-12-16T12:00:00Z')), true);
  assert.equal(isContestDateInSeason('2024-06-01', 'LAST_3_YEARS', new Date('2027-01-02T12:00:00Z')), false);
});

test('a contest without a contestId attribute is matched by its sort key', () => {
  const unnamed = { ...stored, contestId: undefined, sortKey: 'Contest:2:c9' } as unknown as ContestRecord;
  assert.equal(storedContestId(unnamed), 'c9');
  assert.equal(contestRecordToFormValues(unnamed, {}).contestId, 'c9');
});

test('a contest follows the event to a new city, unless it had its own', () => {
  assert.equal(followEventCity(stored, 'laax', 'Zurich').city, 'Zurich');
  assert.equal(followEventCity(stored, 'Flims', 'Zurich').city, 'Laax');
  assert.equal(followEventCity({ ...stored, city: undefined }, 'Laax', 'Zurich').city, undefined);
});

test('every contest saved to a legacy event gets its city, new ones included', () => {
  assert.equal(carriedContest('Event:2026-05-01', undefined, 'Laax', 'Laax')?.city, 'Laax');
  assert.equal(carriedContest('Event:2026-05-01', { ...stored, city: undefined }, undefined, 'Laax')?.city, 'Laax');
  assert.equal(carriedContest('event-1', undefined, 'Laax', 'Laax'), undefined);
});

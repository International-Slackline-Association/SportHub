/** Contest gender/size enum maps (no UI deps — safe for Node unit tests). */

import type { ContestRecord } from "../lib/relational-types";
import type { ContestFormValues } from "../app/events/submit/types";

export const MAP_CONTEST_TYPE_ENUM_TO_NAME: Record<number, ContestType> = {
  0: 'WORLD_CHAMPIONSHIP',
  1: 'WORLD_CUP',
  2: 'MASTERS',
  3: 'GRAND_SLAM',
  4: 'OPEN',
  5: 'CHALLENGE',
};

export const MAP_CONTEST_GENDER_ENUM_TO_NAME: Record<number, ContestGender> = {
  0: 'MIXED',
  1: 'MEN_ONLY',
  2: 'WOMEN_ONLY',
};

const contestSizeOrder = Object.values(MAP_CONTEST_TYPE_ENUM_TO_NAME);
const getContestSizeIndex = ({ contestSize }: ContestRecord) => contestSizeOrder.indexOf(contestSize as ContestType);
const genderOrder = Object.values(MAP_CONTEST_GENDER_ENUM_TO_NAME).reverse();
const getGenderIndex = ({ gender }: ContestRecord) => genderOrder.indexOf(gender as ContestGender);

/** Map TJS competition rule metadata to SportHub `judgingSystem`. */
export function judgingSystemFromTjsRule(
  ruleId: number | undefined,
  ruleName: string | undefined,
): JudgingSystem {
  if (ruleId === 4 || ruleName === 'TJS v4.0') return 'TJS_V4';
  if (ruleName) return ruleName as JudgingSystem;
  return 'OTHER';
}

export const sortContests = (a: ContestRecord, b: ContestRecord) => {
  const contestSizeDiff = getContestSizeIndex(a) - getContestSizeIndex(b);
  if (contestSizeDiff !== 0) {
    return contestSizeDiff;
  }

  return getGenderIndex(a) - getGenderIndex(b);
};

/** Contests saved before December 2026 store the prize as `totalPrizeValue`, newer ones as `prize`. */
export const contestPrize = (contest: object): number | undefined => {
  const { prize, totalPrizeValue } = contest as { prize?: number; totalPrizeValue?: number };
  return prize ?? totalPrizeValue;
};

/** Some migrated contests have no `contestId` attribute, only the one in the sort key. */
export const storedContestId = (c: { contestId?: string; sortKey?: string }): string =>
  c.contestId || c.sortKey?.replace(/^Contest:[^:]+:/, '') || '';

/**
 * A contest that stored the event's city follows the event when the city changes.
 * Legacy events find their contests by city, and listings prefer the contest's own.
 */
export const followEventCity = (contest: ContestRecord, oldCity?: string, newCity?: string): ContestRecord =>
  contest.city && contest.city.toLowerCase() === oldCity?.toLowerCase()
    ? { ...contest, city: newCity }
    : contest;

/**
 * What to carry into a recreated contest. Legacy events (`Event:...` ids) only
 * show contests that store the event's city, so every saved contest gets it.
 */
export const carriedContest = (
  eventId: string,
  previous: ContestRecord | undefined,
  oldCity?: string,
  newCity?: string,
): ContestRecord | undefined => {
  if (eventId.startsWith('Event:')) return { ...previous, city: newCity } as ContestRecord;
  return previous && followEventCity(previous, oldCity, newCity);
};

/** A stored contest as the values of the edit event form. */
export const contestRecordToFormValues = (
  c: ContestRecord,
  event: { startDate?: string; endDate?: string },
): ContestFormValues => ({
  contestId: storedContestId(c),
  startDate: c.startDate || event.startDate || "",
  endDate: c.endDate || event.endDate || "",
  discipline: c.discipline,
  gender: c.gender as ContestFormValues['gender'],
  ageCategory: (c.ageCategory ?? '') as ContestFormValues['ageCategory'],
  judgingSystem: (c.judgingSystem ?? '') as ContestFormValues['judgingSystem'],
  contestSize: (c.contestSize ?? '') as ContestFormValues['contestSize'],
  totalPrizeValue: contestPrize(c),
  judges: c.judges,
  results: c.results,
});

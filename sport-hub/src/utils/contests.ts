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

/** A stored contest as the values of the edit event form. */
export const contestRecordToFormValues = (
  c: ContestRecord,
  event: { startDate?: string; endDate?: string },
): ContestFormValues => ({
  contestId: c.contestId,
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

/** Contest gender/size enum maps (no UI deps — safe for Node unit tests). */

import { ContestRecord } from "@lib/relational-types";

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

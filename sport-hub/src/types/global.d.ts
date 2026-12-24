
interface Athlete {
  athleteId: string;
  name: string;
  place: string;
  points: number;
};

interface Contest {
  athletes: Athlete[];
  category: number;
  city: string;
  contestId: string;
  country: string;
  createdAt: string;
  date: string;
  discipline: string;
  gender: number;
  name: string;
  normalizedName: string;
  prize: number;
  verified: boolean;
};

interface Ranking {
  athleteId: string;
  ageCategory: string;
  country: string;
  disciplines: string[];
  fullName?: string;
  gender: string;
  name: string;
  points: number;
  surname: string;
}

interface User {
  userId?: string;
  id: string;
  name: string;
  email: string;
  createdAt: string;
  athleteId?: string;
  country?: string;
  updatedAt?: string;
  totalPoints?: number;
  contestsParticipated?: number;
}


interface Option<T = string> {
  value: T;
  label: string;
}

type Discipline = "OVERALL" | "TRICKLINE" | "TRICKLINE_AERIAL" | "TRICKLINE_JIB_AND_STATIC" | "TRICKLINE_TRANSFER" | "FREESTYLE_HIGHLINE" | "SPEED" | "SPEED_SHORT" | "SPEED_HIGHLINE" | "ENDURANCE" | "BLIND" | "RIGGING" | "FREESTYLE" | "WALKING";

type Role = "ATHLETE" | "JUDGE" | "ISA_VERIFIED" | "ORGANIZER";

type Gender = "ALL" | "MEN" | "WOMEN" | "OTHER";

type AgeCategory = "ALL" | "YOUTH" | "SENIOR";

type RankingType = "TOP_SCORE" | "POINT_SCORE";

type ContestType = "WORLD_CHAMPIONSHIP" | "WORLD_CUP" | "MASTERS" | "GRAND_SLAM" | "OPEN" | "CHALLENGE";

/** Contests, and world records / firsts (MIXED only for joint performances of men and women). */
type ContestGender = "MIXED" | "MEN_ONLY" | "WOMEN_ONLY";

type JudgingSystem =
  | "ISA_FREESTYLE"
  | "ISA_SPEED"
  | "OTHER"
  | "BCS_SPEEDLINE_SYSTEM"
  | "LAAX_SYSTEM"
  | "TRANSALP_SPEEDLINE_SYSTEM"
  | "RIGGING_MASTERS"
  | "TJS_V4";

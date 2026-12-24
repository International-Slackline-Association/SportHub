const MINOR_AGE_THRESHOLD = 16;

/** Whole years between birthdate and reference date (defaults to today). */
export function calculateAgeFromBirthdate(
  birthdate: string | Date,
  referenceDate: Date = new Date(),
): number {
  const birth = birthdate instanceof Date ? birthdate : new Date(birthdate);
  let age = referenceDate.getFullYear() - birth.getFullYear();
  const monthDiff = referenceDate.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

export function isAthleteUnder16(age: number | undefined): boolean {
  return age !== undefined && age < MINOR_AGE_THRESHOLD;
}

/** Profiles and rankings show "U16" instead of a numeric age for athletes under 16. */
export function formatAthleteAgeDisplay(age: number | undefined): string | undefined {
  if (age === undefined) return undefined;
  if (age < MINOR_AGE_THRESHOLD) return 'U16';
  return String(age);
}
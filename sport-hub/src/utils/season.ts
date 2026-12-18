/** Read on every call, so a long-running server moves on at New Year. */
export function currentYear(now: Date = new Date()): number {
  return now.getFullYear();
}

export function resolveSeasonYears(season: string, now?: Date): string[] {
  if (season === 'LAST_3_YEARS') {
    const year = currentYear(now);
    return [String(year), String(year - 1), String(year - 2)];
  }
  return [season];
}

export function isContestDateInSeason(dateStr: string | undefined, season: string, now?: Date): boolean {
  if (!dateStr) return false;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return false;
  const contestYear = String(parsed.getFullYear());

  return resolveSeasonYears(season, now).includes(contestYear);
}

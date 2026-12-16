export const CURRENT_YEAR = new Date().getFullYear();

export function resolveSeasonYears(season: string): string[] {
  if (season === 'LAST_3_YEARS') {
    return [String(CURRENT_YEAR), String(CURRENT_YEAR - 1), String(CURRENT_YEAR - 2)];
  }
  return [season];
}

export function isContestDateInSeason(dateStr: string | undefined, season: string): boolean {
  if (!dateStr) return false;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return false;
  const contestYear = String(parsed.getFullYear());

  return resolveSeasonYears(season).includes(contestYear);
}
import { extractYouTubeId } from './urls';

export type CompetitionStatus = 'UPCOMING' | 'LIVE' | 'RECENT';

const isPictureUrl = (url: string) => /^(\/|data:image\/)/.test(url) || (/^https?:/i.test(url) && URL.canParse(url));

const isoDay = (date: string) => date.slice(0, 10);

/** Compares calendar days (UTC), so a competition stays live through its last day. */
export function getCompetitionStatus(startDate: string, endDate?: string, now = new Date()): CompetitionStatus {
  const today = now.toISOString().slice(0, 10);
  if (isoDay(startDate) > today) return 'UPCOMING';
  return isoDay(endDate || startDate) >= today ? 'LIVE' : 'RECENT';
}

/**
 * Pictures to try for a competition, best first. A stored thumbnail can be a
 * YouTube link, which is a page and not a picture, so it becomes the video's still.
 */
export function getCompetitionImages({ profileUrl, thumbnailUrl }: { profileUrl?: string; thumbnailUrl?: string }): string[] {
  const sources = [thumbnailUrl, profileUrl]
    .map(url => url?.trim())
    .filter((url): url is string => Boolean(url && isPictureUrl(url)))
    .map(url => {
      const youTubeId = extractYouTubeId(url);
      return youTubeId ? `https://img.youtube.com/vi/${youTubeId}/hqdefault.jpg` : url;
    });
  return [...new Set(sources)];
}

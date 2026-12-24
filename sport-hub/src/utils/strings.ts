// sampleWord -> Sample Word
export const pascalCaseToTitleCase = (text: string) =>
  text[0].toUpperCase() + text.slice(1).replace(/([A-Z])/g, ' $1');

// SAMPLE_WORD -> Sample Word
export const snakeCaseToTitleCase = (text: string) =>
  text?.split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');

// SAMPLE_WORD -> SampleWord
export const snakeCaseToPascalCase = (str: string) => str.split('_').map(word =>
    word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
  ).join('');

// sample-word -> Sample Word
export const kebabCaseToTitleCase = (text: string) =>
  text
    .split('-')
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');

export const textToTitleCase = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();

/** Lowercase and strip accents/diacritics for flexible text search (é → e, ñ → n). */
export function normalizeForSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
}

/** Accent-insensitive key for matching person first + last name. */
export function normalizePersonNameKey(name: string, surname: string): string {
  return normalizeForSearch(`${name} ${surname}`).replace(/\s+/g, ' ').trim();
}

export function searchIncludes(haystack: string, needle: string): boolean {
  if (!needle.trim()) return true;
  return normalizeForSearch(haystack).includes(normalizeForSearch(needle));
}

export function extractDomain(url: string) {
  return url.replace(/^(?:https?:\/\/)?(?:[^\/]+\.)?([^.\/]+\.[^.\/]+).*$/, "$1");
}

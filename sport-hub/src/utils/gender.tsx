const GENDER_SUFFIX_RE =
  /\s*[-–—]\s*(women|woman|womens|female|females|men|man|mens|male|males|männer|frauen|m|w|f)\s*$/iu;
const GENDER_PREFIX_RE =
  /^(women|woman|womens|female|females|men|man|mens|male|males|männer|frauen|m|w|f)\s*[-–—]\s*/iu;

export const normalizeGender = (gender: number | string | null | undefined): string | undefined => {
  switch (String(gender)?.toUpperCase()) {
    case '1':
    case 'MEN':
    case 'MEN_ONLY':
    case 'MALE':
      return 'MEN';
    case '2':
    case 'WOMEN':
    case 'WOMEN_ONLY':
    case 'FEMALE':
      return 'WOMEN';
    case 'ALL':
      return 'ALL';
    case '0':
    case '3':
    case 'MIXED':
    case 'OTHER':
      return 'MIXED';
    default:
      return undefined;
  }
};

export const normalizeContestGender = (gender: number | string | null | undefined): ContestGender | undefined => {
  switch (normalizeGender(gender)) {
    case 'MEN':
      return 'MEN_ONLY';
    case 'WOMEN':
      return 'WOMEN_ONLY';
    case 'MIXED':
      return 'MIXED';
    default:
      return undefined; 
  }
};

const parseGenderToken =(token: string): ContestGender | null => {
  const t = token.toLowerCase();
  if (/^(men|man|mens|male|males|männer|m)$/.test(t)) return 'MEN_ONLY';
  if (/^(women|woman|womens|female|females|frauen|w|f)$/.test(t)) return 'WOMEN_ONLY';
  return null;
}

/** Gender label embedded in a TJS event title (prefix or suffix). */
export const parseGenderFromEventName = (name: string): ContestGender | null => {
  const suffix = name.match(GENDER_SUFFIX_RE);
  if (suffix) return parseGenderToken(suffix[1]);
  const prefix = name.match(GENDER_PREFIX_RE);
  if (prefix) return parseGenderToken(prefix[1]);
  return null;
};

/** Event title with gender prefix/suffix removed for grouping SportHub events. */
export const stripGenderFromEventName = (name: string): string => {
  return name.replace(GENDER_SUFFIX_RE, '').replace(GENDER_PREFIX_RE, '').replace(/\s+/g, ' ').trim();
};

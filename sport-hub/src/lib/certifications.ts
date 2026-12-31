/**
 * ISA certifications from the "Instructors" and "Riggers" tabs of the certificates sheet.
 *
 * No Google, database or Next.js imports, so the rules can be unit tested.
 */

export type Certification =
  | 'RIGGER'
  | 'SENIOR_INSTRUCTOR_A'
  | 'TRAINEE_INSTRUCTOR_A'
  | 'SENIOR_INSTRUCTOR_B'
  | 'INSTRUCTOR_B'
  | 'SENIOR_INSTRUCTOR_C'
  | 'INSTRUCTOR_C';

export interface CertificationRow {
  level: Certification;
  /** ISO dates (2026-12-31). The certificate is valid on both days. */
  startDate: string;
  endDate: string;
  /** Lower case. */
  email: string;
  /** Upper case, e.g. ISA_FBE8B254. Empty for most rows. */
  isaId: string;
}

/** In display order. */
export const CERTIFICATION_LABELS: Record<Certification, string> = {
  RIGGER: 'ISA Rigger',
  SENIOR_INSTRUCTOR_A: 'ISA Senior Instructor A',
  TRAINEE_INSTRUCTOR_A: 'ISA Trainee Instructor A',
  SENIOR_INSTRUCTOR_B: 'ISA Senior Instructor B',
  INSTRUCTOR_B: 'ISA Instructor B',
  SENIOR_INSTRUCTOR_C: 'ISA Senior Instructor C',
  INSTRUCTOR_C: 'ISA Instructor C',
};

const DISPLAY_ORDER = Object.keys(CERTIFICATION_LABELS) as Certification[];

/** The levels a certification makes redundant. Rigger stands on its own. */
const SUPERSEDES: Partial<Record<Certification, Certification[]>> = {
  SENIOR_INSTRUCTOR_A: [
    'TRAINEE_INSTRUCTOR_A', 'SENIOR_INSTRUCTOR_B', 'INSTRUCTOR_B', 'SENIOR_INSTRUCTOR_C', 'INSTRUCTOR_C',
  ],
  SENIOR_INSTRUCTOR_B: ['INSTRUCTOR_B', 'SENIOR_INSTRUCTOR_C', 'INSTRUCTOR_C'],
  INSTRUCTOR_B: ['INSTRUCTOR_C'],
  SENIOR_INSTRUCTOR_C: ['INSTRUCTOR_C'],
};

/** "Senior Instructor A" → SENIOR_INSTRUCTOR_A, or undefined for an unknown level. */
const toLevel = (raw = ''): Certification | undefined => {
  const key = raw.trim().toUpperCase().replace(/\s+/g, '_');
  return DISPLAY_ORDER.find((level) => level === key);
};

/** "31.12.2026" → "2026-12-31", or an empty string when it is not a real date. */
const toIsoDate = (raw = ''): string => {
  const match = raw.trim().match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (!match) return '';
  const iso = `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : '';
};

/** Rows of a sheet tab, header row first. Rows without a known level, both dates and a person are left out. */
export function parseCertificationRows([headers = [], ...rows]: string[][]): CertificationRow[] {
  const column = (name: string) => headers.findIndex((header) => header?.trim().toLowerCase() === name);
  const levelIdx = column('level');
  const startIdx = column('start date');
  const endIdx = column('end date');
  const emailIdx = column('isa email');
  const isaIdIdx = column('isa id');

  return rows.flatMap((row) => {
    const level = toLevel(row[levelIdx]);
    const startDate = toIsoDate(row[startIdx]);
    const endDate = toIsoDate(row[endIdx]);
    const email = (row[emailIdx] ?? '').trim().toLowerCase();
    const isaId = (row[isaIdIdx] ?? '').trim().toUpperCase();
    return level && startDate && endDate && (email || isaId) ? [{ level, startDate, endDate, email, isaId }] : [];
  });
}

/**
 * The certifications to show for a person: valid on `today`, without the ones a
 * higher certification covers. An expired one covers nothing.
 */
export function certificationsToShow(
  rows: CertificationRow[],
  person: { isaId: string; email?: string },
  today: string = new Date().toISOString().slice(0, 10),
): Certification[] {
  const email = person.email?.trim().toLowerCase();
  const isaId = person.isaId.trim().toUpperCase();
  const held = new Set(
    rows
      // The ISA id is the exact match, the email is only used for rows without one.
      .filter((row) => (row.isaId ? row.isaId === isaId : !!email && row.email === email))
      .filter((row) => row.startDate <= today && today <= row.endDate)
      .map((row) => row.level),
  );
  const covered = new Set([...held].flatMap((level) => SUPERSEDES[level] ?? []));
  return DISPLAY_ORDER.filter((level) => held.has(level) && !covered.has(level));
}

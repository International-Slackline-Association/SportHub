import { ContestJudge, ContestResult } from '@lib/relational-types';
import { INVALID_URL_MESSAGE, isValidUrl } from '@utils/urls';
import * as Yup from 'yup';

// Combined form values (parent level)
export interface EventSubmissionFormValues {
  event: EventFormValues;
  contests: ContestFormValues[];
}

/*******************************************************************************
 * Event Form Types and Validation
 ******************************************************************************/
export interface EventFormValues {
  // Assets
  profileUrl?: string;
  thumbnailUrl?: string;

  // Organizer (editable by admins only; set from the event's createdBy/createdByName)
  organizer?: { id: string; name: string };

  // General Information
  eventName: string;
  city: string;
  country: string;
  startDate: string;
  endDate: string;
  website: string;
  links: string[];
}

// Helper: transform "YYYY-MM-DD" into a stable Date (treat as local/UTC as needed)
const dateTransform = (value: unknown, originalValue: unknown) => {
  if (typeof originalValue === 'string' && originalValue?.trim() === '') return null
  // Append T00:00:00 to avoid timezone parsing surprises; adjust if you want UTC
  return new Date(originalValue + 'T00:00:00')
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Local midnight for a typed day, or the Date Yup already cast the sibling to. */
const dayTime = (value: unknown): number | undefined => {
  if (typeof value === 'string' && ISO_DATE.test(value)) return new Date(`${value}T00:00:00`).getTime();
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.getTime();
  return undefined;
};

/** Same calendar day is allowed. Skipped until both dates are filled in. */
const dateOrderTest = (side: 'start' | 'end') =>
  function (this: Yup.TestContext) {
    const start = dayTime(side === 'start' ? this.originalValue : this.parent?.startDate);
    const end = dayTime(side === 'end' ? this.originalValue : this.parent?.endDate);
    if (start == null || end == null) return true;
    return start <= end;
  };


export const eventValidationSchema = Yup.object({
  // Assets
  profileUrl: Yup.string()
    .nullable(),
  thumbnailUrl: Yup.string()
    .nullable(),

  // General Info
  eventName: Yup.string()
    .required("Event name is required")
    .min(3, 'Event name must be at least 3 characters'),
  city: Yup.string()
    .required("City is required")
    .min(2, 'City must be at least 2 characters'),
  country: Yup.string()
    .required("Country is required"),
  startDate: Yup.date()
    .transform(dateTransform)
    .typeError('Invalid date (expected YYYY-MM-DD)')
    .required("Date is required")
    .test('start-before-end', 'Start date must be on or before the end date', dateOrderTest('start')),
  endDate: Yup.date()
    .transform(dateTransform)
    .typeError('Invalid date (expected YYYY-MM-DD)')
    .required("Date is required")
    .test('end-after-start', 'End date must be on or after the start date', dateOrderTest('end')),
  website: Yup.string()
    .url('Please enter a valid URL (e.g., https://example.com)')
    .nullable(),
  links: Yup.array()
    .of(
      Yup.string()
        .test('url', INVALID_URL_MESSAGE, value => !value || isValidUrl(value))
    ),
});

// Initial values for Event form
export const initialEventValues: EventFormValues = {
  eventName: '',
  city: '',
  country: '',
  startDate: '',
  endDate: '',
  website: '',
  links: []
};

/*******************************************************************************
 * Contest Form Types and Validation
 ******************************************************************************/
export interface PendingUserData {
  name: string;
  surname: string;
  email: string;
  gender?: string;
  country?: string;
  city?: string;
  birthdate?: string;
}

export interface ContestFormValues {
  contestId: string;
  startDate?: string;
  endDate?: string;
  discipline: string;
  gender: Gender;
  ageCategory: AgeCategory;
  judgingSystem: JudgingSystem;
  contestSize: ContestType;
  totalPrizeValue?: number;
  judges?: ContestJudge[];
  results?: ContestResult[];
}

export const contestValidationSchema = Yup.object({
  startDate: Yup.date()
    .transform(dateTransform)
    .typeError('Invalid date (expected YYYY-MM-DD)')
    .required('Start date is required')
    .test('start-before-end', 'Start date must be on or before the end date', dateOrderTest('start')),
  endDate: Yup.date()
    .transform(dateTransform)
    .typeError('Invalid date (expected YYYY-MM-DD)')
    .required('End date is required')
    .test('end-after-start', 'End date must be on or after the start date', dateOrderTest('end')),
  gender: Yup.string()
    .required('Gender category is required'),
  discipline: Yup.string()
    .required('Discipline is required'),
  judgingSystem: Yup.string(),
  ageCategory: Yup.string()
    .required('Age category is required'),
  totalPrizeValue: Yup.number()
    .min(0, 'Prize value must be positive')
    .nullable(),
  contestSize: Yup.string()
    .required('Contest size is required'),
  judges: Yup.array()
    .of(Yup.object().shape({
      // Not required because we may have unregistered participants
      id: Yup.string()
        .trim(),
      name: Yup.string()
        .trim()
        .min(1, 'Please enter a name')
        .nullable(),
    }))
    .test(
      'is-unique-judges',
      (context) => {
        const allIds = context.value.map((judge: Option) => judge.value?.trim().toLowerCase());
        const duplicateIds = allIds.filter((id: string, index: number) => allIds.indexOf(id) !== index);
        return `Duplicate judges found in the list: ${duplicateIds.join(', ')}`;
      },
      (value) => {
        if (!value || value.length === 0) return true;
        const allIds = value?.map(judge => judge.id?.trim().toLowerCase());
        const uniqueIds = new Set(allIds);
        return allIds.length === uniqueIds.size;
      }
    ),
  results: Yup.array()
    .of(
      Yup.object().shape({
        rank: Yup.number()
          .min(1, 'Rank must be at least 1')
          .required('Rank is required'),
        // Not required because we may have unregistered participants
        id: Yup.string()
          .trim(),
        name: Yup.string()
          .trim()
          .min(1, 'Please enter a name')
          .nullable(),
        isaPoints: Yup.number()
          .min(0, 'Points must be positive')
          .required('ISA Points are required'),
        stats: Yup.string()
          .trim()
          .nullable(),
      })
    ),
});

export const initialContestValues: ContestFormValues = {
  contestId: '',
  gender: '' as Gender,
  discipline: '' as Discipline,
  judgingSystem: '' as JudgingSystem,
  ageCategory: '' as AgeCategory,
  totalPrizeValue: undefined,
  contestSize: '' as ContestType,
};

/*******************************************************************************
 * Combined Validation Schema
 ******************************************************************************/
export const eventSubmissionValidationSchema = Yup.object({
  event: eventValidationSchema,
  contests: Yup.array()
    .of(contestValidationSchema),
});

/*******************************************************************************
 * Draft Validation Schema
 *
 * A draft only needs an event name, and each contest a discipline (it is part
 * of the contest's database key). Everything else may be left empty, but what
 * is filled in must still be well-formed. The full schema above applies when
 * the event is submitted for approval.
 ******************************************************************************/
const optionalDate = (side: 'start' | 'end') => Yup.date()
  .transform(dateTransform)
  .typeError('Invalid date (expected YYYY-MM-DD)')
  .nullable()
  .test(
    side === 'start' ? 'start-before-end' : 'end-after-start',
    side === 'start' ? 'Start date must be on or before the end date' : 'End date must be on or after the start date',
    dateOrderTest(side),
  );

export const eventDraftValidationSchema = Yup.object({
  event: eventValidationSchema.shape({
    city: Yup.string(),
    country: Yup.string(),
    startDate: optionalDate('start'),
    endDate: optionalDate('end'),
  }),
  contests: Yup.array()
    .of(contestValidationSchema.shape({
      startDate: optionalDate('start'),
      endDate: optionalDate('end'),
      gender: Yup.string(),
      ageCategory: Yup.string(),
      contestSize: Yup.string(),
      discipline: Yup.string()
        .required('Pick a discipline to save this contest in a draft'),
      results: Yup.array()
        .of(Yup.object().shape({
          rank: Yup.number().min(1, 'Rank must be at least 1'),
          id: Yup.string().trim(),
          name: Yup.string().trim().nullable(),
          isaPoints: Yup.number().min(0, 'Points must be positive'),
          stats: Yup.string().trim().nullable(),
        })),
    })),
});

export type SaveIntent = 'draft' | 'pending';

/** First message of a failed Yup validation, or null when the values pass. */
export async function firstValidationError(schema: Yup.AnySchema, values: unknown): Promise<string | null> {
  try {
    await schema.validate(values);
    return null;
  } catch (error) {
    return error instanceof Yup.ValidationError ? error.message : 'Invalid form data';
  }
}

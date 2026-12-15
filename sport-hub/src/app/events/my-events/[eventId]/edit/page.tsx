import { notFound, redirect } from 'next/navigation';
import PageLayout from '@ui/PageLayout';
import { getEvent } from '../../../submit/actions';
import { getContestsData, ContestData } from '@lib/data-services';
import { requireEventSubmitter } from '@lib/authorization';
import { auth } from '@lib/auth';
import {
  EventSubmissionFormValues,
  ContestFormValues,
} from '../../../submit/types';
import {
  MAP_DISCIPLINE_ENUM_TO_NAME,
  MAP_CONTEST_GENDER_ENUM_TO_NAME,
  MAP_CONTEST_TYPE_ENUM_TO_NAME,
} from '@utils/consts';
import EditEventClient from './EditEventClient';
import { EventMetadataRecord } from '@lib/relational-types';
import { roleHasPermission } from 'src/types/rbac';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ step?: string }>;
};
type AssembledEvent = EventMetadataRecord & { contests: ContestFormValues[]; createdBy?: string; status?: string; };

function oldContestToFormValues(c: ContestData): ContestFormValues {
  const disciplineKey = MAP_DISCIPLINE_ENUM_TO_NAME[Number(c.discipline)];
  return {
    discipline: (disciplineKey as ContestFormValues['discipline']) || '' as ContestFormValues['discipline'],
    gender: (MAP_CONTEST_GENDER_ENUM_TO_NAME[c.gender] as ContestFormValues['gender']) || '' as ContestFormValues['gender'],
    ageCategory: (c.ageCategory as ContestFormValues['ageCategory']) || '' as ContestFormValues['ageCategory'],
    judgingSystem: '' as ContestFormValues['judgingSystem'],
    contestSize: (c.category ? MAP_CONTEST_TYPE_ENUM_TO_NAME[c.category ] as ContestFormValues['contestSize'] : '') as ContestFormValues['contestSize'],
    contestId: c.contestId || "",
    totalPrizeValue: c.prize || undefined,
    startDate: c.startDate,
    endDate: c.endDate,
    judges: [],
    results: c.athletes
      .sort((a, b) => (parseInt(a.place) || 999) - (parseInt(b.place) || 999))
      .map((athlete) => ({
        rank: parseInt(athlete.place) || 0,
        id: athlete.userId,
        name: [athlete.name, athlete.surname].filter(Boolean).join(' '),
        isaPoints: athlete.points || 0,
        stats: '',
        isPending: false,
      })),
  };
}

export default async function EditEventPage({ params, searchParams }: Props) {
  await requireEventSubmitter();

  const { eventId: rawEventId } = await params;
  const eventId = decodeURIComponent(rawEventId);
  const session = await auth();
  const isAdmin = roleHasPermission(session?.user?.roles, 'events:edit');

  const result = await getEvent(eventId);

  let initialValues: EventSubmissionFormValues;
  let isDraft = false;
  
  if (result.success && result.event) {
    // New-format event: reconstruct form values from Metadata record
    const event = result.event as AssembledEvent;

    // Only the creator (or admins) may edit
    if (!isAdmin && event.createdBy !== session?.user?.id) {
      redirect('/events/my-events');
    }

    // Only draft/pending events are editable (admins can edit any status)
    const status = event.status as string;
    if (!isAdmin && status !== 'draft' && status !== 'pending') {
      redirect('/events/my-events');
    }

    isDraft = status === 'draft';

    const { contests, ...eventData } = event;
    const website = (event.contests?.[0] as { infoUrl?: string } | undefined)?.infoUrl || "";
    initialValues = {
      event: {
        ...eventData,
        eventName: eventData?.name || eventData?.eventName,
        website,
        city: event.city || "",
        organizer: { id: event.createdBy || '', name: event.createdByName || '' },
      },
      contests: contests.map(c => ({
        ...c,
        startDate: c.startDate || eventData.startDate || "",
        endDate: c.endDate || eventData.endDate || "",
        gender: c.gender as ContestFormValues['gender'],
        ageCategory: c.ageCategory as ContestFormValues['ageCategory'],
        contestSize: c.contestSize as ContestFormValues['contestSize'],
        judgingSystem: c.judgingSystem as ContestFormValues['judgingSystem'],
      })),
    };
  } else {
    // Old-format event (no Metadata record) — admins only
    if (!isAdmin) {
      redirect('/events/my-events');
    }

    const allContests = await getContestsData();
    const eventContests = allContests.filter((c) => c.eventId === eventId);

    if (eventContests.length === 0) {
      notFound();
    }

    const first = eventContests[0];

    initialValues = {
      event: {
        eventName: first.name,
        city: first.city || '',
        country: first.country,
        startDate: first.startDate,
        endDate: first.endDate || '',
        website: '',
        links: [],
        profileUrl: first.profileUrl,
        thumbnailUrl: first.thumbnailUrl,
      },
      contests: eventContests.map(oldContestToFormValues),
    };
  }

  return (
    <PageLayout title="Edit Event">
      <EditEventClient
        eventId={eventId}
        initialValues={initialValues}
        canEditOrganizer={isAdmin}
        isDraft={isDraft}
        initialStep={(await searchParams).step === 'review' ? 'REVIEW' : 'EVENT'}
      />
    </PageLayout>
  );
}

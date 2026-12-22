import { getContestsData } from '@lib/data-services';
import { PageLayout } from '@ui/PageLayout';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { EventDetailsCard } from '@ui/EventDetailsCard';
import { getEvent } from '../submit/actions';
import { isPublishedEventStatus } from '@lib/event-contest-service';
import ContestDetails from './components/ContestDetails';
import { auth } from '@lib/auth';
import { getFullUserProfile } from '../../dashboard/actions';
import { ContestJudge, ContestRecord } from '@lib/relational-types';
import { roleHasPermission } from 'src/types/rbac';

interface EventPageProps {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ contest?: string }>;
}

export default async function EventPage({ params, searchParams }: EventPageProps) {
  const { eventId } = await params;
  const { contest: contestIdParam } = await searchParams;
  const decodedEventId = decodeURIComponent(eventId);
  const session = await auth();
  const isAdmin = roleHasPermission(session?.user?.roles, 'events:edit');

  const { success, event } = await getEvent(decodedEventId);
  if (success && event) {
    console.log("NEW EVENT");
    // Unpublished events are visible only to their organizer and admins
    const isOrganizer = !!session?.user?.id && event.createdBy === session.user.id;
    if (!isPublishedEventStatus(event.status) && !isAdmin && !isOrganizer) {
      notFound();
    }

    const organizerId = event.createdBy ? String(event.createdBy) : null;
    const organizerProfile = organizerId ? await getFullUserProfile(organizerId) : null;
    const organizerName = organizerProfile
      ? [organizerProfile.name, organizerProfile.surname].filter(Boolean).join(' ') || null
      : null;
    // Drop missing/malformed contest entries (incomplete data must not crash the page)
    const eventContests = (event.contests ?? []).filter(
      (c): c is NonNullable<typeof c> => Boolean(c) && typeof c === 'object'
    );
    const totalPrize = eventContests.reduce((sum, c) => sum + (c.prize ?? 0), 0);

    // Build an EventLike-compatible object for EventDetailsCard
    const eventLike = {
      name: event.eventName,
      startDate: event.startDate,
      endDate: event.endDate,
      city: String(event.city ?? eventContests[0]?.city ?? ''),
      country: String(event.country ?? ''),
      discipline: [... new Set(eventContests.flatMap(c => c.discipline || []))],
      prize: totalPrize || undefined,
      profileUrl: (event.profileUrl as string | undefined) || (eventContests[0]?.profileUrl as string | undefined),
      thumbnailUrl: (event.thumbnailUrl as string | undefined) || (eventContests[0]?.thumbnailUrl as string | undefined),
      verified: event.status === 'published',
      website: event.contests?.[0]?.infoUrl as string,
      links: event.links,
    };

    // Process contests into clean tab data on the server.
    const contestTabs: ContestRecord[] = eventContests.map(contest => {
      const judges = ((contest.judges || []).map(
        (j: ContestJudge) => {
          const pendingUser = j.pendingUser;
          return {
            userId: pendingUser ? "" : j.userId || "",
            name: pendingUser
              ? `${pendingUser.name} ${pendingUser.surname} (new)`
              : j.name || j.userId || '—',
            role: j.role,
            isPending: Boolean(pendingUser),
          };
        }));

      const rawResults = (contest.results ?? [])
        .slice()
        .sort((a, b) => Number(a.rank ?? 999) - Number(b.rank ?? 999))
        .map(r => {
          const pending = r.pendingUser;
          return {
            rank: Number(r.rank ?? 0),
            id: pending ? undefined : (r.id as string | undefined),
            name: pending
              ? `${pending.name} ${pending.surname} (new)`
              : (r.name as string) || (r.id as string) || '—',
            isaPoints: Number(r.isaPoints ?? 0),
            isPending: Boolean(pending),
            country: r.country,
          };
        });

      return {
        ...contest,
        judges,
        results: rawResults,
      };
    });

    // A ?contest= link may point to a contest that no longer exists
    // (e.g. after the event was edited); fall back to the first tab.
    const requestedTab = contestIdParam
      ? eventContests.findIndex(c => c.contestId === contestIdParam)
      : 0;
    const initialTab = Math.max(requestedTab, 0);

    return (
      <PageLayout>
        <div className="space-y-6">
          <EventDetailsCard event={eventLike} />
          {organizerId && (
            <p className="text-sm text-muted">
              Organized by{' '}
              <Link
                href={`/athlete/${encodeURIComponent(organizerId)}`}
                className="text-link hover:underline font-medium"
              >
                {organizerName ?? String(event.createdByName ?? organizerId)}
              </Link>
            </p>
          )}
          <ContestDetails
            eventId={decodedEventId}
            eventName={event.eventName}
            contests={contestTabs}
            initialTab={initialTab}
            isAdmin={isAdmin}
          />
        </div>
      </PageLayout>
    );
  }

  // Fall through to old-format events (aggregated Contest records — pre-Metadata events)
  const contests = await getContestsData();
  const oldEvent = contests.find(c => c.eventId === decodedEventId);

  if (oldEvent) {
    console.log("OLD EVENT");
    const sortedParticipants = [...oldEvent.results].sort((a, b) => {
      return (a.rank || 999) - (b.rank || 999);
    });

    return (
      <PageLayout>
        <div className="space-y-6">
          {isAdmin && (
            <div className="flex justify-end">
              <Link
                href={`/events/my-events/${eventId}/edit`}
                className="px-4 py-2 text-sm bg-action-primary-bg text-inverse rounded-lg hover:bg-action-primary-bg-hover font-medium"
              >
                Edit Event
              </Link>
            </div>
          )}
          <EventDetailsCard event={{
            ...oldEvent,
            startDate: oldEvent.startDate,
            endDate: oldEvent.endDate || "",
            gender: String(oldEvent?.gender),
          }} />
          <div className="bg-default p-6 rounded-lg shadow-md">
            <h2 className="text-2xl font-bold mb-4">Results</h2>
            {sortedParticipants.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-3">Place</th>
                      <th className="text-left p-3">Athlete</th>
                      <th className="text-right p-3">Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedParticipants.map((participant, index) => (
                      <tr key={index} className="border-b hover:bg-subtle">
                        <td className="p-3 font-semibold">{participant.rank}</td>
                        <td className="p-3">
                          {participant.id ? (
                            <Link
                              href={`/athlete/${participant.id}`}
                              className="text-link hover:underline"
                            >
                              {participant.name}
                            </Link>
                          ) : (
                            participant.name
                          )}
                        </td>
                        <td className="p-3 text-right">
                          {participant.isaPoints === undefined
                            ? '-'
                            : participant.isaPoints}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-muted">No results available</p>
            )}
          </div>
        </div>
      </PageLayout>
    );
  }

  notFound();
}

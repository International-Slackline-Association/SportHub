'use client';
import Link from 'next/link';

import { useSearchParams } from 'next/navigation';
import ResultsTable from './ResultsTable';
import { ContestCards } from './ContestCards';
import { ContestAbout } from './ContestAbout';
import { Button, EmptyState } from '@slacklineinternational/onsight/react';
import { ContestRecord } from '@lib/relational-types';

export type ContestDetailsProps = {
  contests: ContestRecord[];
  eventId: string;
  eventName: string;
  isAdmin?: boolean;
};

export default function ContestDetails({
  contests,
  eventId,
  eventName,
  isAdmin = false
}: ContestDetailsProps) {
  // A ?contest= link may point to a contest that no longer exists
  // (e.g. after the event was edited); fall back to the first contest.
  const requestedId = useSearchParams().get('contest');
  const contest = contests.find(({ contestId }) => contestId === requestedId) ?? contests[0];

  if (!contest) {
    return (
      <EmptyState title="No contests for this event" titleAs="h2">
        Contests added to this event will show up here.
      </EmptyState>
    );
  }

  const emailHref = `mailto:info@slacklineinternational.org`
    + `?subject=SportHub message for event: ${eventName} (${eventId})`
    + `&body=This message is about the event ${eventName} (${eventId})`;

  return (
    <section>
      <div className="bg-subtle p-4 rounded-lg mb-4">
        <h2 className="mb-2">Contests</h2>
        <ContestCards contests={contests} selectedContest={contest} />
      </div>

      <div className="bg-subtle p-4 rounded-lg mb-4">
        <h2 className="mb-2">About</h2>
        <ContestAbout contest={contest} />
      </div>

      <div className="flex flex-row flex-wrap justify-between items-center">
        <h2 className="mb-2">Results</h2>
        <div className="flex flex-row gap-2 mb-2">
          {isAdmin && (
            <Button
              as={Link}
              href={`/events/my-events/${eventId}/edit`}
              variant="danger-secondary"
              size="small"
            >
              Edit Event
            </Button>
          )}
          <Button
            as={Link}
            href={emailHref}
            variant="secondary"
            size="small"
          >
            Email about this event
          </Button>
        </div>
      </div>
      {contest?.results?.length > 0 ? (
        <ResultsTable data={contest.results} />
      ) : (
        <EmptyState title="No results yet" titleAs="h3" plain>
          Results show up here once they are recorded.
        </EmptyState>
      )}
    </section>
  );
}

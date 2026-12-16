import { useMemo } from 'react';
import { EmptyState } from '@slacklineinternational/onsight/react';
import { createColumnHelper } from '@tanstack/react-table';
import { EventMetadataRecord } from '@lib/relational-types';
import Table from '@ui/Table';
import Link from 'next/link';
import { countryDisplayName } from '@utils/countries';
import { formatDateRange } from '@utils/dates';
import { snakeCaseToTitleCase } from '@utils/strings';

function organizerRole(event: EventMetadataRecord, userId: string): string {
  if (event.createdBy === userId) return 'organizer';
  const listed = event.organizers?.find(o => o.userId === userId)?.role;
  return listed ?? 'organizer';
}

type AthleteOrganizedEventsTableProps = {
  userId: string;
  organizedEvents: EventMetadataRecord[];
};

const AthleteOrganizedEventsTable = ({ userId, organizedEvents }: AthleteOrganizedEventsTableProps) => {
  const columns = useMemo(() => {
    const columnHelper = createColumnHelper<EventMetadataRecord>();
    return [
      columnHelper.accessor(row => row.eventName || row.name || 'Unknown Event', {
        id: 'eventName',
        enableColumnFilter: true,
        header: 'Event',
        meta: { filterVariant: 'text' },
        filterFn: 'includesString',
        cell: (info) => (
          <Link href={`/events/${info.row.original.eventId}`} className="text-link hover:underline">
            {info.getValue()}
          </Link>
        ),
      }),
      columnHelper.accessor(row => {
        const location = [row.city, row.country ? countryDisplayName(row.country) : ''].filter(Boolean);
        return location.join(', ') || '—';
      }, {
        id: 'location',
        header: 'Location',
      }),
      columnHelper.accessor('contestCount', {
        header: 'Contests',
        size: 72,
      }),
      columnHelper.accessor(row => organizerRole(row, userId), {
        id: 'role',
        header: 'Role',
        cell: info => snakeCaseToTitleCase(info.getValue()),
        size: 100,
      }),
      columnHelper.accessor(row => ({ start: row.startDate, end: row.endDate ?? row.startDate }), {
        id: 'dates',
        header: 'Date',
        cell: info => {
          const { start, end } = info.getValue();
          return formatDateRange(new Date(start), new Date(end));
        },
        size: 120,
      }),
    ];
  }, [userId]);

  if (organizedEvents.length === 0) {
    return <EmptyState title="No organized events" plain>This athlete has no published events as organizer.</EmptyState>;
  }

  return (
    <Table options={{ columns, data: organizedEvents }} />
  );
};

export default AthleteOrganizedEventsTable;
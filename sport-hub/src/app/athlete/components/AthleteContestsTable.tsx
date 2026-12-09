'use client';

import { useMemo, useState } from 'react';
import { EmptyState } from '@slacklineinternational/onsight/react';
import { createColumnHelper } from '@tanstack/react-table';
import { AthleteContest } from '@lib/data-services';
import Table from '@ui/Table';
import Link from 'next/link';
import { DISCIPLINE_DATA } from '@utils/consts';
import { eventGenderOptions, ageCategoryOptions } from '@ui/Form/commonOptions';
import { SeasonSelectField } from '@ui/Form';
import { ContestSize } from '@ui/Badge';
import { formatDate } from '@utils/dates';
import { isContestDateInSeason } from '@utils/season';

const labelOf = (opts: { value: string; label: string }[], val: string | undefined) =>
  opts.find(o => o.value === val)?.label ?? val ?? '';

const disciplineLabel = (val: string | undefined): string => {
  if (!val) return '';
  const byKey = DISCIPLINE_DATA[val as keyof typeof DISCIPLINE_DATA];
  if (byKey) return byKey.name;
  return Object.values(DISCIPLINE_DATA).find(e => e.enumValue === Number(val))?.name ?? val;
};

const contestLabel = (row: AthleteContest): string =>
  [
    disciplineLabel(row.discipline),
    labelOf(eventGenderOptions, row.gender),
    labelOf(ageCategoryOptions, row.ageCategory),
  ].filter(Boolean).join(' ') || row.contest || 'Contest';

const columnHelper = createColumnHelper<AthleteContest>();
const columns = [
  columnHelper.accessor('rank', {
    header: 'Rank',
    size: 40,
  }),
  columnHelper.accessor('discipline', {
    id: 'discipline',
    enableColumnFilter: true,
    header: 'Discipline',
    meta: { filterVariant: 'discipline', filterIncludeAll: true },
    cell: info => {
      const disciplineEnum = info.getValue();
      const data = Object.values(DISCIPLINE_DATA).find(d => String(d.enumValue) === disciplineEnum);
      if (!data) return disciplineEnum;
      return (
        <div className="flex flex-row items-center">
          <div className="h-8 w-8">
            <data.Icon height={32} width={32} />
          </div>
          <span className="ml-2">{data.name}</span>
        </div>
      );
    },
  }),
  columnHelper.accessor('contestSize', {
    id: 'contestSize',
    enableColumnFilter: true,
    header: 'Contest Size',
    cell: info => (
      <ContestSize value={info.getValue()} variant="normal" />
    ),
    meta: { filterVariant: 'contest-size', filterIncludeAll: true },
    size: 100,
  }),
  columnHelper.accessor('eventName', {
    enableColumnFilter: true,
    header: 'Event',
    meta: {
      filterVariant: 'text',
      filterPlaceholder: 'Enter event name',
    },
    filterFn: 'includesString',
    cell: (info) => (
      <Link href={`/events/${info.row.original.eventId}`} className="text-link hover:underline">
        {info.getValue()}
      </Link>
    ),
  }),
  columnHelper.accessor(contestLabel, {
    id: 'contestLabel',
    header: 'Contest',
    cell: (info) => {
      const row = info.row.original;
      return (
        <Link
          href={`/events/${row.eventId}?contest=${row.contestId}`}
          className="text-link hover:underline"
        >
          {info.getValue()}
        </Link>
      );
    },
  }),
  columnHelper.accessor('points', {
    header: 'Points',
    size: 40,
  }),
  columnHelper.accessor(row => new Date(row.dates), {
    id: 'date',
    header: 'Date',
    sortingFn: 'datetime',
    cell: info => formatDate(info.getValue()),
    size: 60,
  }),
];

type AthleteContestsTableProps = {
  contests: AthleteContest[];
};

const AthleteContestsTable = ({ contests }: AthleteContestsTableProps) => {
  const [season, setSeason] = useState('LAST_3_YEARS');

  const seasonFilteredContests = useMemo(
    () => contests.filter(c => isContestDateInSeason(c.dates, season)),
    [contests, season],
  );

  if (contests.length === 0) {
    return <EmptyState title="No contests" plain>This athlete has no recorded contest results.</EmptyState>;
  }

  return (
    <Table
      extraFilters={(
        <SeasonSelectField
          id="athlete-contests-season"
          value={season}
          onChange={setSeason}
        />
      )}
      options={{
        columns,
        data: seasonFilteredContests,
        initialState: {
          columnOrder: [
            'rank',
            'eventName',
            'contestLabel',
            'discipline',
            'points',
            'contestSize',
            'date',
          ],
        },
      }}
    />
  );
};

export default AthleteContestsTable;
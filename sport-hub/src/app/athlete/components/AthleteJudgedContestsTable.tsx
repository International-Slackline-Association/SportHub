import { useMemo } from 'react';
import { EmptyState } from '@slacklineinternational/onsight/react';
import { createColumnHelper } from '@tanstack/react-table';
import { ContestRecord } from '@lib/relational-types';
import Table from '@ui/Table';
import Link from 'next/link';
import { DISCIPLINE_DATA } from '@utils/consts';
import { eventGenderOptions, ageCategoryOptions } from '@ui/Form/commonOptions';
import { ContestSize } from '@ui/Badge';
import { formatDate } from '@utils/dates';
import { snakeCaseToTitleCase } from '@utils/strings';

const labelOf = (opts: { value: string; label: string }[], val: string | undefined) =>
  opts.find(o => o.value === val)?.label ?? val ?? '';

const disciplineLabel = (val: string | undefined): string => {
  if (!val) return '';
  const byKey = DISCIPLINE_DATA[val as keyof typeof DISCIPLINE_DATA];
  if (byKey) return byKey.name;
  return Object.values(DISCIPLINE_DATA).find(e => e.enumValue === Number(val))?.name ?? val;
};

const contestLabel = (contest: ContestRecord): string =>
  [
    disciplineLabel(contest.discipline),
    labelOf(eventGenderOptions, contest.gender),
    labelOf(ageCategoryOptions, contest.ageCategory),
  ].filter(Boolean).join(' ') || 'Contest';

type AthleteJudgedContestsTableProps = {
  userId: string;
  judgedContests: ContestRecord[];
};

const AthleteJudgedContestsTable = ({ userId, judgedContests }: AthleteJudgedContestsTableProps) => {
  const columns = useMemo(() => {
    const columnHelper = createColumnHelper<ContestRecord>();
    return [
      columnHelper.accessor(row => row.eventName ?? 'Unknown Event', {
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
      columnHelper.accessor(contestLabel, {
        id: 'contestLabel',
        header: 'Contest',
        cell: (info) => {
          const contest = info.row.original;
          return (
            <Link
              href={`/events/${contest.eventId}?contest=${contest.contestId}`}
              className="text-link hover:underline"
            >
              {info.getValue()}
            </Link>
          );
        },
      }),
      columnHelper.accessor(
        row => row.judges?.find(j => j.userId === userId)?.role,
        {
          id: 'role',
          header: 'Role',
          cell: info => {
            const role = info.getValue();
            return role ? snakeCaseToTitleCase(role) : 'Judge';
          },
          size: 80,
        },
      ),
      columnHelper.accessor(row => row.contestSize ?? '', {
        id: 'contestSize',
        enableColumnFilter: true,
        header: 'Contest Size',
        cell: info => (
          <ContestSize value={info.getValue()} variant="normal" />
        ),
        meta: { filterVariant: 'contest-size', filterIncludeAll: true },
        size: 100,
      }),
      columnHelper.accessor(row => new Date(row.endDate || row.startDate), {
        id: 'date',
        header: 'Date',
        sortingFn: 'datetime',
        cell: info => formatDate(info.getValue()),
        size: 60,
      }),
    ];
  }, [userId]);

  if (judgedContests.length === 0) {
    return <EmptyState title="No judging history" plain>This athlete has not been recorded as a contest judge.</EmptyState>;
  }

  return (
    <Table options={{ columns, data: judgedContests }} />
  );
};

export default AthleteJudgedContestsTable;
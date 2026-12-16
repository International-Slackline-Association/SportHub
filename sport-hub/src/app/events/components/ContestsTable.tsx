"use client"
import { Alert, Spinner } from '@slacklineinternational/onsight/react';

import { createColumnHelper } from '@tanstack/react-table';
import Table, { type RowClassContext } from '@ui/Table';
import styles from './styles.module.css';
import { ContestRecord } from "@lib/relational-types";
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { DISCIPLINE_DATA } from '@utils/consts';
import { dateFilterFn } from '@ui/Table/TableFilterFields';
import filterStyles from '@ui/Table/filters.module.css';
import { useClientMediaQuery } from '@utils/useClientMediaQuery';
import { CountryFlag } from '@ui/CountryFlag';
import { formatDateRange } from '@utils/dates';
import { kebabCaseToTitleCase } from '@utils/strings';
import { ContestSize, Country, Gender } from '@ui/Badge';

const normalizeGroupField = (value: string | null | undefined) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

const normalizeGroupDate = (value: string | null | undefined) => {
  const raw = String(value ?? '').trim();
  if (!raw) return '';

  const parsedDate = new Date(raw);
  if (!Number.isNaN(parsedDate.getTime())) {
    return parsedDate.toISOString().slice(0, 10);
  }

  return normalizeGroupField(raw);
};

const buildContestGroupKey = (contest: ContestRecord) => {
  const eventName = normalizeGroupField(contest.eventName);
  const country = normalizeGroupField(contest.country);
  const date = normalizeGroupDate(contest.startDate);

  return `${eventName}|${country}|${date}`;
};

// Contests of one competition stay in one visual group. Onsight Table has no
// row class, so this table opts into the isa-table markup that can take one.
const getRowClassName = ({ row, allRows, globalIndex }: RowClassContext<ContestRecord>) => {
  const currentKey = buildContestGroupKey(row.original);
  const previousKey = globalIndex > 0 ? buildContestGroupKey(allRows[globalIndex - 1].original) : '';
  const nextKey = globalIndex < allRows.length - 1 ? buildContestGroupKey(allRows[globalIndex + 1].original) : '';

  const hasSiblingInGroup = previousKey === currentKey || nextKey === currentKey;
  if (!hasSiblingInGroup) return undefined;

  const isGroupEnd = nextKey !== currentKey;
  if (isGroupEnd) return undefined;
  return styles.groupedContestRow;
};

const columnHelper = createColumnHelper<ContestRecord>();
const columns = [
  // Mobile: single stacked column
  columnHelper.display({
    id: 'event',
    header: 'Competition',
    cell: info => {
      const { eventName, startDate, endDate, contestId, contestSize, country, discipline, results, eventId } = info.row.original;
      const d = String(discipline);
      const disciplineData = DISCIPLINE_DATA[d as keyof typeof DISCIPLINE_DATA]
        ?? Object.values(DISCIPLINE_DATA).find(e => e.enumValue === Number(d));
      const winner = results?.find(r => r.rank === 1);
      const genderKey = info.row.original.gender;
      const formattedDate = formatDateRange(new Date(startDate), new Date(endDate || startDate));
      return (
        <div className="grid grid-flow-row grid-cols-6">
          <span className="text-sm col-span-2 self-center">{formattedDate}</span>
          {winner && (
            <Link href={`/athlete/${winner.id}`} className="text-link hover:underline col-span-4 text-sm justify-self-end">
              {kebabCaseToTitleCase(winner.name)}
            </Link>
          )}

          <div className='col-span-6 self-center flex flex-row items-center gap-2'>
            <CountryFlag country={country ?? ''} size={16} iconOnly />
            <Link href={`/events/${eventId}?contest=${contestId}`} className="text-link hover:underline font-medium col-span-5">
              {eventName}
            </Link>
          </div>

          <div className="col-span-6 self-center flex flex-row items-center gap-2 text-xs">
            {disciplineData && (
              <div className="flex flex-row items-center gap-2">
                <disciplineData.Icon height={16} width={16} />
                {disciplineData.name}
              </div>
            )}
            <Gender value={genderKey} />
            <ContestSize
              singleIcon
              value={contestSize as ContestType}
            />
          </div>
        </div>
      );
    },
  }),
  columnHelper.accessor("eventName", {
    enableColumnFilter: true,
    header: "Competition Name",
    meta: {
      filterVariant: "text",
      filterClassName: filterStyles.competitionNameFilter,
    },
    filterFn: "includesString",
    cell: ({ getValue, row: { original: { eventId, contestId } } }) => (
      <Link href={`/events/${eventId}?contest=${contestId}`} className="text-link hover:underline">
        {getValue()}
      </Link>
    ),
  }),
  columnHelper.accessor(({ startDate, endDate }: ContestRecord) => {
    return { startDate, endDate };
  }, {
    enableColumnFilter: true,
    header: "Date(s)",
    id: "eventDateRange",
    meta: { 
      filterVariant: "date-range",
      dateFilterShowUpcomingToggle: true,
    },
    filterFn: dateFilterFn,
    cell: info => {
      const { startDate, endDate } = info.row.original;
      return formatDateRange(new Date(startDate), new Date(endDate || startDate));
    },
    size: 120,
  }),
  columnHelper.accessor('country', {
    id: "country",
    enableColumnFilter: true,
    header: "Country",
    cell: info => (
      <Country countryCode={info.getValue() ?? ''} />
    ),
    meta: { filterVariant: 'country' },
    size: 120,
  }),
  columnHelper.accessor("discipline", {
    id: "discipline",
    enableColumnFilter: true,
    header: "Discipline",
    meta: { filterVariant: 'discipline' },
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
  columnHelper.accessor("gender", {
    id: "gender",
    enableColumnFilter: true,
    header: "Gender",
    cell: info => (
      <Gender value={info.getValue()} />
    ),
    filterFn: (row, columnId, filterValue: string) => row.getValue<string>(columnId) === filterValue,
    meta: { filterVariant: 'contest-gender', filterIncludeAll: true },
    size: 72,
  }),
  columnHelper.accessor("prize", {
    header: "Total Event Prize Value (€)",
    size: 72,
  }),
  columnHelper.accessor("contestSize", {
    id: "size",
    enableColumnFilter: true,
    header: "Size",
    cell: info => (
      <ContestSize value={info.getValue()} />
    ),
    meta: { filterVariant: 'contest-size', filterIncludeAll: true },
    size: 120,
  }),
  columnHelper.accessor("results", {
    id: "results",
    header: "Winner",
    cell: info => {
      const results = info.getValue();
      if (!results || results.length === 0) return "No results";

      const winner = results.find(result => result.rank === 1);
      if (!winner) return "TBD";

      const displayName = kebabCaseToTitleCase(winner.name);
      if (!winner.id) return displayName;

      return (
        <Link
          href={`/athlete/${winner.id}`}
          className="text-link hover:text-link-hover hover:underline font-medium"
        >
          {displayName}
        </Link>
      );
    },
    size: 120,
  }),
];

const ContestsTable = ({ initialData }: { initialData?: ContestRecord[] }) => {
  const { isDesktop } = useClientMediaQuery();
  const { error, data = [], isError, isLoading, isSuccess } = useQuery({
    queryKey: ['events'],
    queryFn: async () => (await fetch('/api/events/contests')).json(),
    initialData,
    staleTime: 60_000,
  });
  const dateToday = new Date().toISOString().slice(0, 10);

  return (
    <div className="flex items-center justify-center min-h-64">
      {isLoading && (
        <div className="text-center">
          <Spinner label="Loading events" />
          <p>Loading events…</p>
        </div>
      )}
      {isError && (
        <Alert variant="danger">Error loading events: {error?.message}</Alert>
      )}
      {isSuccess && (
        <Table
          label="Competitions"
          rowClassName={getRowClassName}
          options={{
            columns,
            data,
            initialState: {
              columnFilters: [
                { id: "eventDateRange", value: { startDate: "", endDate: dateToday } },
              ],
              columnOrder: isDesktop
                ? ['eventName', 'eventDateRange', 'country', 'discipline', 'gender', 'prize', 'size', 'results']
                : ['event'],
              columnVisibility: {
                event:      !isDesktop,
                eventName:  !!isDesktop,
                eventDateRange:  !!isDesktop,
                country:    !!isDesktop,
                discipline: !!isDesktop,
                gender:     !!isDesktop,
                prize:      !!isDesktop,
                size:       !!isDesktop,
                results:    !!isDesktop,
              },
            },
          }}
        />
      )}
    </div>
  );
};

export default ContestsTable;

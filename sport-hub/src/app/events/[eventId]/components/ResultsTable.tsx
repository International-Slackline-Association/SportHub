'use client';

import { createColumnHelper } from '@tanstack/react-table';
import Link from 'next/link';
import Table from '@ui/Table';
import { kebabCaseToTitleCase } from '@utils/strings';
import { Country } from '@ui/Badge';
import { ContestResult } from '@lib/relational-types';

const columnHelper = createColumnHelper<ContestResult>();
const linkClassName = 'text-link hover:text-link-hover hover:underline font-medium';

const columns = [
  columnHelper.accessor('rank', {
    header: 'Place',
    size: 48,
  }),
  columnHelper.accessor('name', {
    header: 'Athlete',
    cell: info => {
      const userId = info.row.original.id;
      let formattedName = info.getValue();
      if (formattedName.includes('-')) {
        formattedName = kebabCaseToTitleCase(formattedName);
      }

      return (
        <div className="flex flex-row items-center gap-2">
          <Country countryCode={info.row.original.country ?? ''} iconOnly height={16} width={16} />
          <div className="flex items-center gap-2">
            {userId ? (
              <Link href={`/athlete/${userId}`} className={linkClassName}>
                {formattedName}
              </Link>
            ) : (
              <>{formattedName}</>
            )}
          </div>
        </div>
      );
    },
    size: 180,
  }),
  columnHelper.accessor('isaPoints', {
    header: 'Points',
    cell: info => {
      const value = info.getValue();
      return Number.isFinite(value) ? value : '—';
    },
    size: 72,
  }),
];

const ResultsTable = ({ data }: { data: ContestResult[] }) => (
  <Table
    options={{
      columns,
      data,
      initialState: {
        sorting: [
          { id: 'rank', desc: false },
        ],
      }
    }}
  />
);

export default ResultsTable;

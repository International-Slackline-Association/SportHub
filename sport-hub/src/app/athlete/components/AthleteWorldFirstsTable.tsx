import { EmptyState } from '@slacklineinternational/onsight/react';
import { createColumnHelper } from '@tanstack/react-table';
import { WorldFirst } from '@lib/data-services';
import Table from '@ui/Table';
import {
  dateSortingFn,
  genderCellFormatter,
  linkCellFormatter,
} from 'src/app/world_records/components/cellFormatters';
import { AdminEditButton, useCanEditRecords } from 'src/app/world_records/components/AdminEditButton';

const columnHelper = createColumnHelper<WorldFirst>();
const columns = [
  columnHelper.accessor('date', {
    header: 'Date',
    enableSorting: true,
    sortingFn: dateSortingFn,
  }),
  columnHelper.accessor('trickName', {
    header: 'Trick',
  }),
  columnHelper.accessor('categoryName', {
    header: 'Category',
  }),
  columnHelper.accessor('gender', {
    header: 'Gender',
    cell: genderCellFormatter,
  }),
  columnHelper.accessor('links', {
    header: "Links",
    cell: linkCellFormatter,
  }),
  // Admins only: Edit button in its own column, outside the Links column
  columnHelper.display({
    id: 'edit',
    header: 'Admin',
    cell: ({ row }) => <AdminEditButton entry={row.original} />,
  }),
];

type AthleteWorldFirstsTableProps = {
  worldFirsts: WorldFirst[];
};

const AthleteWorldFirstsTable = ({ worldFirsts }: AthleteWorldFirstsTableProps) => {
  const canEditRecords = useCanEditRecords();
  if (worldFirsts.length === 0) {
    return <EmptyState title="No world firsts" plain>This athlete has no world firsts.</EmptyState>;
  }
  // Certificates are not listed on the public profile; hide Links when no entry has any.
  const hasLinks = worldFirsts.some(entry => entry.links.some(Boolean));
  return (
    <Table options={{ columns, data: worldFirsts, initialState: { sorting: [{ id: 'date', desc: true }], columnVisibility: { links: hasLinks, edit: canEditRecords } } }} />
  );
};

export default AthleteWorldFirstsTable;

'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { createColumnHelper } from '@tanstack/react-table';
import Table from '@ui/Table';
import { RECORD_CATEGORY_GROUPS } from '@lib/relational-types';
import type { FirstCategoryTableItem, RecordCategoryTableItem } from '@lib/relational-types';
import { categoryHref, statusLabel, RECORD_STATUS_OPTIONS } from './statusOptions';

const nameLinkClass = 'font-medium text-link hover:underline';

const recordColumnHelper = createColumnHelper<RecordCategoryTableItem>();

/** World record categories. Click a name to see, modify or delete the category. */
export function RecordCategoriesTable({ categories }: { categories: RecordCategoryTableItem[] }) {
  const columns = useMemo(() => [
    recordColumnHelper.accessor('order', { header: '#' }),
    recordColumnHelper.accessor('name', {
      header: 'Category',
      enableColumnFilter: true,
      meta: { filterVariant: 'text', filterPlaceholder: 'Search categories' },
      cell: info => (
        <div className="stack">
          <Link href={categoryHref('record', info.row.original.categoryId)} className={nameLinkClass}>{info.getValue()}</Link>
          {info.row.original.description && <span className="text-xs text-default">{info.row.original.description}</span>}
        </div>
      ),
    }),
    recordColumnHelper.accessor('group', {
      header: 'Group',
      enableColumnFilter: true,
      meta: { filterVariant: 'select', filterIncludeAll: true, filterOptions: RECORD_CATEGORY_GROUPS.map(g => ({ value: g, label: g })) },
      sortingFn: (a, b) => RECORD_CATEGORY_GROUPS.indexOf(a.original.group) - RECORD_CATEGORY_GROUPS.indexOf(b.original.group),
    }),
    recordColumnHelper.accessor('unit', {
      header: 'Unit',
      cell: info => <span className="whitespace-nowrap">{info.getValue()} · {info.row.original.direction} is better</span>,
    }),
    recordColumnHelper.accessor('status', {
      header: 'Status',
      enableColumnFilter: true,
      meta: { filterVariant: 'select', filterIncludeAll: true, filterOptions: RECORD_STATUS_OPTIONS },
      cell: info => statusLabel(info.getValue()),
    }),
  ], []);

  return (
    <Table
      options={{
        columns,
        data: categories,
        initialState: { pagination: { pageIndex: 0, pageSize: 100 } },
      }}
    />
  );
}

const firstColumnHelper = createColumnHelper<FirstCategoryTableItem>();

/** World first disciplines. Click a name to see, modify or delete the discipline. */
export function FirstCategoriesTable({ categories }: { categories: FirstCategoryTableItem[] }) {
  const columns = useMemo(() => [
    firstColumnHelper.accessor('order', { header: '#' }),
    firstColumnHelper.accessor('name', {
      header: 'Discipline',
      cell: info => (
        <div className="stack">
          <Link href={categoryHref('first', info.row.original.categoryId)} className={nameLinkClass}>{info.getValue()}</Link>
          {info.row.original.terminationRule && <span className="text-xs text-default">{info.row.original.terminationRule}</span>}
        </div>
      ),
    }),
    firstColumnHelper.accessor('status', {
      header: 'Status',
      cell: info => statusLabel(info.getValue()),
    }),
  ], []);

  return <Table options={{ columns, data: categories }} />;
}

"use client"

import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  TableOptions,
  flexRender,
  RowData,
  ColumnFiltersState,
  SortingState,
  VisibilityState,
  Header,
  PaginationState,
  Row,
} from "@tanstack/react-table";
import { useId, useMemo, useState } from "react";
import { Pagination, SelectField, Table as DataTable, type TableColumn } from "@slacklineinternational/onsight/react";
import { TableFilters } from "./TableFilters";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    filterVariant?: "text" | "select" | "date-range" | "autocomplete" | "country" | "discipline" | "contest-gender" | "contest-size" | "record-gender" | "multi-select";
    /** Explicit options for select filters. When provided, overrides data-derived options. */
    filterOptions?: { value: string; label: string }[];
    /** Custom placeholder text for text filters. */
    filterPlaceholder?: string;
    /** multi-select only: summary shown when nothing is selected. Defaults to "All". */
    filterEmptyLabel?: string;
    /** When true, includes the "All" option in select filters. */
    filterIncludeAll?: boolean;
    /** When true, renders a checkbox to filter for future dates. */
    dateFilterShowUpcomingToggle?: boolean;
    /** Optional class on the filter control (e.g. flex grow for a text filter). */
    filterClassName?: string;
    /**
     * Width of the column as CSS, such as "12rem" or "30%". Passed to the Onsight Table.
     * A length is also applied as min-width, so the column is never narrower; the table scrolls instead.
     * A percentage is only a preference, because browsers ignore a percentage min-width on table cells.
     * Not TanStack's `size`, which this table uses (size: 0) to hide filter-only columns.
     */
    width?: string;
  }
}

export type RowClassContext<TData> = {
  row: Row<TData>;
  index: number;
  rows: Row<TData>[];
  allRows: Row<TData>[];
  globalIndex: number;
};

type TableProps<TData,> = {
  extraFilters?: React.ReactNode;
  options: Partial<TableOptions<TData>>;
  /** Visible caption. Leave empty to name the table for screen readers only. */
  title?: string;
  /** Accessible name when there is no visible title. */
  label?: string;
  /** Class for each body row, with the row's neighbours for grouping. */
  rowClassName?: (context: RowClassContext<TData>) => string | undefined;
};

const PAGE_SIZES = [10, 50, 100, 1000];

const Table = <TData,>({ extraFilters, options, title, label = "Table", rowClassName }: TableProps<TData>) => {
  const pageSizeId = useId();
  // Scopes the column min-width rules to this table.
  const tableClass = `table-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>(
    options?.initialState?.columnFilters ?? []
  );
  const [sorting, setSorting] = useState<SortingState>(options?.initialState?.sorting ?? []);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: options?.initialState?.pagination?.pageIndex ?? 0,
    pageSize: options?.initialState?.pagination?.pageSize ?? 10,
  });

  // Automatically hide columns declared with size: 0 (used for filter-only columns)
  const autoColumnVisibility = useMemo<VisibilityState>(() => {
    const hidden: VisibilityState = {};
    for (const col of options?.columns ?? []) {
      if (col.size === 0) {
        const id =
          (col as { id?: string }).id ??
          (col as { accessorKey?: unknown }).accessorKey as string | undefined;
        if (id) hidden[id] = false;
      }
    }
    return { ...hidden, ...options?.initialState?.columnVisibility };
  }, [options?.columns, options?.initialState?.columnVisibility]);

  const table = useReactTable({
    defaultColumn: {
      enableColumnFilter: false,
      // Empty values show a dash
      cell: info => {
        const value = info.renderValue();
        return value === null || value === undefined || value === '' ? '—' : String(value);
      },
      size: undefined,
    },
    state: {
      columnFilters,
      sorting,
      pagination,
      columnVisibility: autoColumnVisibility,
      ...(options?.initialState?.columnOrder && { columnOrder: options.initialState.columnOrder }),
    },
    ...options,
    columns: options?.columns || [],
    data: options?.data || [],
    onColumnFiltersChange: (updater) => {
      setColumnFilters(updater);
      setPagination((current) => ({ ...current, pageIndex: 0 }));
    },
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  const visibleRows = table.getRowModel().rows;
  const allRows = table.getPrePaginationRowModel().rows;
  const headers = table.getHeaderGroups().at(-1)?.headers ?? [];
  const headerByColumn = new Map<string, Header<TData, unknown>>(headers.map((header) => [header.column.id, header]));
  const pageIndex = pagination.pageIndex;
  const pageSize = pagination.pageSize;
  const total = table.getFilteredRowModel().rows.length;
  const from = total === 0 ? 0 : Math.min(pageIndex * pageSize + 1, total);
  const to = Math.min((pageIndex + 1) * pageSize, total);
  const pageSizes = PAGE_SIZES.includes(pageSize) ? PAGE_SIZES : [...PAGE_SIZES, pageSize].sort((a, b) => a - b);
  const columns: TableColumn<TData>[] = table.getVisibleLeafColumns().map((column, index) => {
    const header = headerByColumn.get(column.id);
    return {
      key: column.id,
      header: header && !header.isPlaceholder
        ? flexRender(header.column.columnDef.header, header.getContext())
        : null,
      sortable: column.getCanSort(),
      rowHeader: index === 0,
      width: column.columnDef.meta?.width,
      render: (_row: TData, rowIndex: number) => {
        const cell = visibleRows[rowIndex]?.getVisibleCells().find((item) => item.column.id === column.id);
        return cell ? flexRender(cell.column.columnDef.cell, cell.getContext()) : null;
      },
    };
  });
  // Auto table layout ignores `width` once the content is wider than the container, and the Onsight
  // Table has no per-column style hook, so add the min-width with a rule on the header cell.
  const minWidthRules = columns
    .map(({ width }, index) => width && !width.includes("%")
      ? `.${tableClass} > thead > tr > :nth-child(${index + 1}) { min-width: ${width}; }`
      : "")
    .join("");
  const sort = sorting[0] ? { key: sorting[0].id, direction: sorting[0].desc ? "descending" as const : "ascending" as const } : undefined;
  const onSortChange = (next: { key: string; direction: "ascending" | "descending" }) => {
    table.setSorting([{ id: next.key, desc: next.direction === "descending" }]);
  };
  const rows = visibleRows.map((row) => row.original);

  return (
    <div className="w-full min-w-0 flex flex-col gap-4">
      <TableFilters extraFilters={extraFilters} table={table} label={title ? `Filter ${title}` : "Filter the table"} />
      {minWidthRules && <style>{minWidthRules}</style>}
      <DataTable
        className={tableClass}
        aria-label={title ? undefined : label}
        caption={title}
        columns={columns}
        onSortChange={onSortChange}
        rowClassName={rowClassName && ((_row: TData, index: number) => {
          const row = visibleRows[index];
          if (!row) return undefined;
          const globalIndex = allRows.findIndex((item) => item.id === row.id);
          return rowClassName({ row, index, rows: visibleRows, allRows, globalIndex });
        })}
        rowKey={(_row, index) => visibleRows[index]?.id ?? index}
        rows={rows}
        sort={sort}
        stickyFirst
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="isa-help m-0">
          Showing {from} to {to} of {total}
        </p>
        <SelectField
          id={pageSizeId}
          inline
          label="Rows per page"
          value={String(pageSize)}
          onChange={(event) => table.setPageSize(Number(event.target.value))}
        >
          {pageSizes.map((size) => (
            <option key={size} value={size}>{size}</option>
          ))}
        </SelectField>
        <Pagination
          onPageChange={(page) => table.setPageIndex(page - 1)}
          page={pageIndex + 1}
          pageCount={table.getPageCount()}
        />
      </div>
    </div>
  );
};

export default Table;

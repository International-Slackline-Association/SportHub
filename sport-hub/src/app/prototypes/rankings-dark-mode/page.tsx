"use client";

// Throwaway prototype: see README.md.
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { createColumnHelper } from '@tanstack/react-table';
import { SelectField } from '@slacklineinternational/onsight/react';
import PageLayout from '@ui/PageLayout';
import Table from '@ui/Table';
import { CountryFlag } from '@ui/CountryFlag';
import { DisciplineDropdown, RankingsGenderDropdown } from '@ui/Form';
import { Gender } from '@ui/Badge';
import { DISCIPLINE_DATA } from '@utils/consts';
import { useClientMediaQuery } from '@utils/useClientMediaQuery';
import { rows, type Row } from './mocks';

const linkClassName = 'text-link hover:text-link-hover hover:underline font-medium';
const speedHighline = String(DISCIPLINE_DATA.SPEED_HIGHLINE.enumValue);
const column = createColumnHelper<Row>();

const columns = [
  column.accessor('rank', { header: 'Rank', enableSorting: false }),
  column.accessor('name', {
    header: 'Name',
    enableSorting: false,
    cell: info => <Link className={linkClassName} href="#">{info.getValue()}</Link>,
    meta: { filterVariant: 'text', filterPlaceholder: 'Enter athlete name' },
  }),
  column.accessor('age', { header: 'Age', enableSorting: false, enableColumnFilter: false }),
  column.display({ id: 'gender', header: 'Gender', cell: () => <Gender value="MEN" /> }),
  column.accessor('country', {
    header: 'Country',
    enableSorting: false,
    enableColumnFilter: false,
    cell: info => <CountryFlag country={info.getValue()} />,
  }),
  column.accessor('points', {
    header: 'Points',
    enableSorting: false,
    enableColumnFilter: false,
    cell: info => (
      <div>
        {info.getValue()}{' '}
        <span className="text-sm italic text-muted">
          (<Link className={linkClassName} href="#">{info.row.original.top[0]}</Link>
          {' + '}
          <Link className={linkClassName} href="#">{info.row.original.top[1]}</Link>)
        </span>
      </div>
    ),
  }),
];

const Prototype = () => {
  const theme = useSearchParams().get('theme') === 'light' ? 'light' : 'dark';
  const { isDesktop } = useClientMediaQuery();
  const [discipline, setDiscipline] = useState(speedHighline);
  const [gender, setGender] = useState('MEN');

  // Onsight themes by data-theme on <html>. Restore it when leaving the page.
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.getAttribute('data-theme');
    root.setAttribute('data-theme', theme);
    return () => {
      if (previous === null) root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', previous);
    };
  }, [theme]);

  const data = discipline === speedHighline && gender === 'MEN' ? rows : [];

  return (
    <PageLayout title="Rankings" description="Prototype with invented data. Only Men, Speed Highline has rows.">
      <section className="w-full min-w-0">
        <Table
          key={isDesktop ? 'desktop' : 'phone'}
          extraFilters={
            <>
              <SelectField id="proto-season" label="Season" defaultValue="LAST_3_YEARS">
                <option value="LAST_3_YEARS">Last 3 Years</option>
              </SelectField>
              <DisciplineDropdown id="proto-discipline" initialValue={speedHighline} onChange={setDiscipline} />
              <RankingsGenderDropdown id="proto-gender" initialValue="MEN" onChange={setGender} />
            </>
          }
          options={{
            columns,
            data,
            initialState: {
              columnVisibility: { age: !!isDesktop, gender: !!isDesktop, country: !!isDesktop },
              pagination: { pageSize: 50 },
            },
          }}
        />
      </section>
    </PageLayout>
  );
};

export default function Page() {
  return (
    <Suspense>
      <Prototype />
    </Suspense>
  );
}

'use client';

import Link from 'next/link';
import type { ComponentProps } from 'react';
import { Card, CardGrid } from '@ui/Card';
import { AgeCategory, Gender } from '@ui/Badge';
import ContestSize from '@ui/Badge/ContestSize';
import { DISCIPLINE_DATA, MAP_DISCIPLINE_ENUM_TO_NAME } from '@utils/consts';
import { ContestRecord } from '@lib/relational-types';
import styles from './ContestCards.module.css';

/**
 * Every contest is already on the page, so a plain click only changes the address.
 * Opening in a new tab, sharing and the back button work as with any link.
 */
const ContestLink = ({ href, ...props }: Omit<ComponentProps<typeof Link>, 'href'> & { href: string }) => (
  <Link
    {...props}
    href={href}
    prefetch={false}
    onNavigate={(event) => {
      event.preventDefault();
      if (props['aria-current']) return;
      window.history.pushState(null, '', href);
    }}
  />
);

const getDisciplineKey = (discipline: string) =>
  Number.isInteger(Number(discipline))
    ? MAP_DISCIPLINE_ENUM_TO_NAME[Number(discipline)]
    : (discipline as Discipline);

type ContestCardProps = {
  contest: ContestRecord;
  selected: boolean;
};

const ContestCard = ({ contest, selected }: ContestCardProps) => {
  const { ageCategory, contestId, contestSize, discipline, gender } = contest;
  const { name = 'Contest', Icon } = DISCIPLINE_DATA[getDisciplineKey(discipline)] ?? {};

  const age = ageCategory && <AgeCategory variant={ageCategory as AgeCategory} />;
  const series = <ContestSize showIcon={false} showLogo={false} value={contestSize as ContestType} />;

  return (
    <Card
      size="small"
      titleAs="h3"
      selected={selected}
      href={`?contest=${encodeURIComponent(contestId)}`}
      linkAs={ContestLink}
      media={Icon && <Icon height={32} width={32} />}
      mediaFit="natural"
      title={
        <>
          {name}
          {/* Several contests can share a discipline, so the link names the rest too. */}
          <span className="isa-visually-hidden">
            {' '}<Gender showIcon={false} value={gender as ContestGender} /> {age} {series}
          </span>
        </>
      }
    >
      <div aria-hidden="true" className={styles.details}>
        <div className={styles.group}>
          <Gender value={gender as ContestGender} />
          {age}
        </div>
        {series}
      </div>
    </Card>
  );
};

type ContestCardsProps = {
  contests: ContestRecord[];
  selectedContest: ContestRecord;
};

export const ContestCards = ({ contests, selectedContest }: ContestCardsProps) => (
  <CardGrid size="small" aria-label="Contests">
    {contests.map((contest, index) => (
      <ContestCard
        key={`${contest.contestId}-${index}`}
        contest={contest}
        selected={contest === selectedContest}
      />
    ))}
  </CardGrid>
);

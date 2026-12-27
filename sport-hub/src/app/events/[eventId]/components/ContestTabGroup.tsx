'use client';

import ContestSize from '@ui/Badge/ContestSize';
import { Tabs, type TabsProps } from '@slacklineinternational/onsight/react';
import { DISCIPLINE_DATA, MAP_DISCIPLINE_ENUM_TO_NAME } from '@utils/consts';
import { ContestRecord } from '@lib/relational-types';
import { AgeCategory, Gender } from '@ui/Badge';
import { cn } from '@utils/cn';
import styles from './ContestTabGroup.module.css';

export const ContestTabGroup = ({ className, contests, ...tabsProps }: Omit<TabsProps, "tabs"> & { contests: ContestRecord[]; }) => {
  return (
    <Tabs
      aria-label="Contests"
      variant="pill"
      {...tabsProps}
      className={cn(styles.cards, className)}
      tabs={contests.map(({ ageCategory, contestSize, discipline, gender }: ContestRecord, idx) => {
        
        let disciplineKey: Discipline ;
        if (Number.isInteger(Number(discipline))) {
          disciplineKey = MAP_DISCIPLINE_ENUM_TO_NAME[Number(discipline)];
        } else {
          disciplineKey = discipline as Discipline;
        }
        
        const { name: disciplineName = "", Icon } = DISCIPLINE_DATA[disciplineKey] ?? {};

        return {
          id: String(idx),
          label: (
            <span className={styles.card}>
              <span className={styles.discipline}>
                {Icon && <Icon height={32} width={32} />}
                {disciplineName}
              </span>
              <span className={styles.details}>
                <span className={styles.group}>
                  <Gender value={(gender || "") as ContestGender} />
                  <AgeCategory variant={(ageCategory || "") as AgeCategory} />
                </span>
                <ContestSize showIcon={false} showLogo={false} value={contestSize as ContestType} />
              </span>
            </span>
          ),
        };
      })}
    />
  );
};

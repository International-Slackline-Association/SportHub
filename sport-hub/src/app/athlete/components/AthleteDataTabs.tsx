"use client";

import { useState } from 'react';
import type { ContestRecord, EventMetadataRecord } from '@lib/relational-types';
import type { AthleteContest, WorldRecord, WorldFirst } from '@lib/data-services';
import { EmptyState, Tabs } from '@slacklineinternational/onsight/react';
import AthleteContestsTable from './AthleteContestsTable';
import AthleteWorldRecordsTable from './AthleteWorldRecordsTable';
import AthleteWorldFirstsTable from './AthleteWorldFirstsTable';
import AthleteJudgedContestsTable from './AthleteJudgedContestsTable';
import AthleteOrganizedEventsTable from './AthleteOrganizedEventsTable';

interface Props {
  userId: string;
  contests?: AthleteContest[];
  worldRecords?: WorldRecord[];
  worldFirsts?: WorldFirst[];
  judgedContests?: ContestRecord[];
  organizedEvents?: EventMetadataRecord[];
}

export default function AthleteDataTabs({
  userId,
  contests,
  worldRecords,
  worldFirsts,
  judgedContests,
  organizedEvents,
}: Props) {
  const [selectedTab, setSelectedTab] = useState<string>();

  const tabs = [];

  if (contests && contests.length > 0) {
    tabs.push({ id: 'contests', label: 'Contests' });
  }
  if (worldRecords && worldRecords.length > 0) {
    tabs.push({ id: 'records', label: 'World Records' });
  }
  if (worldFirsts && worldFirsts.length > 0) {
    tabs.push({ id: 'firsts', label: 'World Firsts' });
  }
  if (judgedContests && judgedContests.length > 0) {
    tabs.push({ id: 'judging', label: 'Judging' });
  }
  if (organizedEvents && organizedEvents.length > 0) {
    tabs.push({ id: 'organizing', label: 'Organizing' });
  }

  // Tabs without data are hidden, so open the first one that is shown
  const activeTab = selectedTab ?? tabs[0]?.id;

  if (!activeTab) {
    return <EmptyState title="No results" plain>This athlete has no recorded results.</EmptyState>;
  }

  return (
    <>
      <div className="mb-6">
        <Tabs
          aria-label="Athlete results"
          onChange={setSelectedTab}
          tabs={tabs}
          value={activeTab}
          variant="pill"
        />
      </div>
      {activeTab === 'contests' && (
        <AthleteContestsTable contests={contests || []} />
      )}
      {activeTab === 'records' && (
        <AthleteWorldRecordsTable worldRecords={worldRecords || []} />
      )}
      {activeTab === 'firsts' && (
        <AthleteWorldFirstsTable worldFirsts={worldFirsts || []} />
      )}
      {activeTab === 'judging' && (
        <AthleteJudgedContestsTable userId={userId} judgedContests={judgedContests || []} />
      )}
      {activeTab === 'organizing' && (
        <AthleteOrganizedEventsTable userId={userId} organizedEvents={organizedEvents || []} />
      )}
    </>
  );
}
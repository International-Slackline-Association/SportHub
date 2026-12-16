'use client';

import { FieldArray, getIn, useFormikContext } from 'formik';
import { EventSubmissionFormValues, initialContestValues } from '../../types';
import sharedStyles from '../styles.module.css';
import { Button, Tabs } from '@slacklineinternational/onsight/react';
import { useState } from 'react';
import ContestForm from './ContestForm';
import { cn } from '@utils/cn';
import { snakeCaseToTitleCase } from '@utils/strings';
import { generateContestId } from '@lib/event-contest-service';
import { ageCategoryOptions, contestSizeOptions, disciplineOptions, eventGenderOptions, judgingSystemOptions } from '@ui/Form/commonOptions';

const randomOption = (options: Option[]) => options[Math.floor(Math.random() * options.length)].value;

const DEBUG_randomContest = () => ({
  contestId: generateContestId(),
  gender: randomOption(eventGenderOptions),
  discipline: randomOption(disciplineOptions),
  judgingSystem: randomOption(judgingSystemOptions),
  ageCategory: randomOption(ageCategoryOptions),
  totalPrizeValue: 1,
  contestSize: randomOption(contestSizeOptions),
  startDate: '2030-01-01',
  endDate: '2030-02-02',
  judges: [
    { userId: 'SportHubID:zh2o2o5x', name: 'Dylan Furlong' }
  ],
  results: [
    { 
      rank: 1, 
      id: 'SportHubID:3vb2qt9x', 
      name: 'Muhammad Martinez',
      isaPoints: 1,
      isPending: false,
    }
  ]
});

export const getContestNameFromForm = (formValues: EventSubmissionFormValues, contestIdx: number) => {
  const contestKey = `contests[${contestIdx}]`;
  const displayDiscipline = snakeCaseToTitleCase(getIn(formValues, `${contestKey}.discipline`));
  const displayContestSize = snakeCaseToTitleCase(getIn(formValues, `${contestKey}.contestSize`));
  const displayGender = snakeCaseToTitleCase(getIn(formValues, `${contestKey}.gender`));
  const displayName = formValues.event.eventName || `Contest ${contestIdx + 1}`;
  return `${displayName} ${displayGender} ${displayDiscipline} ${displayContestSize}`.trim();
};

type Props = {
  showContestActions?: boolean;
  showGeneralInfoTab?: boolean;
}

export default function TabbedContestForms({
  showContestActions = true,
  showGeneralInfoTab = true,
}: Props) {
  
  const { errors, touched, values, validateField } = useFormikContext<EventSubmissionFormValues>();
  const { contests } = values;
  const [activeContestIdx, setActiveContestIdx] = useState((contests?.length || 0) - 1);

  const tabs = contests.map((_, idx) => ({
    id: String(idx), label: getContestNameFromForm(values, idx),
  }));

  const contestErrors = getIn(errors, "contests") || {};
  const contestHasErrors = Object.keys(contestErrors).length > 0;

  const isDevMode = process.env.NODE_ENV === 'development';

  return (
    <div>
      <FieldArray name="contests">
        {({ push, remove }) => {
          const contestKey = `contests[${activeContestIdx}]`;

          const createNewContest = () => {
            push({
              ...initialContestValues,
              contestId: generateContestId(),
              // Most contests run on the event's days; the organizer can still change them.
              startDate: values.event.startDate,
              endDate: values.event.endDate,
            });
            setActiveContestIdx(activeContestIdx + 1);
          };

          const duplicateCurrentContest = () => {
            const current = contests[activeContestIdx];
            push(JSON.parse(JSON.stringify(current)));
            setActiveContestIdx(contests.length);
          };

          const handleClickAddContest = async () => {
            if (contests.length <= 0) {
              createNewContest();
              return;
            }

            const currentContestErrors = await validateField(contestKey);

            if (!currentContestErrors) {
              createNewContest();
            } else {
              alert("Please fix errors in the current contest form before adding a new contest.");
            }
          };

          const handleClickAutofillContest = () => {
            push(DEBUG_randomContest());
            setActiveContestIdx(activeContestIdx + 1);
          }

          return (
            <>
              <div className={cn(tabs.length === 0 && sharedStyles.sectionContent, "cluster", "justify-between", "items-center")}>
                {tabs.length === 0 && (
                  <div>
                    No contests. Click &quot;Add Contest&quot; to create one.
                  </div>
                )}
                <Tabs
                  aria-label="Contests"
                  onChange={(newTabId) => setActiveContestIdx(Number(newTabId))}
                  tabs={tabs}
                  value={String(activeContestIdx)}
                  variant="pill"
                />
                {showContestActions && (<Button
                  disabled={contests.length > 0 && contestHasErrors}
                  onClick={handleClickAddContest}
                  type="button"
                  variant="secondary"
                >
                  Add Contest
                </Button>)}

                {isDevMode && showContestActions && (<Button
                  onClick={handleClickAutofillContest}
                  type="button"
                  variant="ghost"
                >
                  Autofill Contest
                </Button>)}
              </div>
              {contests.length > 0 && (
                <ContestForm
                  contestIdx={activeContestIdx}
                  showContestActions={showContestActions}
                  showGeneralInfoTab={showGeneralInfoTab}
                  onDuplicate={duplicateCurrentContest}
                  onRemove={() => {
                    remove(activeContestIdx);
                    setActiveContestIdx(activeContestIdx - 1);
                  }}
                />
              )}
            </>
          );
        }}
      </FieldArray>

      {/* Debug info - remove in production */}
      {isDevMode && (
        <details className={sharedStyles.debugInfo}>
          <summary>Contest Form State (Debug)</summary>
          <pre>contests = {JSON.stringify(contests, null, 2)}</pre>
          <pre>errors = {JSON.stringify(errors.contests, null, 2)}</pre>
          <pre>touched = {JSON.stringify(touched.contests, null, 2)}</pre>
        </details>
      )}
    </div>
  );
}

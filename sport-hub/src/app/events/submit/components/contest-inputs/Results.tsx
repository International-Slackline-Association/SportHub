'use client';

import { FieldArray, getIn, useFormikContext } from 'formik';
import { useSession } from 'next-auth/react';
import { cn } from '@utils/cn';
import { Button } from '@slacklineinternational/onsight/react';
import { TrashIcon } from '@ui/Icons';
import UserAutocomplete from '@ui/UserAutocomplete';
import { EventSubmissionFormValues } from '../../types';
import { FormikNumberField, FormikTextField } from '@ui/Form';
import NewAthlete from '@ui/NewAthlete';
import { calculatePointsForRank } from '@utils/points';
import { roleHasPermission } from 'src/types/rbac';
import { ContestResult } from '@lib/relational-types';

type Props = {
  contestKey: string;
  results: ContestResult[];
}

type AthleteListItemProps = {
  athleteFormKey: string,
  contestKey: string,
  isNewUser?: boolean,
  onDelete: () => void,
};

const AthleteListItem = ({
  athleteFormKey,
  contestKey,
  onDelete
}: AthleteListItemProps) => {
  const { values, setFieldValue } = useFormikContext<EventSubmissionFormValues>();
  const { data: session } = useSession();
  const isAdmin = roleHasPermission(session?.user?.roles, 'events:edit');
  const formValueUserId = getIn(values, `${athleteFormKey}.id`);
  const currentResults = getIn(values, `${contestKey}.results`) as ContestResult[] | undefined;
  const currentNumContestants = Array.isArray(currentResults) ? currentResults.length : 0;

  return (
    <div className="flex flex-col gap-4 md:grid md:grid-cols-12 md:items-end">
      <FormikNumberField
        className="md:col-span-1"
        id={`${athleteFormKey}.rank`}
        label="Rank"
        min={1}
        name={`${athleteFormKey}.rank`}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
          const rank = Number(e.target.value);
          const contestSize = getIn(values, `${contestKey}.contestSize`);
          const points = calculatePointsForRank(rank, contestSize, currentNumContestants || 1);
          setFieldValue(`${athleteFormKey}.isaPoints`, points);
          setFieldValue(`${athleteFormKey}.rank`, rank);
        }}
      />
      <div className="md:col-span-4">
        <UserAutocomplete formKey={athleteFormKey} readOnlyIfSet={!!formValueUserId} />
      </div>
      <FormikNumberField
        className="md:col-span-2"
        id={`${athleteFormKey}.isaPoints`}
        label="Points"
        min={1}
        name={`${athleteFormKey}.isaPoints`}
        readOnly={!isAdmin}
        tooltip={isAdmin ? undefined : 'Calculated from rank, contest size and number of athletes'}
      />
      <FormikTextField
        className="md:col-span-4"
        id={`${athleteFormKey}.stats`}
        label="Stats"
        name={`${athleteFormKey}.stats`}
        tooltip="Data relevant to placement. Varies by discipline e.g. line length, time, etc."
      />
      <Button
        className="self-end md:col-span-1 h-fit"
        onClick={onDelete}
        type="button"
        variant="danger-secondary"
      >
        <TrashIcon/>
      </Button>
      {!formValueUserId && (
        <div className="empty:hidden md:col-span-12">
          <NewAthlete formKey={athleteFormKey} typedName={getIn(values, `${athleteFormKey}.name`) ?? ''} />
        </div>
      )}
    </div>
  );
};

const recalculatePointsForAllAthletes = (results: ContestResult[], contestSize: ContestType) => {
  if (!contestSize) return results;
  
  const recalculatedResults = results.map((r) => {
    if (r.rank && r.rank > 0) {
      return { ...r, isaPoints: calculatePointsForRank(r.rank, contestSize, results.length) };
    }
    return r;
  });

  return recalculatedResults;
};

export const Results = ({ contestKey, results }: Props) => {
  const { setFieldTouched, setFieldValue, values } = useFormikContext<EventSubmissionFormValues>();
  const contestSize = getIn(values, `${contestKey}.contestSize`);

  return (
    <>
      <h4>Results</h4>
      <FieldArray name={`${contestKey}.results`}>
        {({ push, remove }) => (
          <div className={cn("stack", "gap-4")}>
            {!results.length && (
              <div>No results added yet.</div>
            )}
            <ol>
              {results.map((entry, idx) => (
                <AthleteListItem
                  athleteFormKey={`${contestKey}.results[${idx}]`}
                  contestKey={contestKey}
                  key={`${entry.id}-${idx}`}
                  onDelete={() => {
                    // Recalculate index because item may have been re-ordered
                    const currentIdx = results.findIndex((r) => r.id === entry.id);
                    remove(currentIdx);
                    if (currentIdx === -1) return;
                    // Build new results array with the item removed
                    const newResults = [...results.slice(0, currentIdx), ...results.slice(currentIdx + 1)];
                    // Recalculate points for all athletes based on the new number of participants
                    const recalculatedResults = recalculatePointsForAllAthletes(newResults, contestSize);
                    
                    setFieldValue(`${contestKey}.results`, recalculatedResults, true);
                    setFieldTouched(`${contestKey}.results`, true, false);
                  }}
                />
              ))}
            </ol>
            <div className="flex flex-row justify-start gap-4">
              <Button
                type="button"
                onClick={() => {
                  let rank;
                  const ranksSet = new Set(results.map(r => r.rank));
                  const hasNoSharedRanks = ranksSet.size === results.length;
                  if (hasNoSharedRanks) {
                    // If no shared ranks, assign next rank
                    rank = results.length + 1;
                  } else {
                    // If there are shared ranks, leave rank 0 for manual entry
                    rank = 0;
                  }

                  const newAthlete: ContestResult = {
                    id: "",
                    name: "",
                    isaPoints: 0,
                    stats: "",
                    rank,
                    isPending: false,
                  };

                  push(newAthlete);

                  // create new results array with the new athlete appended
                  const newResults = [...results, newAthlete];
                  const recalculatedResults = recalculatePointsForAllAthletes(newResults, contestSize);

                  setFieldValue(`${contestKey}.results`, recalculatedResults, true);

                  setFieldTouched(`${contestKey}.results`, true, false);
                }}
                variant="secondary"
              >
                Add Athlete
              </Button>
              {results.length > 1 && (
                <>
                  <Button
                    type="button"
                    onClick={() => {
                      const sortedResults = [...results].sort((a, b) => (a.rank || 0) - (b.rank || 0));
                      setFieldValue(`${contestKey}.results`,  sortedResults, true);
                      setFieldTouched(`${contestKey}.results`, true, false);
                    }}
                    variant="secondary"
                    >
                    Sort by rank
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </FieldArray>
    </>
  )
};

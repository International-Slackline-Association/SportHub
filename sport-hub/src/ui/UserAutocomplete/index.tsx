'use client';
import { Alert, Badge } from '@slacklineinternational/onsight/react';

import { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getIn, useFormikContext } from 'formik';
import FormikAutocomplete, { FormikAutocompleteProps } from '@ui/Form/FormikAutocomplete';
import { UserProfileRecord } from '@lib/relational-types';
import { searchIncludes } from '@utils/strings';

const createUserLabel = (user: UserProfileRecord) =>
  `${user.name ?? ''} ${user.surname ?? ''} | ${user.userId}`.trim();

type Props = {
  /** Formik path of an object holding the selected user's `id` (`userId` for judges) and `name`. */
  formKey: string;
  label?: string;
  required?: boolean;
  onSelectOption?: (option: Option) => void;
  readOnlyIfSet?: boolean
  isJudge?: boolean;
};

export default function UserAutocomplete<TFormValues>({
  formKey,
  readOnlyIfSet,
  isJudge = false,
  label = 'Name',
  required = true,
  ...autocompleteProps
}: Props) {
  const { setFieldTouched, setFieldValue, values } = useFormikContext<TFormValues>();
  const formKeyName = `${formKey}.name`;
  const formikValueUserId = getIn(values, `${formKey}.${isJudge ? 'userId' : 'id'}`);
  const currentFormValueUserName: string = getIn(values, formKeyName) ?? ''; // safe access
  const [debouncedUserName, setDebouncedUserName] = useState(currentFormValueUserName);

  // simple debounce
  useEffect(() => {
    const t = setTimeout(() => setDebouncedUserName(currentFormValueUserName), 300);
    return () => clearTimeout(t);
  }, [currentFormValueUserName]);

  const isReadOnly = Boolean(readOnlyIfSet && formikValueUserId);
  const isSearching = !isReadOnly && debouncedUserName.length >= 3;

  const { data: allUsers, isLoading, isError } = useQuery({
    queryKey: ['users', formKey],
    queryFn: async () => (await fetch('/api/users')).json(),
    // Enable only when user has typed at least 3 chars and not in read-only mode
    enabled: isSearching,
    // Cache for 1 hour, consider data fresh for 10 minutes
    gcTime: 60 * 60 * 1000,
    staleTime: 10 * 60 * 1000,
    // Avoid automatic refetches since this component is used many times in a form
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
  });

  // Memoize filtering so it only re-runs when the shared data or this instance's
  // search term changes — not on every Formik re-render of sibling rows.
  const users = useMemo(
    () => allUsers?.filter((user: UserProfileRecord) =>
      searchIncludes(createUserLabel(user), debouncedUserName)
    ),
    [allUsers, debouncedUserName]
  );

  const userOptions = users?.map(({ name, surname, userId }: UserProfileRecord) => {
    const displayName = [name, surname].filter(Boolean).join(' ') || userId;
    return { label: `${displayName} | ${userId}`, value: userId };
  }) || [];

  const currentUser = users?.find((user: UserProfileRecord) => user.userId === formikValueUserId);
  const isUnknownUser = formikValueUserId == "" && currentFormValueUserName != "";
  const isPendingUser = !currentUser && currentFormValueUserName != "";

  let caption = "";
  if (isUnknownUser) {
    caption = "Unknown user";
  } else if (formikValueUserId) {
    caption = `UserID: ${formikValueUserId}`;
  }

  // When readOnlyIfSet and the entry already has an id, show a profile link — no query needed
  if (isReadOnly) {
    return (
      <div className="stack gap-1">
        <span className="isa-label">Name</span>
        {isPendingUser ? (
          <span className="isa-input min-w-32 bg-subtle">
            {currentFormValueUserName} <Badge>New</Badge>
          </span>
        ) : (
          <a
            href={`/athlete/${formikValueUserId}`}
            className="isa-input min-w-32 bg-subtle text-link underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            {currentFormValueUserName || formikValueUserId}
          </a>
        )}
      </div>
    );
  }

  if (isError) {
    return <Alert variant="danger">Error loading users for autocomplete.</Alert>;
  }

  return (
    <FormikAutocomplete
      caption={caption}
      id={formKeyName}
      name={formKeyName}
      // Instances with the same formKey share one query; only the one being typed in shows the spinner
      isLoading={isLoading && isSearching}
      hideErrorMessage
      getDisplayValue={(value: unknown) => {
        if (typeof value === 'string' && value.trim().length > 0) {
          return value;
        }
        if (currentUser) {
          return createUserLabel(currentUser);
        }
        return typeof value === 'string' ? value : '';
      }}
      label={label}
      mapOptionToValue={(o) => o.label}
      options={userOptions}
      onSelectOption={(option: Option) => {
        const formValue = getIn(values, formKey) || {};
        const displayName = option.label.split('|')[0].trim();
        const id = option.value;

        const athletePayload = typeof formValue === 'string'
          ? { id, name: displayName }
          : { ...formValue, id, name: displayName };

        setFieldValue(formKey, athletePayload);
        setFieldTouched(formKey, true, false);
      }}
      placeholder="Search by name or user ID (min 3 chars)"
      required={required}
      {...autocompleteProps}
    />
  );
}
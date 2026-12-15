'use client';
import { Alert } from '@slacklineinternational/onsight/react';

import { useState } from 'react';
import { getIn, useFormikContext } from 'formik';
import {
  FormikTextField,
  FormikSelectField,
  countryCodeOptions,
} from '@ui/Form';
import { EventSubmissionFormValues } from '../../types';
import { cn } from '@utils/cn';
import sharedStyles from '../styles.module.css';
import styles from '../styles.module.css'
import { ChevronIcon } from '@ui/Icons';
import EventAutocomplete from './EventAutocomplete';
import YouTubePreviewTextField from './YouTubePreviewTextField'
import FileInputField from './FileInputField';
import { LinkFieldArray } from '@ui/Form';
import UserAutocomplete from '@ui/UserAutocomplete';

interface CollapsibleSectionProps {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}

const CollapsibleSection = ({
  defaultOpen = true,
  children,
  title,
}: CollapsibleSectionProps) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <section>
      <button
        aria-expanded={isOpen}
        className={cn(sharedStyles.sectionHeader, "cluster", "align-center")}
        onClick={() => setIsOpen(!isOpen)}
        type="button"
      >
          <h3>{title}</h3>
          <ChevronIcon color="dark" direction={isOpen ? "up" : "down"} />
      </button>
      <div
        className={cn(
          sharedStyles.sectionContent,
          isOpen ? styles.accordionOpen : styles.accordionClose
        )}
      >
        {children}
      </div>
    </section>
  );
};

export default function EventForm({ canEditOrganizer = false }: { canEditOrganizer?: boolean }) {
  const { errors, touched, values } = useFormikContext<EventSubmissionFormValues>();
  // Only once a field with an error was touched, so typing the first field doesn't flag the empty rest
  const isError = Object.keys(errors.event || {}).some((key) => getIn(touched, `event.${key}`));

  return (
    <div className={styles.eventForm}>
      {isError && (
        <Alert variant="danger">
          Event form has errors, please review.
        </Alert>
      )}
      <section>
        <div className={cn(sharedStyles.formGrid, sharedStyles.sectionContent)}>
          <FileInputField />
          <YouTubePreviewTextField />
        </div>
      </section>
      <CollapsibleSection title="General Information" defaultOpen>
        <div className={sharedStyles.formGrid}>
          <EventAutocomplete />
          {canEditOrganizer && <UserAutocomplete formKey="event.organizer" label="Organizer" />}
          <FormikTextField
            id="event.website"
            label="Event Website"
            name="event.website"
            placeholder="https://example.com"
            type="url"
          />
          <FormikTextField
            id="event.city"
            label="City"
            name="event.city"
            placeholder="Enter city"
            required
          />
          <FormikSelectField
            id="event.country"
            label="Country"
            name="event.country"
            options={countryCodeOptions}
            placeholder="Select country"
            required
          />
          <FormikTextField
            id="event.startDate"
            label="Start Date"
            name="event.startDate"
            placeholder="YYYY-MM-DD"
            type="date"
            required
            max={values.event.endDate || undefined}
          />
          <FormikTextField
            id="event.endDate"
            label="End Date"
            name="event.endDate"
            placeholder="YYYY-MM-DD"
            type="date"
            required
            min={values.event.startDate || undefined}
          />
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Links" defaultOpen>
        <LinkFieldArray formKey="event.links" />
      </CollapsibleSection>

      {/* Debug info - remove in production */}
      {process.env.NODE_ENV === 'development' && (
        <>
          <details className={sharedStyles.debugInfo}>
            <summary>Form State (Debug)</summary>
            <pre>values.event = {JSON.stringify(values.event, null, 2)}</pre>
            <pre>errors.event = {JSON.stringify(errors.event, null, 2)}</pre>
          </details>
        </>
      )}
    </div>
  );
}

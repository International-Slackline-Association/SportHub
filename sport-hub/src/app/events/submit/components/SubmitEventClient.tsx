'use client';
import { useState } from 'react';
import { Formik, Form, getIn } from 'formik';
import Link from 'next/link';
import { Alert, Button, Tabs } from '@slacklineinternational/onsight/react';
import EventForm from './event-inputs/EventForm';
import {
  initialEventValues,
  eventDraftValidationSchema,
  eventSubmissionValidationSchema,
  firstValidationError,
  EventSubmissionFormValues,
  ContestFormValues,
  SaveIntent,
} from '../types';
import styles from './styles.module.css';
import { saveEvent } from '../actions';
import { cn } from '@utils/cn';
import TabbedContestForms from './contest-inputs/TabbedContestForms';
import { ReviewEventForm } from './ReviewEventForm';

type Step = "EVENT" | "CONTESTS" | "REVIEW";

const stepOrder: Step[] = ["EVENT", "CONTESTS", "REVIEW"] as const;

export default function SubmitEventClient() {
  const [currentStep, setCurrentStep] = useState(0);
  const [submitted, setSubmitted] = useState<{ intent: SaveIntent; eventId: string } | null>(null);
  const [hasValidated, setHasValidated] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);

  const save = (values: EventSubmissionFormValues, intent: SaveIntent) => {
    setSaveError(null);
    return saveEvent(values, intent)
      .then((result) => {
        if (!result.success || !result.eventId) {
          setSaveError(result.error || 'Failed to save event. Please try again.');
          return;
        }
        setSubmitted({ intent, eventId: result.eventId });
      })
      .catch((error) => {
        console.error('Error saving event:', error);
        setSaveError('Failed to save event. Please try again.');
      });
  };

  const handleSubmit = (
    values: EventSubmissionFormValues,
    { setSubmitting }: { setSubmitting: (isSubmitting: boolean) => void }
  ) => save(values, 'pending').finally(() => setSubmitting(false));

  // A draft skips the full validation: only the event name (and each
  // contest's discipline) is needed, so it can be saved from any step.
  const handleSaveDraft = async (
    values: EventSubmissionFormValues,
    setFieldTouched: (field: string, touched: boolean, validate?: boolean) => void,
  ) => {
    const draftError = await firstValidationError(eventDraftValidationSchema, values);
    if (draftError) {
      setFieldTouched('event.eventName', true, false);
      setSaveError(`Can't save the draft yet: ${draftError}`);
      return;
    }
    setSavingDraft(true);
    await save(values, 'draft');
    setSavingDraft(false);
  };

  const activeTab = stepOrder[currentStep];
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === stepOrder.length - 1;

  return (
    <Formik
      initialValues={{
        event: initialEventValues,
        contests: [] as unknown as ContestFormValues[],
      }}
      validationSchema={eventSubmissionValidationSchema}
      validateOnChange={true}
      onSubmit={handleSubmit}
    >
      {({ errors, isValid, dirty, isSubmitting, setFieldTouched, validateForm, values, resetForm }) => {
        const isErrorEvent = Object.keys(errors?.event || {}).length > 0;
        const isErrorContest = (errors?.contests?.length || 0) > 0;

        const tabState = [
          { id: 'EVENT', label: 'Step 1: Event Details' },
          { id: 'CONTESTS', label: 'Step 2: Contests', disabled: isErrorEvent },
          { id: 'REVIEW', label: 'Step 3: Review', disabled: isErrorEvent || isErrorContest },
        ];

        if (submitted) {
          const isDraft = submitted.intent === 'draft';
          const editHref = `/events/my-events/${submitted.eventId}/edit`;
          return (
            <div className="stack gap-6 items-start">
              <div className="stack gap-2">
                <h2 className="text-xl font-semibold">
                  {isDraft ? 'Event saved as draft' : 'Event submitted for approval'}
                </h2>
                <p className="text-sm text-default">
                  {isDraft
                    ? <>Only you can see it. Continue any time from{" "}
                        <Link href="/events/my-events" className="underline font-medium">My Events</Link>
                        {" "}with Edit Event, and submit it for approval when it is complete.</>
                    : <>Your event has been submitted and is pending admin approval. Go to{" "}
                        <Link href="/events/my-events" className="underline font-medium">My Events</Link>
                        {" "}to track its status.</>
                  }
                </p>
              </div>
              <div className="flex gap-3 flex-wrap">
                {isDraft && (
                  <Button as={Link} href={editHref} variant="primary">Continue editing</Button>
                )}
                <Button as={Link} href="/events/my-events" variant={isDraft ? 'secondary' : 'primary'}>
                  Go to My Events
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    resetForm();
                    setSubmitted(null);
                    setCurrentStep(0);
                  }}
                >
                  Submit another event
                </Button>
              </div>
            </div>
          );
        }

        const submitDisabled = !isValid || !dirty;
        const isBusy = isSubmitting || savingDraft;

        return (
          <Form className="stack">
            {/* Form Header */}
            <Tabs
              aria-label="Submission steps"
              className="mb-2"
              onChange={(tabId) => {
                const newStep = stepOrder.indexOf(tabId as Step);
                setCurrentStep(newStep);
              }}
              tabs={tabState}
              value={activeTab}
            />

            {/* Form Content */}
            {activeTab === 'EVENT' && <EventForm />}
            {activeTab === 'CONTESTS' && <TabbedContestForms />}
            {activeTab === 'REVIEW' && <ReviewEventForm />}

            {/*  Validation */}
            {hasValidated && !isValid && (
              <Alert variant="danger">
                Please review the fields marked on this step before continuing.
              </Alert>
            )}
            {saveError && <Alert variant="danger">{saveError}</Alert>}

            {/* Form Footer */}
            <div className={cn(styles.formActions)}>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  if (confirm('Are you sure you want to cancel? All changes will be lost.')) {
                    window.history.back();
                  }
                }}
              >
                Cancel
              </Button>
              {!isFirstStep && (
                <Button
                  onClick={() => {
                    setCurrentStep(currentStep - 1);
                    setHasValidated(false);
                  }}
                  type="button"
                  variant="secondary"
                >
                  Previous
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                loading={savingDraft}
                disabled={!dirty || isBusy}
                onClick={() => handleSaveDraft(values, setFieldTouched)}
              >
                {savingDraft ? 'Saving…' : 'Save as Draft'}
              </Button>
              {!isLastStep && (
                <Button
                  onClick={async () => {
                    const currentErrors = await validateForm();
                    const eventErrors = getIn(currentErrors, 'event') || {};
                    const contestsErrors = getIn(currentErrors, 'contests') || [];
                    const hasErrors =
                      activeTab === 'EVENT'
                        ? Object.keys(eventErrors).length > 0
                        : Array.isArray(contestsErrors) && contestsErrors.some(e => e && Object.keys(e).length > 0);

                    if (hasErrors) {
                      setHasValidated(true);
                      // mark section fields as touched so error messages render
                      if (activeTab === 'EVENT') {
                        Object.keys(initialEventValues).forEach((key) =>
                          setFieldTouched(`event.${key}`, true, false)
                        );
                      } else {
                        (values.contests || []).forEach((contest, idx) =>
                          Object.keys(contest).forEach((key) =>
                            setFieldTouched(`contests[${idx}].${key}`, true, false)
                          )
                        );
                      }
                      return; // prevent advancing
                    }

                    setCurrentStep(currentStep + 1);
                  }}
                  type="button"
                  variant="primary"
                >
                  Next
                </Button>
              )}
              {isLastStep && (
                <Button
                  type="submit"
                  variant="primary"
                  loading={isSubmitting}
                  disabled={submitDisabled || isBusy}
                >
                  {isSubmitting ? 'Submitting…' : 'Submit for Approval'}
                </Button>
              )}
            </div>
          </Form>
        );
      }}
    </Formik>
  );
}

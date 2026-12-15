'use client';
import { useState } from 'react';
import { Formik, Form, getIn } from 'formik';
import Link from 'next/link';
import { Alert, Button, Tabs } from '@slacklineinternational/onsight/react';
import EventForm from '../../../submit/components/event-inputs/EventForm';
import {
  initialEventValues,
  eventDraftValidationSchema,
  eventSubmissionValidationSchema,
  firstValidationError,
  EventSubmissionFormValues,
} from '../../../submit/types';
import styles from '../../../submit/components/styles.module.css';
import { submitEventForApproval, updateEvent } from '../../../submit/actions';
import { cn } from '@utils/cn';
import TabbedContestForms from '../../../submit/components/contest-inputs/TabbedContestForms';
import { ReviewEventForm } from '../../../submit/components/ReviewEventForm';

type Step = 'EVENT' | 'CONTESTS' | 'REVIEW';
const stepOrder: Step[] = ['EVENT', 'CONTESTS', 'REVIEW'];

type Props = {
  eventId: string;
  initialValues: EventSubmissionFormValues;
  canEditOrganizer?: boolean;
  /** Drafts can be saved half-finished and submitted from here. */
  isDraft?: boolean;
  initialStep?: Step;
};

type SavedState = 'changes' | 'submitted';

export default function EditEventClient({ eventId, initialValues, canEditOrganizer = false, isDraft = false, initialStep = 'EVENT' }: Props) {
  const [currentStep, setCurrentStep] = useState(Math.max(0, stepOrder.indexOf(initialStep)));
  const [saved, setSaved] = useState<SavedState | null>(null);
  const [hasValidated, setHasValidated] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [draftSaved, setDraftSaved] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  // Saves the form; a draft is then submitted for approval in the same click
  const handleSubmit = async (
    values: EventSubmissionFormValues,
    { setSubmitting }: { setSubmitting: (b: boolean) => void }
  ) => {
    setSaveError(null);
    setDraftSaved(false);
    try {
      const result = await updateEvent(eventId, values);
      if (!result.success) {
        setSaveError(result.error || 'Failed to save changes. Please try again.');
        return;
      }
      if (isDraft) {
        const submitted = await submitEventForApproval(eventId);
        if (!submitted.success) {
          setSaveError(submitted.error || 'Your changes were saved, but submitting failed. Please try again.');
          return;
        }
      }
      setSaved(isDraft ? 'submitted' : 'changes');
    } catch (error) {
      console.error('Error updating event:', error);
      setSaveError('Failed to save changes. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveDraft = async (
    values: EventSubmissionFormValues,
    setFieldTouched: (field: string, touched: boolean, validate?: boolean) => void,
    resetForm: (state: { values: EventSubmissionFormValues }) => void,
  ) => {
    setSaveError(null);
    setDraftSaved(false);
    const draftError = await firstValidationError(eventDraftValidationSchema, values);
    if (draftError) {
      setFieldTouched('event.eventName', true, false);
      setSaveError(`Can't save the draft yet: ${draftError}`);
      return;
    }
    setSavingDraft(true);
    try {
      const result = await updateEvent(eventId, values);
      if (!result.success) {
        setSaveError(result.error || 'Failed to save the draft. Please try again.');
        return;
      }
      // The saved values are the new baseline, so "Save Draft" greys out until the next change
      resetForm({ values });
      setDraftSaved(true);
    } catch (error) {
      console.error('Error saving draft:', error);
      setSaveError('Failed to save the draft. Please try again.');
    } finally {
      setSavingDraft(false);
    }
  };

  const activeTab = stepOrder[currentStep];
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === stepOrder.length - 1;

  if (saved) {
    return (
      <div className="stack gap-6 items-start">
        <div className="stack gap-2">
          <h2 className="text-xl font-semibold">
            {saved === 'submitted' ? 'Event submitted for approval' : 'Changes saved'}
          </h2>
          <p className="text-sm text-default">
            {saved === 'submitted'
              ? 'Your event is now pending admin approval. You can track its status in My Events.'
              : 'Your event has been updated.'}
          </p>
        </div>
        <div className="flex gap-3">
          <Link href="/events/my-events">
            <Button type="button" variant="primary">Back to My Events</Button>
          </Link>
          {saved === 'changes' && (
            <Button type="button" variant="secondary" onClick={() => setSaved(null)}>
              Keep editing
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={eventSubmissionValidationSchema}
      validateOnChange={true}
      validateOnBlur={false}
      validateOnMount={isDraft}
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

        // A draft can be submitted unchanged; other events only save real changes
        const submitDisabled = !isValid || (!dirty && !isDraft);
        const isBusy = isSubmitting || savingDraft;

        return (
          <Form className="stack">
            <Tabs
              aria-label="Submission steps"
              className="mb-2"
              onChange={(tabId) => setCurrentStep(stepOrder.indexOf(tabId as Step))}
              tabs={tabState}
              value={activeTab}
            />

            {activeTab === 'EVENT' && <EventForm canEditOrganizer={canEditOrganizer} />}
            {activeTab === 'CONTESTS' && <TabbedContestForms />}
            {activeTab === 'REVIEW' && <ReviewEventForm />}

            {hasValidated && !isValid && (
              <Alert variant="danger">
                Please review the fields marked on this step before continuing.
              </Alert>
            )}
            {isDraft && isLastStep && !isValid && (
              <Alert variant="danger">
                This event is not complete yet. Go back to Step 1 and use Next to see which fields are missing.
              </Alert>
            )}
            {saveError && <Alert variant="danger">{saveError}</Alert>}
            {draftSaved && !dirty && (
              <Alert variant="success">
                Draft saved. You can come back to it any time from My Events.
              </Alert>
            )}

            <div className={cn(styles.formActions)}>
              <Link href="/events/my-events">
                <Button type="button" variant="ghost">Cancel</Button>
              </Link>
              {!isFirstStep && (
                <Button
                  onClick={() => { setCurrentStep(currentStep - 1); setHasValidated(false); }}
                  type="button"
                  variant="secondary"
                >
                  Previous
                </Button>
              )}
              {isDraft && (
                <Button
                  type="button"
                  variant="secondary"
                  loading={savingDraft}
                  disabled={!dirty || isBusy}
                  onClick={() => handleSaveDraft(values, setFieldTouched, resetForm)}
                >
                  {savingDraft ? 'Saving…' : 'Save Draft'}
                </Button>
              )}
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
                      return;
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
                  {isDraft
                    ? (isSubmitting ? 'Submitting…' : 'Submit for Approval')
                    : (isSubmitting ? 'Saving…' : 'Save Changes')}
                </Button>
              )}
            </div>
          </Form>
        );
      }}
    </Formik>
  );
}

export type OrganizerValue = { id?: string; name?: string };

type WithOrganizer = { createdBy?: string; createdByName?: string };

/**
 * Fields of an event's Metadata record that only the server sets. The edit
 * form is filled from the stored record, so its values carry these fields too;
 * they must never overwrite the stored ones (the organizer changes only
 * through `organizer`, the status only through the approval actions).
 */
const SERVER_OWNED_EVENT_FIELDS = ['eventId', 'sortKey', 'createdAt', 'createdBy', 'createdByName', 'status'] as const;

/**
 * Applies a requested organizer change to an event's metadata.
 * Only admins may change the organizer; for anyone else, or when no existing
 * user was selected, the stored organizer is kept.
 */
export function applyOrganizerChange<T extends WithOrganizer>(
  existing: T,
  requested: OrganizerValue | undefined,
  isAdmin: boolean,
): T {
  const isOrganizerChange = isAdmin && !!requested?.id;
  if (!isOrganizerChange) return existing;
  return { ...existing, createdBy: requested.id, createdByName: requested.name || requested.id };
}

/**
 * The event's Metadata record after an edit: the stored record, updated with
 * the edited form fields (except server-owned ones), then the organizer change.
 */
export function mergeEventEdit<T extends WithOrganizer>(
  existing: T,
  formEvent: { organizer?: OrganizerValue },
  isAdmin: boolean,
): T {
  const { organizer, ...rest } = formEvent;
  const edited: Record<string, unknown> = { ...rest };
  for (const key of SERVER_OWNED_EVENT_FIELDS) delete edited[key];
  return applyOrganizerChange({ ...existing, ...edited }, organizer, isAdmin);
}

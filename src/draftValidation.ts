import type { Draft } from './draftStore';

export type DraftFieldErrors = Partial<Record<'title' | 'description' | 'location' | 'date', string>>;

// Drafts may be saved before all details are available.
export function validateDraft(draft: Draft, today: string): DraftFieldErrors {
  const errors: DraftFieldErrors = {};
  if (draft.title.trim().length < 3) errors.title = 'Enter at least 3 characters.';
  if (draft.description.trim() && draft.description.trim().length < 10) {
    errors.description = 'Add at least 10 characters, or leave this blank for now.';
  }
  if (draft.location.trim() && draft.location.trim().length < 2) {
    errors.location = 'Enter at least 2 characters, or leave this blank for now.';
  }
  if (draft.date) {
    const date = new Date(draft.date + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date) ||
        Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== draft.date) {
      errors.date = 'Enter a valid date as YYYY-MM-DD.';
    } else if (draft.date > today) {
      errors.date = 'Choose today or an earlier date.';
    }
  }
  return errors;
}

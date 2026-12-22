import { File, Paths } from 'expo-file-system';

export const draftCategories = ['Electronics', 'ID/Cards', 'Clothing', 'Accessories', 'Books', 'Other'] as const;
export type DraftCategory = typeof draftCategories[number];
export type Draft = {
  title: string;
  description: string;
  category: DraftCategory;
  status: 'lost' | 'found';
  location: string;
  date: string;
  photoUri?: string;
};
type SavedDraft = Omit<Draft, 'photoUri'> & { photoName?: string };

const record = new File(Paths.document, 'foundit-draft.json');
export function loadDraft(): Draft | undefined {
  if (!record.exists) return undefined;
  const saved = JSON.parse(record.textSync()) as SavedDraft;
  const { photoName, ...draft } = saved;
  const photo = photoName ? new File(Paths.document, photoName) : undefined;
  return { ...draft, photoUri: photo?.exists ? photo.uri : undefined };
}

export function saveDraft(draft: Draft): Draft {
  const previous = record.exists ? JSON.parse(record.textSync()) as SavedDraft : undefined;
  const { photoUri, ...values } = draft;
  let photoName: string | undefined;
  let copied: File | undefined;
  try {
    if (photoUri) {
      const source = new File(photoUri);
      const extension = /\.(png|jpe?g|heic|heif|webp)$/i.exec(source.name)?.[1]?.toLowerCase() || 'jpg';
      photoName = 'foundit-draft-photo-' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.' + extension;
      copied = new File(Paths.document, photoName);
      source.copy(copied);
    }
    if (!record.exists) record.create();
    record.write(JSON.stringify({ ...values, photoName } satisfies SavedDraft));
  } catch (error) {
    if (copied?.exists) copied.delete();
    throw error;
  }
  if (previous?.photoName) {
    // A cleanup failure must not turn a successful save into a reported failure.
    try {
      const old = new File(Paths.document, previous.photoName);
      if (old.exists) old.delete();
    } catch { /* The saved draft already points to the new photo. */ }
  }
  return { ...values, photoUri: copied?.uri };
}

export function clearDraft(): void {
  if (!record.exists) return;
  const saved = JSON.parse(record.textSync()) as SavedDraft;
  if (saved.photoName) {
    const photo = new File(Paths.document, saved.photoName);
    if (photo.exists) photo.delete();
  }
  record.delete();
}

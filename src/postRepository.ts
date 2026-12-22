import {
  addDoc, collection, deleteDoc, doc, getDocs, query, updateDoc, where,
} from 'firebase/firestore/lite';
import { deleteObject, getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import { getApp } from 'firebase/app';
import { getFoundItFirestore } from './firebase';
import type { Draft } from './draftStore';
import type { Item } from './api';

export type Author = { _id: string; name: string };
export type OwnedItem = Item & { photoPath?: string };

// The caller supplies the current account's author details. These functions
// manage post data and do not establish a user session.
export async function publishItem(draft: Draft, author: Author): Promise<string> {
  const db = getFoundItFirestore();
  let imageUrl = '';
  let photoPath = '';
  if (draft.photoUri) {
    const response = await fetch(draft.photoUri);
    if (!response.ok) throw new Error('Could not read the selected photo.');
    const blob = await response.blob();
    photoPath = 'items/' + author._id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2);
    const photo = ref(getStorage(getApp()), photoPath);
    await uploadBytes(photo, blob, { contentType: blob.type || 'image/jpeg' });
    imageUrl = await getDownloadURL(photo);
  }
  const { photoUri: _photoUri, ...fields } = draft;
  try {
    const item = await addDoc(collection(db, 'items'), {
      ...fields, postedBy: author, ...(imageUrl ? { imageUrl, photoPath } : {}),
    });
    return item.id;
  } catch (error) {
    if (photoPath) await deleteObject(ref(getStorage(getApp()), photoPath)).catch(() => {});
    throw error;
  }
}

export async function listMyItems(authorId: string): Promise<OwnedItem[]> {
  const snapshot = await getDocs(query(collection(getFoundItFirestore(), 'items'), where('postedBy._id', '==', authorId)));
  return snapshot.docs.map(item => ({ ...item.data(), _id: item.id }) as OwnedItem)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function editItem(id: string, fields: Omit<Draft, 'photoUri' | 'status'>): Promise<void> {
  await updateDoc(doc(getFoundItFirestore(), 'items', id), fields);
}

export async function resolveItem(id: string): Promise<void> {
  await updateDoc(doc(getFoundItFirestore(), 'items', id), { status: 'resolved' });
}

export async function deleteItem(item: OwnedItem): Promise<void> {
  await deleteDoc(doc(getFoundItFirestore(), 'items', item._id));
  if (item.photoPath) {
    // The post is already removed if the optional photo cleanup fails.
    await deleteObject(ref(getStorage(getApp()), item.photoPath)).catch(() => {});
  }
}

import {
  addDoc, collection, deleteDoc, doc, getDocs, query, updateDoc, where,
} from 'firebase/firestore/lite';
import { deleteObject, getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import { getApp } from 'firebase/app';
import { File } from 'expo-file-system';
import { getFirestoreDatabase } from './firebase';
import type { Draft } from './draftStore';
import type { Item } from './api';

export type Author = { _id: string; name: string };
export type OwnedItem = Item & { photoPath?: string };

// The caller supplies the current account's author details. These functions
// manage post data and do not establish a user session.
export async function publishItem(draft: Draft, author: Author): Promise<string> {
  const db = getFirestoreDatabase();
  let imageUrl = '';
  let photoPath = '';
  const { photoUri: _photoUri, ...fields } = draft;
  try {
    if (draft.photoUri) {
      const file = new File(draft.photoUri);
      if (!file.exists) throw new Error('The selected photo is no longer available.');
      if (file.size > 5 * 1024 * 1024) throw new Error('Choose a photo smaller than 5 MB.');
      const bytes = await file.bytes();
      photoPath = 'items/' + author._id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2);
      const photo = ref(getStorage(getApp()), photoPath);
      await uploadBytes(photo, bytes, { contentType: file.type || 'image/jpeg' });
      imageUrl = await getDownloadURL(photo);
    }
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
  const snapshot = await getDocs(query(collection(getFirestoreDatabase(), 'items'), where('postedBy._id', '==', authorId)));
  return snapshot.docs.map(item => ({ ...item.data(), _id: item.id }) as OwnedItem)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function editItem(id: string, fields: Omit<Draft, 'photoUri' | 'status'>): Promise<void> {
  await updateDoc(doc(getFirestoreDatabase(), 'items', id), fields);
}

export async function resolveItem(id: string): Promise<void> {
  await updateDoc(doc(getFirestoreDatabase(), 'items', id), { status: 'resolved' });
}

export async function deleteItem(item: OwnedItem): Promise<void> {
  await deleteDoc(doc(getFirestoreDatabase(), 'items', item._id));
  if (item.photoPath) {
    // The post is already removed if the optional photo cleanup fails.
    await deleteObject(ref(getStorage(getApp()), item.photoPath)).catch(() => {});
  }
}

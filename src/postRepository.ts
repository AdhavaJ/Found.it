import {
  addDoc, collection, deleteDoc, doc, getDocs, query, updateDoc, where,
} from 'firebase/firestore/lite';
import { deleteObject, getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import { getApp } from 'firebase/app';
import { getDoc } from 'firebase/firestore/lite';
import { File } from 'expo-file-system';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { firebaseStorageEnabled, getFoundItAuth, getFoundItFirestore } from './firebase';
import type { Draft } from './draftStore';
import type { Item } from './api';

export type Author = { _id: string; name: string };
export type OwnedItem = Item & { photoPath?: string };

// The caller supplies the current account's author details. These functions
// manage post data and do not establish a user session.
export async function publishItem(draft: Draft, author: Author): Promise<string> {
  const user = getFoundItAuth().currentUser;
  if (!user || user.uid !== author._id) throw new Error('Sign in before publishing a post.');
  const db = getFoundItFirestore();
  let imageUrl = '';
  let photoPath = '';
  const { photoUri: _photoUri, ...fields } = draft;
  try {
    if (draft.photoUri) {
      const file = new File(draft.photoUri);
      if (!file.exists) throw new Error('The selected photo is no longer available.');
      if (file.size > 5 * 1024 * 1024) throw new Error('Choose a photo smaller than 5 MB.');
      if (firebaseStorageEnabled) {
        const bytes = await file.bytes();
        photoPath = 'items/' + author._id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2);
        const photo = ref(getStorage(getApp()), photoPath);
        await uploadBytes(photo, bytes, { contentType: file.type || 'image/jpeg' });
        imageUrl = await getDownloadURL(photo);
      } else {
        // Fallback pending Storage: compress and embed a small JPEG in the Firestore document.
        const compressed = await manipulateAsync(
          draft.photoUri,
          [{ resize: { width: 900 } }],
          { compress: 0.62, format: SaveFormat.JPEG, base64: true },
        );
        if (!compressed.base64) throw new Error('Could not prepare the photo for offline publishing.');
        if (compressed.base64.length > 900 * 1024) {
          throw new Error('The photo is too large for the Storage-free fallback. Remove it or enable Firebase Storage.');
        }
        imageUrl = 'data:image/jpeg;base64,' + compressed.base64;
      }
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
  const user = getFoundItAuth().currentUser;
  if (!user || user.uid !== authorId) throw new Error('Sign in to view your posts.');
  const snapshot = await getDocs(query(collection(getFoundItFirestore(), 'items'), where('postedBy._id', '==', authorId)));
  return snapshot.docs.map(item => ({ ...item.data(), _id: item.id }) as OwnedItem)
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function editItem(id: string, fields: Omit<Draft, 'photoUri' | 'status'>): Promise<void> {
  const user = getFoundItAuth().currentUser;
  if (!user) throw new Error('Sign in to edit this post.');
  const existing = await getDoc(doc(getFoundItFirestore(), 'items', id));
  if (!existing.exists()) throw new Error('This item is no longer available.');
  const owner = existing.data().postedBy as Item['postedBy'] | undefined;
  if (owner?._id !== user.uid) throw new Error('You can only edit posts you created.');
  await updateDoc(doc(getFoundItFirestore(), 'items', id), fields);
}

export async function resolveItem(id: string): Promise<void> {
  const user = getFoundItAuth().currentUser;
  if (!user) throw new Error('Sign in to resolve this post.');
  const existing = await getDoc(doc(getFoundItFirestore(), 'items', id));
  if (!existing.exists()) throw new Error('This item is no longer available.');
  const owner = existing.data().postedBy as Item['postedBy'] | undefined;
  if (owner?._id !== user.uid) throw new Error('You can only resolve posts you created.');
  await updateDoc(doc(getFoundItFirestore(), 'items', id), { status: 'resolved' });
}

export async function deleteItem(item: OwnedItem): Promise<void> {
  const user = getFoundItAuth().currentUser;
  if (!user) throw new Error('Sign in to delete this post.');
  const existing = await getDoc(doc(getFoundItFirestore(), 'items', item._id));
  if (!existing.exists()) throw new Error('This item is no longer available.');
  const owner = existing.data().postedBy as Item['postedBy'] | undefined;
  if (owner?._id !== user.uid) throw new Error('You can only delete posts you created.');
  await deleteDoc(doc(getFoundItFirestore(), 'items', item._id));
  if (item.photoPath) {
    // The post is already removed if the optional photo cleanup fails.
    await deleteObject(ref(getStorage(getApp()), item.photoPath)).catch(() => {});
  }
}

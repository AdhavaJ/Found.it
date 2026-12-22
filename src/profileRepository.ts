import { doc, getDoc, setDoc } from 'firebase/firestore/lite';
import { getFoundItFirestore } from './firebase';

export type Profile = { name: string; campus: string };

export async function getProfile(id: string): Promise<Profile | undefined> {
  const snapshot = await getDoc(doc(getFoundItFirestore(), 'profiles', id));
  if (!snapshot.exists()) return undefined;
  const data = snapshot.data();
  return { name: String(data.name || ''), campus: String(data.campus || '') };
}

export async function saveProfile(id: string, profile: Profile): Promise<void> {
  await setDoc(doc(getFoundItFirestore(), 'profiles', id), {
    name: profile.name.trim(), campus: profile.campus.trim(),
  });
}

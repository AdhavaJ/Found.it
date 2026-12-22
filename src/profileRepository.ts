import { doc, getDoc, setDoc } from 'firebase/firestore/lite';
import { getFoundItAuth, getFoundItFirestore } from './firebase';

export type Profile = { name: string; campus: string };

export async function getProfile(id: string): Promise<Profile | undefined> {
  const user = getFoundItAuth().currentUser;
  if (!user || user.uid !== id) throw new Error('Sign in to view this profile.');
  const snapshot = await getDoc(doc(getFoundItFirestore(), 'profiles', id));
  if (!snapshot.exists()) return undefined;
  const data = snapshot.data();
  return { name: String(data.name || ''), campus: String(data.campus || '') };
}

export async function saveProfile(id: string, profile: Profile): Promise<void> {
  const user = getFoundItAuth().currentUser;
  if (!user || user.uid !== id) throw new Error('Sign in to edit this profile.');
  await setDoc(doc(getFoundItFirestore(), 'profiles', id), {
    name: profile.name.trim(), campus: profile.campus.trim(),
  });
}

import { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { Account, AccountIntegration } from './AccountScreen';
import { firebaseConfigured, getFoundItAuth } from './firebase';
import { getProfile, saveProfile } from './profileRepository';

function authMessage(error: unknown): Error {
  if (!(error instanceof Error)) return new Error('Could not continue. Please try again.');
  const code = 'code' in error ? String((error as Error & { code?: string }).code || '') : '';
  if (code.includes('invalid-credential') || code.includes('wrong-password')) {
    return new Error('Email or password is incorrect.');
  }
  if (code.includes('email-already-in-use')) return new Error('An account already uses this email.');
  if (code.includes('weak-password')) return new Error('Choose a password with at least 6 characters.');
  if (code.includes('invalid-email')) return new Error('Enter a valid email address.');
  if (code.includes('network-request-failed')) return new Error('Check your connection and try again.');
  if (code.includes('too-many-requests')) return new Error('Too many attempts. Wait a moment and try again.');
  if (code.includes('user-disabled')) return new Error('This account has been disabled.');
  if (code.includes('operation-not-allowed')) return new Error('Email/password sign-in is not enabled for this Firebase project.');
  return error;
}

export function useFirebaseAccountIntegration(): AccountIntegration | undefined {
  const [ready, setReady] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);

  useEffect(() => {
    if (!firebaseConfigured) {
      setReady(false);
      setAccount(null);
      return;
    }
    const auth = getFoundItAuth();
    return onAuthStateChanged(auth, user => {
      if (!user) {
        setAccount(null);
        setReady(true);
        return;
      }
      const fallbackName = user.displayName?.trim() || user.email?.split('@')[0] || 'Campus member';
      setAccount({ id: user.uid, name: fallbackName, email: user.email });
      setReady(true);
      void getProfile(user.uid)
        .then(profile => {
          if (profile?.name) setAccount({ id: user.uid, name: profile.name, email: user.email });
        })
        .catch(() => {});
    });
  }, []);

  if (!firebaseConfigured) return undefined;

  const signIn = async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(getFoundItAuth(), email, password);
    } catch (error) {
      throw authMessage(error);
    }
  };

  const register = async (name: string, email: string, password: string) => {
    try {
      const credential = await createUserWithEmailAndPassword(getFoundItAuth(), email, password);
      await updateProfile(credential.user, { displayName: name });
      try {
        await saveProfile(credential.user.uid, { name, campus: '' });
      } catch {
        throw new Error('Account created, but the profile could not be saved because Firestore is unavailable.');
      }
      setAccount({ id: credential.user.uid, name, email: credential.user.email });
      setReady(true);
    } catch (error) {
      throw authMessage(error);
    }
  };

  const signOutAccount = async () => {
    try {
      await signOut(getFoundItAuth());
    } catch (error) {
      throw authMessage(error);
    }
  };

  return { ready, account, signIn, register, signOut: signOutAccount };
}

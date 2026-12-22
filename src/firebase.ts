import { getApp, getApps, initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore/lite';
import { getAuth, type Auth } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Expo substitutes EXPO_PUBLIC values at bundle time.
const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
};

export const firebaseConfigured = Boolean(
  config.apiKey && config.authDomain && config.projectId && config.appId,
);
export const firebaseFeedEnabled = firebaseConfigured && process.env.EXPO_PUBLIC_USE_FIREBASE === 'true';
export const firebaseStorageEnabled = process.env.EXPO_PUBLIC_FIREBASE_STORAGE_ENABLED === 'true';

export function getFoundItFirestore() {
  if (!firebaseConfigured) throw new Error('Firebase is not configured.');
  const app = getApps().length ? getApp() : initializeApp(config);
  return getFirestore(app);
}

export function getFoundItAuth(): Auth {
  if (!firebaseConfigured) throw new Error('Firebase is not configured.');
  const app = getApps().length ? getApp() : initializeApp(config);
  const authModule = require('firebase/auth') as typeof import('firebase/auth') & {
    initializeAuth?: (firebaseApp: typeof app, deps: { persistence: unknown }) => Auth;
    getReactNativePersistence?: (storage: typeof AsyncStorage) => unknown;
  };
  if (authModule.initializeAuth && authModule.getReactNativePersistence) {
    try {
      return authModule.initializeAuth(app, {
        persistence: authModule.getReactNativePersistence(AsyncStorage),
      });
    } catch {
      // initializeAuth throws when the app already has an Auth instance.
    }
  }
  return getAuth(app);
}

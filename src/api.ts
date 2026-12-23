import axios from 'axios';

export type Item = {
  _id: string;
  title: string;
  description: string;
  category: string;
  status: 'lost' | 'found' | 'resolved';
  location: string;
  date: string;
  imageUrl?: string;
  postedBy?: { _id: string; name: string };
};

const baseURL = process.env.EXPO_PUBLIC_API_URL ||
  'https://foundit-campus-lost-and-found-api.vercel.app/api';
export const api = axios.create({ baseURL, timeout: 30000 });
export function imageUri(path?: string) {
  if (!path) return undefined;
  if (path.startsWith('data:image/')) return path;
  return /^https?:\/\//.test(path) ? path : baseURL.replace(/\/api\/?$/, '') + path;
}
export function errorMessage(error: unknown) {
  if (error instanceof Error) {
    const code = 'code' in error ? String((error as Error & { code?: string }).code || '') : '';
    if (code.includes('permission-denied') || code.includes('unauthenticated')) {
      return 'Firebase denied this request. Check Authentication and Firestore access rules, then try again.';
    }
    if (code.includes('unavailable')) {
      return 'Firebase is temporarily unavailable. Check your connection and try again.';
    }
    if (code.includes('failed-precondition') || code.includes('not-found')) {
      return 'The Firebase database or collection is not available yet.';
    }
  }
  return axios.isAxiosError(error)
    ? error.response?.data?.message || 'Could not connect. Please try again.'
    : 'Something went wrong. Please try again.';
}

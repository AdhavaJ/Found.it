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
  return /^https?:\/\//.test(path) ? path : baseURL.replace(/\/api\/?$/, '') + path;
}
export function errorMessage(error: unknown) {
  return axios.isAxiosError(error)
    ? error.response?.data?.message || 'Could not connect. Please try again.'
    : 'Something went wrong. Please try again.';
}

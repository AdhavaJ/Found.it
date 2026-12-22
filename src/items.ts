import { collection, doc, getDoc, getDocs, orderBy, query, Timestamp } from 'firebase/firestore/lite';
import { api, Item } from './api';
import { firebaseFeedEnabled, getFirestoreDatabase } from './firebase';

type Filters = { search?: string; category?: string; status?: string };
export type FeedSource = 'firebase' | 'api';
export type FeedResult = { items: Item[]; source: FeedSource; firebaseUnavailable: boolean };

// Keep the same item shape for the existing API and the Firestore collection.
function fromDocument(id: string, data: Record<string, unknown>): Item {
  const date = data.date instanceof Timestamp ? data.date.toDate().toISOString() : String(data.date || '');
  return {
    _id: id,
    title: String(data.title || ''),
    description: String(data.description || ''),
    category: String(data.category || 'Other'),
    status: data.status === 'lost' || data.status === 'found' ? data.status : 'resolved',
    location: String(data.location || ''),
    date,
    imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
    postedBy: data.postedBy as Item['postedBy'],
  };
}

export async function listItems(filters: Filters): Promise<FeedResult> {
  async function fromApi(firebaseUnavailable: boolean): Promise<FeedResult> {
    const { data } = await api.get<{ items: Item[] }>('/items', { params: filters });
    return { items: data.items, source: 'api', firebaseUnavailable };
  }
  if (!firebaseFeedEnabled) return fromApi(false);
  try {
    const snapshot = await getDocs(query(collection(getFirestoreDatabase(), 'items'), orderBy('date', 'desc')));
    const search = filters.search?.toLowerCase();
    const items = snapshot.docs.map(item => fromDocument(item.id, item.data())).filter(item =>
      (!filters.category || item.category === filters.category) &&
      (!filters.status || item.status === filters.status) &&
      (!search || [item.title, item.description, item.location].some(value => value.toLowerCase().includes(search))),
    );
    return { items, source: 'firebase', firebaseUnavailable: false };
  } catch {
    // Keep the public board usable when the Firebase project is not ready.
    return fromApi(true);
  }
}

export async function getItem(id: string, source: FeedSource): Promise<Item> {
  if (source === 'api') {
    const { data } = await api.get<{ item: Item }>('/items/' + encodeURIComponent(id));
    return data.item;
  }
  const snapshot = await getDoc(doc(getFirestoreDatabase(), 'items', id));
  if (!snapshot.exists()) throw new Error('This item is no longer available.');
  return fromDocument(snapshot.id, snapshot.data());
}

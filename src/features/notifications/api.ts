// Duyurular ve kişiye özel bildirimler (borç hatırlatması). Zil ekranı bu ikisini birleştirir;
// sipariş bildirimleri burada yok (Siparişlerim'de zaten görünüyor).
import { useEffect } from 'react';
import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { collectionGroup, deleteDoc, doc, limit, orderBy, query, serverTimestamp, setDoc, where, type Query } from 'firebase/firestore';
import { FunctionsError, httpsCallable } from 'firebase/functions';
import { db, functions, typedCollection } from '@/lib/firebase';
import { useLiveCollection } from '@/lib/useFirestore';
import type { AnnouncementDoc, HeartDoc, InboxDoc, WithId } from '@/types/models';

const LIST_LIMIT = 20;
const LAST_SEEN_KEY = 'notif-last-seen-v1';

export function useAnnouncements(enabled: boolean) {
  return useLiveCollection(enabled ? 'announcements' : null, () =>
    query(typedCollection<AnnouncementDoc>('announcements'), orderBy('createdAt', 'desc'), limit(LIST_LIMIT)),
  );
}

export function useInbox(uid: string | null) {
  return useLiveCollection(uid ? `inbox-${uid}` : null, () =>
    query(typedCollection<InboxDoc>(`users/${uid}/inbox`), orderBy('createdAt', 'desc'), limit(LIST_LIMIT)),
  );
}

export type FeedItem =
  | { kind: 'announcement'; id: string; at: number; senderName: string; text: string; heartCount: number }
  | { kind: 'debt'; id: string; at: number; senderName: string; text: string };

/** Duyurular + kişisel kutu, en yeni üstte */
export function mergeFeed(announcements: WithId<AnnouncementDoc>[], inbox: WithId<InboxDoc>[]): FeedItem[] {
  const items: FeedItem[] = [
    ...announcements.map((a) => ({ kind: 'announcement' as const, id: a.id, at: a.createdAt?.toMillis() ?? 0, senderName: a.senderName, text: a.text, heartCount: a.heartCount ?? 0 })),
    ...inbox.map((i) => ({ kind: 'debt' as const, id: `inbox-${i.id}`, at: i.createdAt?.toMillis() ?? 0, senderName: i.senderName, text: i.text })),
  ];
  return items.sort((a, b) => b.at - a.at);
}

/** Zildeki kırmızı nokta: son bakılan zamandan yeni bir şey var mı (telefonda tutulur, okuma maliyeti yok).
 * Zil ve Bildirimler ekranı aynı değeri paylaşır; ekrandan dönünce nokta hemen kalkar. */
const useLastSeenStore = create<{ lastSeen: number | null; set: (at: number) => void }>((set) => ({
  lastSeen: null,
  set: (at) => set({ lastSeen: at }),
}));
let lastSeenLoaded = false;

export function useLastSeen(): [number | null, (at: number) => void] {
  const lastSeen = useLastSeenStore((s) => s.lastSeen);
  const setStore = useLastSeenStore((s) => s.set);
  useEffect(() => {
    if (lastSeenLoaded) return;
    lastSeenLoaded = true;
    AsyncStorage.getItem(LAST_SEEN_KEY)
      .then((v) => setStore(v ? Number(v) : 0))
      .catch(() => setStore(0));
  }, [setStore]);
  const markSeen = (at: number) => {
    if (lastSeen !== null && at <= lastSeen) return;
    setStore(at);
    AsyncStorage.setItem(LAST_SEEN_KEY, String(at)).catch(() => undefined);
  };
  return [lastSeen, markSeen];
}

/** Benim kalp attığım duyurular (yalnız kendi kalplerim okunabilir; başkasının kim olduğu görünmez) */
export function useMyHearts(uid: string | null): Set<string> {
  const { items } = useLiveCollection(uid ? `hearts-${uid}` : null, () =>
    query(collectionGroup(db, 'hearts') as Query<HeartDoc>, where('uid', '==', uid)),
  );
  return new Set(items.map((h) => h.announcementId));
}

/** Kalp at / geri al. Sayıyı sunucu günceller. */
export function setHeart(announcementId: string, uid: string, on: boolean) {
  const ref = doc(db, 'announcements', announcementId, 'hearts', uid);
  return on ? setDoc(ref, { uid, announcementId, createdAt: serverTimestamp() }) : deleteDoc(ref);
}

const sendAnnouncementCallable = httpsCallable<{ text: string; push: boolean }, { id: string }>(functions, 'sendAnnouncement');

export async function sendAnnouncement(textValue: string, push: boolean): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    await sendAnnouncementCallable({ text: textValue, push });
    return { ok: true };
  } catch (err) {
    if (err instanceof FunctionsError && err.code !== 'functions/internal' && err.code !== 'functions/unavailable') {
      return { ok: false, message: err.message };
    }
    return { ok: false, message: 'Gönderilemedi. İnternet bağlantını kontrol edip tekrar dene.' };
  }
}

export function deleteAnnouncement(id: string) {
  return deleteDoc(doc(db, 'announcements', id));
}

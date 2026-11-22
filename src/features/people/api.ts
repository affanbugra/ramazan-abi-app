import { query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { FunctionsError, httpsCallable } from 'firebase/functions';
import { functions, typedCollection, typedDoc } from '@/lib/firebase';
import { useLiveCollection } from '@/lib/useFirestore';
import type { UserDoc, UserStatus } from '@/types/models';

/** Tüm öğrenciler (~200; sıralama istemcide, ek indeks gerekmesin). */
export function useStudents() {
  return useLiveCollection('students', () => query(typedCollection<UserDoc>('users'), where('role', '==', 'student')));
}

/** Kurallar: admin başka kullanıcının yalnızca status alanını active/suspended yapabilir. */
export function setUserStatus(uid: string, status: UserStatus) {
  return updateDoc(typedDoc<UserDoc>(`users/${uid}`), { status, updatedAt: serverTimestamp() });
}

const sendDebtReminderCallable = httpsCallable<{ uid: string }, { delivered: boolean; sentAt: number }>(functions, 'sendDebtReminder');

export type DebtReminderResult = { ok: true; delivered: boolean } | { ok: false; message: string };

/** Borç hatırlatması (kişi başı iş gününde bir; sunucu sınırlar ve öğrencinin kutusuna da yazar). */
export async function sendDebtReminder(uid: string): Promise<DebtReminderResult> {
  try {
    const { data } = await sendDebtReminderCallable({ uid });
    return { ok: true, delivered: data.delivered };
  } catch (err) {
    if (err instanceof FunctionsError && err.code !== 'functions/internal' && err.code !== 'functions/unavailable') {
      return { ok: false, message: err.message };
    }
    return { ok: false, message: 'Gönderilemedi. İnternet bağlantını kontrol edip tekrar dene.' };
  }
}

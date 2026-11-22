// Duyurular, borç hatırlatması ve "kantin açıldı/kapandı" bildirimleri (sürüm 1.2).
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onDocumentUpdated } from 'firebase-functions/firestore';
import { HttpsError, onCall } from 'firebase-functions/https';
import { onSchedule } from 'firebase-functions/scheduler';
import type { NotifPrefs, ShopSettings, UserDoc } from './models';
import { sendPush, type Recipient } from './push';
import { businessDate } from './time';

const ANNOUNCEMENT_MAX = 500;
const DEBT_TEXT = 'Bu haftaki borcunu ödemeyi unutma 🙏';
const SHOP_NOTICE_DELAY_MS = 2 * 60 * 1000; // yanlışlıkla aç-kapa: 2 dk içinde geri alınırsa bildirim gitmez
const SHOP_OPENED_MIN_GAP_MS = 30 * 60 * 1000; // "açıldı" en fazla 30 dk'da bir

/** Varsayılanlar: duyurular açık, kantin açıldı açık, kantin kapandı kapalı. */
export function wantsNotice(prefs: NotifPrefs | undefined, kind: keyof NotifPrefs): boolean {
  const value = prefs?.[kind];
  if (value !== undefined) return value;
  return kind !== 'shopClosed';
}

async function requireAdmin(uid: string | undefined): Promise<UserDoc> {
  if (!uid) throw new HttpsError('unauthenticated', 'Önce giriş yapmalısın.');
  const snap = await getFirestore().doc(`users/${uid}`).get();
  const user = snap.data() as UserDoc | undefined;
  if (!user || user.role !== 'admin' || user.status !== 'active') {
    throw new HttpsError('permission-denied', 'Bu işlem için yetkin yok.');
  }
  return user;
}

/** Duyuru ve hatırlatmalarda görünen gönderen adı. */
function senderName(user: UserDoc): string {
  return user.announceAs?.trim() || user.name;
}

/** Aktif öğrenciler; tercihine göre süzülür. */
async function studentRecipients(kind: keyof NotifPrefs): Promise<Recipient[]> {
  const snap = await getFirestore().collection('users').where('role', '==', 'student').where('status', '==', 'active').get();
  return snap.docs
    .filter((d) => wantsNotice((d.data() as UserDoc).notifPrefs, kind))
    .map((d) => ({ uid: d.id, tokens: (d.data() as UserDoc).pushTokens ?? [] }));
}

// ---------------------------------------------------------------------------
// Duyuru
// ---------------------------------------------------------------------------

export const sendAnnouncement = onCall<{ text?: unknown; push?: unknown }>(async (request) => {
  const admin = await requireAdmin(request.auth?.uid);
  const text = typeof request.data?.text === 'string' ? request.data.text.trim() : '';
  if (text.length === 0) throw new HttpsError('invalid-argument', 'Duyuru metnini yaz.');
  if (text.length > ANNOUNCEMENT_MAX) throw new HttpsError('invalid-argument', `Duyuru en fazla ${ANNOUNCEMENT_MAX} karakter olabilir.`);
  const push = request.data?.push !== false;

  const name = senderName(admin);
  const ref = await getFirestore().collection('announcements').add({
    text,
    senderName: name,
    senderUid: request.auth?.uid,
    pushed: push,
    createdAt: Timestamp.now(),
  });
  if (push) {
    await sendPush(await studentRecipients('announcements'), {
      title: name,
      body: text,
      type: 'announcement',
      channelId: 'general',
    });
  }
  return { id: ref.id };
});

// ---------------------------------------------------------------------------
// Borç hatırlatması (kişi başı iş gününde bir)
// ---------------------------------------------------------------------------

export const sendDebtReminder = onCall<{ uid?: unknown }>(async (request) => {
  const admin = await requireAdmin(request.auth?.uid);
  const uid = typeof request.data?.uid === 'string' ? request.data.uid : '';
  if (!uid) throw new HttpsError('invalid-argument', 'Kişi seçilmedi.');

  const db = getFirestore();
  const userRef = db.doc(`users/${uid}`);
  const now = Timestamp.now();
  const today = businessDate(now.toDate());
  const target = await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    const user = snap.data() as UserDoc | undefined;
    if (!user || user.role !== 'student') throw new HttpsError('not-found', 'Kişi bulunamadı.');
    const last = user.lastDebtReminderAt;
    if (last && businessDate(last.toDate()) === today) {
      throw new HttpsError('already-exists', 'Bu kişiye bugün zaten hatırlatma gönderildi.', { reason: 'already' });
    }
    tx.update(userRef, { lastDebtReminderAt: now });
    tx.create(db.collection(`users/${uid}/inbox`).doc(), {
      kind: 'debt',
      text: DEBT_TEXT,
      senderName: senderName(admin),
      createdAt: now,
    });
    return user;
  });

  const tokens = target.pushTokens ?? [];
  await sendPush([{ uid, tokens }], { title: senderName(admin), body: DEBT_TEXT, type: 'debt', channelId: 'general' });
  return { delivered: tokens.length > 0, sentAt: now.toMillis() };
});

// ---------------------------------------------------------------------------
// Kantin açıldı / kapandı: değişiklik 2 dk sürerse gönderilir
// ---------------------------------------------------------------------------

const NOTICE_PATH = 'system/shopNotice';

interface ShopNotice {
  state?: 'open' | 'closed' | null;
  changedAt?: Timestamp | null;
  lastOpenSentAt?: Timestamp | null;
}

export const onShopUpdated = onDocumentUpdated('settings/shop', async (event) => {
  const before = event.data?.before.data() as ShopSettings | undefined;
  const after = event.data?.after.data() as ShopSettings | undefined;
  if (!before || !after || before.isOpen === after.isOpen) return;
  await getFirestore()
    .doc(NOTICE_PATH)
    .set({ state: after.isOpen ? 'open' : 'closed', changedAt: Timestamp.now() }, { merge: true });
});

export const shopNoticeTick = onSchedule({ schedule: 'every 1 minutes', timeZone: 'Europe/Istanbul' }, async () => {
  await processShopNotice(Date.now());
});

/** Bekleyen kantin bildirimini işler (zamanlayıcı dakikada bir çağırır; testlerde doğrudan çağrılır). */
export async function processShopNotice(now: number): Promise<void> {
  const db = getFirestore();
  const noticeRef = db.doc(NOTICE_PATH);
  const notice = (await noticeRef.get()).data() as ShopNotice | undefined;
  if (!notice?.state || !notice.changedAt) return;
  if (now - notice.changedAt.toMillis() < SHOP_NOTICE_DELAY_MS) return;

  const shop = (await db.doc('settings/shop').get()).data() as ShopSettings | undefined;
  const current = shop?.isOpen ? 'open' : 'closed';
  // Bekleme sırasında geri alındıysa hiçbir şey gönderilmez
  if (current !== notice.state) {
    await noticeRef.set({ state: null, changedAt: null }, { merge: true });
    return;
  }

  if (notice.state === 'open') {
    const recent = notice.lastOpenSentAt && now - notice.lastOpenSentAt.toMillis() < SHOP_OPENED_MIN_GAP_MS;
    await noticeRef.set({ state: null, changedAt: null, ...(recent ? {} : { lastOpenSentAt: Timestamp.fromMillis(now) }) }, { merge: true });
    if (recent) return;
    await sendPush(await studentRecipients('shopOpened'), {
      title: 'Kantin açıldı',
      body: 'Uygulamadan sipariş verebilirsin.',
      type: 'shop_opened',
      channelId: 'general',
    });
  } else {
    await noticeRef.set({ state: null, changedAt: null }, { merge: true });
    await sendPush(await studentRecipients('shopClosed'), {
      title: 'Kantin kapandı',
      body: 'Kantin şu an kapalı.',
      type: 'shop_closed',
      channelId: 'quiet',
      silent: true,
    });
  }
  logger.info('Kantin bildirimi gönderildi', { state: notice.state });
}

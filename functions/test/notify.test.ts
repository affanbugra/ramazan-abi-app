// Duyuru, borç hatırlatması ve kantin açıldı/kapandı bildirimi testleri (emülatörde).
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { initializeApp as initAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore as getAdminDb, Timestamp } from 'firebase-admin/firestore';
import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { connectFunctionsEmulator, FunctionsError, getFunctions, httpsCallable } from 'firebase/functions';
import { processShopNotice, wantsNotice } from '../src/notify';

const PROJECT_ID = 'demo-ramazan-abi';
initAdminApp({ projectId: PROJECT_ID });
const adminDb = getAdminDb();
const adminAuth = getAdminAuth();

const app = initializeApp({ projectId: PROJECT_ID, apiKey: 'demo-key' }, 'notify-test');
const auth = getAuth(app);
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
const functions = getFunctions(app, 'europe-west1');
connectFunctionsEmulator(functions, '127.0.0.1', 5001);
const sendAnnouncement = httpsCallable<{ text: string; push?: boolean }, { id: string }>(functions, 'sendAnnouncement');
const sendDebtReminder = httpsCallable<{ uid: string }, { delivered: boolean }>(functions, 'sendDebtReminder');

const STUDENT = { email: 'duyuru-ogrenci@test.com', password: 'ogrenci123' };
const ADMIN = { email: 'duyuru-admin@test.com', password: 'kantin123' };
let studentUid = '';

async function expectError(promise: Promise<unknown>, code: string) {
  await assert.rejects(promise, (err: unknown) => {
    assert.ok(err instanceof FunctionsError);
    assert.equal(err.code, `functions/${code}`);
    return true;
  });
}

before(async () => {
  const student = await adminAuth.createUser(STUDENT);
  studentUid = student.uid;
  await adminDb.doc(`users/${studentUid}`).set({ name: 'Duyuru Öğrenci', role: 'student', status: 'active', pushTokens: [] });
  const admin = await adminAuth.createUser(ADMIN);
  await adminDb.doc(`users/${admin.uid}`).set({ name: 'Ramazan Özcan', announceAs: 'Ramazan abi', role: 'admin', status: 'active' });
});

describe('bildirim tercihleri', () => {
  it('varsayılanlar: duyuru ve açıldı açık, kapandı kapalı', () => {
    assert.equal(wantsNotice(undefined, 'announcements'), true);
    assert.equal(wantsNotice(undefined, 'shopOpened'), true);
    assert.equal(wantsNotice(undefined, 'shopClosed'), false);
    assert.equal(wantsNotice({ announcements: false }, 'announcements'), false);
    assert.equal(wantsNotice({ shopClosed: true }, 'shopClosed'), true);
  });
});

describe('duyuru', () => {
  it('öğrenci duyuru gönderemez', async () => {
    await signInWithEmailAndPassword(auth, STUDENT.email, STUDENT.password);
    await expectError(sendAnnouncement({ text: 'Merhaba' }), 'permission-denied');
    await signOut(auth);
  });

  it('yönetici duyurusu gönderen adıyla kaydedilir; boş metin reddedilir', async () => {
    await signInWithEmailAndPassword(auth, ADMIN.email, ADMIN.password);
    await expectError(sendAnnouncement({ text: '   ' }), 'invalid-argument');
    const { data } = await sendAnnouncement({ text: 'Yeni ürün: Tavuk Pilav', push: true });
    const doc = (await adminDb.doc(`announcements/${data.id}`).get()).data();
    assert.equal(doc?.text, 'Yeni ürün: Tavuk Pilav');
    assert.equal(doc?.senderName, 'Ramazan abi');
    assert.equal(doc?.pushed, true);
    await signOut(auth);
  });
});

describe('borç hatırlatması', () => {
  it('kutuya düşer, bildirim yoksa "ulaşmadı" döner, aynı gün ikinci kez gönderilmez', async () => {
    await signInWithEmailAndPassword(auth, ADMIN.email, ADMIN.password);
    const { data } = await sendDebtReminder({ uid: studentUid });
    assert.equal(data.delivered, false);
    const inbox = await adminDb.collection(`users/${studentUid}/inbox`).get();
    assert.equal(inbox.size, 1);
    assert.equal(inbox.docs[0].data().kind, 'debt');
    assert.equal(inbox.docs[0].data().senderName, 'Ramazan abi');
    assert.ok((await adminDb.doc(`users/${studentUid}`).get()).data()?.lastDebtReminderAt);
    await expectError(sendDebtReminder({ uid: studentUid }), 'already-exists');
    await signOut(auth);
  });
});

describe('kantin açıldı / kapandı', () => {
  const notice = () => adminDb.doc('system/shopNotice').get().then((s) => s.data());

  it('açılış 2 dk dolmadan gönderilmez, dolunca gönderilir; geri alınan değişiklik gitmez', async () => {
    const t0 = Date.now();
    await adminDb.doc('system/shopNotice').set({ state: 'open', changedAt: Timestamp.fromMillis(t0), lastOpenSentAt: null });
    await adminDb.doc('settings/shop').set({ isOpen: true }, { merge: true });

    await processShopNotice(t0 + 60_000);
    assert.equal((await notice())?.state, 'open');

    await processShopNotice(t0 + 3 * 60_000);
    const sent = await notice();
    assert.equal(sent?.state, null);
    assert.equal(sent?.lastOpenSentAt?.toMillis(), t0 + 3 * 60_000);

    // 30 dk içinde tekrar açılış: gönderilmez, son gönderim zamanı değişmez
    await adminDb.doc('system/shopNotice').set({ state: 'open', changedAt: Timestamp.fromMillis(t0 + 10 * 60_000) }, { merge: true });
    await processShopNotice(t0 + 13 * 60_000);
    assert.equal((await notice())?.lastOpenSentAt?.toMillis(), t0 + 3 * 60_000);

    // Kapatılıp 2 dk içinde geri açıldı: "kapandı" gitmez, bekleyen temizlenir
    await adminDb.doc('system/shopNotice').set({ state: 'closed', changedAt: Timestamp.fromMillis(t0 + 20 * 60_000) }, { merge: true });
    await processShopNotice(t0 + 23 * 60_000);
    assert.equal((await notice())?.state, null);
  });
});

describe('duyuru kalpleri', () => {
  async function waitFor<T>(read: () => Promise<T>, ok: (v: T) => boolean, ms = 8000): Promise<T> {
    const start = Date.now();
    for (;;) {
      const value = await read();
      if (ok(value) || Date.now() - start > ms) return value;
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  const count = async () => ((await adminDb.doc('announcements/kalp1').get()).data()?.heartCount as number | undefined) ?? 0;

  it('kalp atılınca/geri alınınca sayı sunucuda güncellenir', async () => {
    await adminDb.doc('announcements/kalp1').set({ text: 'Kalp testi', senderName: 'Ramazan abi', createdAt: Timestamp.now() });
    await adminDb.doc('announcements/kalp1/hearts/u1').set({ uid: 'u1', announcementId: 'kalp1', createdAt: Timestamp.now() });
    await adminDb.doc('announcements/kalp1/hearts/u2').set({ uid: 'u2', announcementId: 'kalp1', createdAt: Timestamp.now() });
    assert.equal(await waitFor(count, (c) => c === 2), 2);
    await adminDb.doc('announcements/kalp1/hearts/u1').delete();
    assert.equal(await waitFor(count, (c) => c === 1), 1);
  });
});

// Duyurulara kalp: announcements/{id}/hearts/{uid} (kişi başı bir kalp; kimin attığı kimseye gösterilmez).
// Sayı sunucuda tutulur: kalp eklenince/silinince alt koleksiyon yeniden sayılır (tekrarlanan tetiklemede de doğru kalır).
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onDocumentCreated, onDocumentDeleted } from 'firebase-functions/firestore';

async function recount(announcementId: string): Promise<void> {
  const db = getFirestore();
  const ref = db.doc(`announcements/${announcementId}`);
  const snap = await ref.get();
  if (!snap.exists) return; // duyuru silinmiş
  const count = (await ref.collection('hearts').count().get()).data().count;
  await ref.update({ heartCount: count });
  logger.info('Kalp sayısı güncellendi', { announcementId, count });
}

export const onHeartCreated = onDocumentCreated('announcements/{announcementId}/hearts/{uid}', (event) =>
  recount(event.params.announcementId),
);

export const onHeartDeleted = onDocumentDeleted('announcements/{announcementId}/hearts/{uid}', (event) =>
  recount(event.params.announcementId),
);

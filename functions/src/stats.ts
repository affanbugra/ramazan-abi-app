// Kapanan siparişin günlük istatistiğe ve öğrencinin aylık özetine işlenmesi (PROJE.md 8.5).
// Gün sınırı 03:00 (businessDate). Teslim edilmeyen siparişler ciroya girmez.
import { FieldValue, getFirestore, type DocumentReference, type Firestore } from 'firebase-admin/firestore';
import type { CategoryDoc, OrderDoc, OrderItem, ProductDoc } from './models';
import { OTHER_CATEGORY, summarizeOrder, type CategoryRef, type OrderSummary } from './statsModel';
import { businessDate } from './time';

const CLOSED = new Set(['delivered', 'no_show', 'cancelled', 'rejected']);

export function isClosed(status: string): boolean {
  return CLOSED.has(status);
}

/** Kalemlerin kategorilerini bulur: kalemde yazılıysa o, yoksa ürünün güncel kategorisi, o da yoksa "Diğer". */
export async function loadCategoryLookup(
  db: Firestore,
  items: OrderItem[],
  read: (ref: DocumentReference) => Promise<FirebaseFirestore.DocumentSnapshot>,
): Promise<(item: OrderItem) => CategoryRef> {
  const productIds = [...new Set(items.filter((i) => !i.categoryId).map((i) => i.productId))];
  const productCategory = new Map<string, string>();
  for (const id of productIds) {
    const snap = await read(db.doc(`products/${id}`));
    const categoryId = (snap.data() as ProductDoc | undefined)?.categoryId;
    if (categoryId) productCategory.set(id, categoryId);
  }
  const categoryIds = [
    ...new Set(items.map((i) => i.categoryId ?? productCategory.get(i.productId)).filter((c): c is string => !!c)),
  ];
  const names = new Map<string, string>();
  for (const id of categoryIds) {
    const snap = await read(db.doc(`categories/${id}`));
    const name = (snap.data() as CategoryDoc | undefined)?.name;
    if (name) names.set(id, name);
  }
  return (item) => {
    const id = item.categoryId ?? productCategory.get(item.productId);
    const name = id ? names.get(id) : undefined;
    return id && name ? { id, name } : OTHER_CATEGORY;
  };
}

/** dailyStats/{date} için artış alanları (teslim edilen sipariş). */
export function dailyDeliveredUpdate(s: OrderSummary): Record<string, unknown> {
  const byItem: Record<string, unknown> = {};
  const byCategory: Record<string, unknown> = {};
  const byProduct: Record<string, unknown> = {};
  for (const l of s.lines) {
    byItem[l.key] = { name: l.name, productId: l.productId, qty: FieldValue.increment(l.qty), revenue: FieldValue.increment(l.revenue) };
    const cat = (byCategory[l.category.id] ??= { name: l.category.name, qty: 0, revenue: 0 }) as { name: string; qty: number; revenue: number };
    cat.qty += l.qty;
    cat.revenue += l.revenue;
    const prod = (byProduct[l.productId] ??= { name: l.productName, qty: 0, revenue: 0 }) as { name: string; qty: number; revenue: number };
    prod.qty += l.qty;
    prod.revenue += l.revenue;
  }
  const inc = (o: Record<string, unknown>) =>
    Object.fromEntries(
      Object.entries(o).map(([k, v]) => {
        const e = v as { name: string; qty: number; revenue: number };
        return [k, { name: e.name, qty: FieldValue.increment(e.qty), revenue: FieldValue.increment(e.revenue) }];
      }),
    );
  const update: Record<string, unknown> = {
    date: s.date,
    delivered: FieldValue.increment(1),
    revenue: FieldValue.increment(s.total),
    byItem,
    byCategory: inc(byCategory),
    byProduct: inc(byProduct),
    byHour: { [s.hour]: FieldValue.increment(1) },
    byHourRevenue: { [s.hour]: FieldValue.increment(s.total) },
  };
  if (s.prepMinutes !== null) {
    update.prepMinutesSum = FieldValue.increment(s.prepMinutes);
    update.prepCount = FieldValue.increment(1);
  }
  return update;
}

/** userStats/{uid}/months/{yyyy-mm} için artış alanları (öğrencinin teslim edilen siparişi). */
export function userMonthUpdate(s: OrderSummary): Record<string, unknown> {
  const items: Record<string, unknown> = {};
  const cats: Record<string, number> = {};
  const itemNames: Record<string, string> = {};
  const catNames: Record<string, string> = {};
  for (const l of s.lines) {
    items[l.key] = FieldValue.increment(l.qty);
    cats[l.category.id] = (cats[l.category.id] ?? 0) + l.revenue;
    itemNames[l.key] = l.name;
    catNames[l.category.id] = l.category.name;
  }
  return {
    month: s.month,
    spent: FieldValue.increment(s.total),
    count: FieldValue.increment(1),
    itemNames,
    catNames,
    days: {
      [s.date]: {
        spent: FieldValue.increment(s.total),
        count: FieldValue.increment(1),
        items,
        cats: Object.fromEntries(Object.entries(cats).map(([k, v]) => [k, FieldValue.increment(v)])),
      },
    },
  };
}

/**
 * Transaction içinde: sipariş hâlâ işlenmemişse dailyStats + öğrenci aylık özeti + kullanıcı sayaçları
 * güncellenir ve statsApplied=true yazılır. Tetikleyici iki kez çalışsa bile istatistik bir kez sayılır.
 */
export async function applyStats(orderRef: DocumentReference): Promise<void> {
  const db = getFirestore();
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    const order = snap.data() as OrderDoc | undefined;
    if (!order || order.statsApplied || !isClosed(order.status)) return;

    const date = businessDate(order.createdAt.toDate());
    const statsRef = db.doc(`dailyStats/${date}`);
    const userRef = db.doc(`users/${order.userId}`);
    const userSnap = await tx.get(userRef);
    const categoryOf = order.status === 'delivered' ? await loadCategoryLookup(db, order.items, (ref) => tx.get(ref)) : null;

    // İç içe obje + increment: ürün id'lerinde tire olduğu için noktalı alan yolu kullanılmaz
    if (order.status === 'delivered' && categoryOf) {
      const summary = summarizeOrder(order, categoryOf);
      tx.set(statsRef, dailyDeliveredUpdate(summary), { merge: true });
      if (userSnap.exists) {
        tx.update(userRef, { orderCount: FieldValue.increment(1) });
        tx.set(db.doc(`userStats/${order.userId}/months/${summary.month}`), userMonthUpdate(summary), { merge: true });
      }
    } else if (order.status === 'no_show') {
      tx.set(statsRef, { date, noShow: FieldValue.increment(1) }, { merge: true });
      if (userSnap.exists) tx.update(userRef, { noShowCount: FieldValue.increment(1) });
    } else if (order.status === 'cancelled') {
      tx.set(statsRef, { date, cancelled: FieldValue.increment(1) }, { merge: true });
    } else if (order.status === 'rejected') {
      tx.set(statsRef, { date, rejected: FieldValue.increment(1) }, { merge: true });
    }
    tx.update(orderRef, { statsApplied: true });
  });
}

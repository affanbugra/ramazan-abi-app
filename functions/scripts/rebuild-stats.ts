// Geçmiş istatistikleri kapanmış siparişlerden yeniden hesaplar (sürüm 1.2: 03:00 gün sınırı,
// çeşit/kategori kırılımı, öğrenci aylık özetleri).
// Kullanım (functions/ içinde):
//   npm run rebuild-stats            → sadece hesaplar ve eski/yeni toplamları karşılaştırır, hiçbir şey yazmaz
//   npm run rebuild-stats -- --apply → toplamlar tutuyorsa ve kantin kapalıysa dailyStats + userStats'ı yeniden yazar
//   --accept-diff                     → toplam farkı incelenip kabul edildiyse (ör. kapandıktan sonra durumu değiştirilen sipariş)
// Toplam ciro ve teslim sayısı değişmez; yalnız gece 00:00-03:00 siparişleri önceki güne kayar.
import { parseArgs } from 'node:util';
import { getFirestore, type DocumentData, type Firestore } from 'firebase-admin/firestore';
import { initAdmin } from './init-admin';
import type { CategoryDoc, OrderDoc, ProductDoc, ShopSettings } from '../src/models';
import { OTHER_CATEGORY, summarizeOrder, type CategoryRef } from '../src/statsModel';
import { isClosed } from '../src/stats';
import { businessDate } from '../src/time';

type Counter = { name: string; qty: number; revenue: number };
interface Daily {
  date: string;
  delivered: number;
  revenue: number;
  noShow: number;
  cancelled: number;
  rejected: number;
  prepMinutesSum: number;
  prepCount: number;
  byHour: Record<string, number>;
  byHourRevenue: Record<string, number>;
  byItem: Record<string, Counter & { productId: string }>;
  byCategory: Record<string, Counter>;
  byProduct: Record<string, Counter>;
}
interface Month {
  month: string;
  spent: number;
  count: number;
  itemNames: Record<string, string>;
  catNames: Record<string, string>;
  days: Record<string, { spent: number; count: number; items: Record<string, number>; cats: Record<string, number> }>;
}

function emptyDaily(date: string): Daily {
  return { date, delivered: 0, revenue: 0, noShow: 0, cancelled: 0, rejected: 0, prepMinutesSum: 0, prepCount: 0, byHour: {}, byHourRevenue: {}, byItem: {}, byCategory: {}, byProduct: {} };
}

async function categoryLookup(db: Firestore) {
  const [products, categories] = await Promise.all([db.collection('products').get(), db.collection('categories').get()]);
  const productCategory = new Map(products.docs.map((d) => [d.id, (d.data() as ProductDoc).categoryId]));
  const names = new Map(categories.docs.map((d) => [d.id, (d.data() as CategoryDoc).name]));
  return (item: OrderDoc['items'][number]): CategoryRef => {
    const id = item.categoryId ?? productCategory.get(item.productId);
    const name = id ? names.get(id) : undefined;
    return id && name ? { id, name } : OTHER_CATEGORY;
  };
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: { apply: { type: 'boolean', default: false }, 'accept-diff': { type: 'boolean', default: false } },
  });
  initAdmin();
  const db = getFirestore();
  const categoryOf = await categoryLookup(db);

  const orders = await db.collection('orders').where('statsApplied', '==', true).get();
  const daily = new Map<string, Daily>();
  const months = new Map<string, Month>(); // key: `${uid}|${month}`
  const day = (date: string) => daily.get(date) ?? (daily.set(date, emptyDaily(date)), daily.get(date)!);

  for (const doc of orders.docs) {
    const order = doc.data() as OrderDoc;
    if (!isClosed(order.status)) continue;
    const date = businessDate(order.createdAt.toDate());
    const d = day(date);
    if (order.status === 'no_show') d.noShow++;
    else if (order.status === 'cancelled') d.cancelled++;
    else if (order.status === 'rejected') d.rejected++;
    if (order.status !== 'delivered') continue;

    const s = summarizeOrder(order, categoryOf);
    d.delivered++;
    d.revenue += s.total;
    d.byHour[s.hour] = (d.byHour[s.hour] ?? 0) + 1;
    d.byHourRevenue[s.hour] = (d.byHourRevenue[s.hour] ?? 0) + s.total;
    if (s.prepMinutes !== null) {
      d.prepMinutesSum += s.prepMinutes;
      d.prepCount++;
    }
    const key = `${order.userId}|${s.month}`;
    const m = months.get(key) ?? { month: s.month, spent: 0, count: 0, itemNames: {}, catNames: {}, days: {} };
    months.set(key, m);
    m.spent += s.total;
    m.count++;
    const md = (m.days[s.date] ??= { spent: 0, count: 0, items: {}, cats: {} });
    md.spent += s.total;
    md.count++;
    for (const l of s.lines) {
      const it = (d.byItem[l.key] ??= { name: l.name, productId: l.productId, qty: 0, revenue: 0 });
      it.qty += l.qty;
      it.revenue += l.revenue;
      const c = (d.byCategory[l.category.id] ??= { name: l.category.name, qty: 0, revenue: 0 });
      c.qty += l.qty;
      c.revenue += l.revenue;
      const p = (d.byProduct[l.productId] ??= { name: l.productName, qty: 0, revenue: 0 });
      p.qty += l.qty;
      p.revenue += l.revenue;
      md.items[l.key] = (md.items[l.key] ?? 0) + l.qty;
      md.cats[l.category.id] = (md.cats[l.category.id] ?? 0) + l.revenue;
      m.itemNames[l.key] = l.name;
      m.catNames[l.category.id] = l.category.name;
    }
  }

  // Eski ile karşılaştır
  const oldStats = await db.collection('dailyStats').get();
  const sum = (docs: DocumentData[], f: string) => docs.reduce((a, x) => a + (Number(x[f]) || 0), 0);
  const oldDocs = oldStats.docs.map((d) => d.data());
  const newDocs = [...daily.values()];
  const report = {
    orders: orders.size,
    oldDays: oldStats.size,
    newDays: daily.size,
    oldRevenue: sum(oldDocs, 'revenue'),
    newRevenue: sum(newDocs as unknown as DocumentData[], 'revenue'),
    oldDelivered: sum(oldDocs, 'delivered'),
    newDelivered: sum(newDocs as unknown as DocumentData[], 'delivered'),
    oldClosedOther: sum(oldDocs, 'noShow') + sum(oldDocs, 'cancelled') + sum(oldDocs, 'rejected'),
    newClosedOther: sum(newDocs as unknown as DocumentData[], 'noShow') + sum(newDocs as unknown as DocumentData[], 'cancelled') + sum(newDocs as unknown as DocumentData[], 'rejected'),
    studentMonths: months.size,
  };
  console.log(JSON.stringify(report, null, 2));
  const shifted = oldDocs.filter((o) => {
    const n = daily.get(String(o.date));
    return !n || n.revenue !== (Number(o.revenue) || 0);
  }).length;
  console.log(`Cirosu değişen gün sayısı (03:00 kaydırması): ${shifted}`);

  const totalsMatch =
    report.oldRevenue === report.newRevenue && report.oldDelivered === report.newDelivered && report.oldClosedOther === report.newClosedOther;
  if (!totalsMatch && !values['accept-diff']) {
    console.error('Toplamlar tutmuyor; hiçbir şey yazılmadı. Farkı incele (kabul edilecekse --accept-diff).');
    process.exitCode = 1;
    return;
  }
  if (!values.apply) {
    console.log('Deneme modu: hiçbir şey yazılmadı. Yazmak için --apply.');
    return;
  }
  const shop = (await db.doc('settings/shop').get()).data() as ShopSettings | undefined;
  // Kantin kapalıysa ya da siparişler durdurulmuş ve açık sipariş yoksa güvenli (istatistiğe yarışan yazım olmaz)
  const openOrders = await db.collection('orders').where('status', 'in', ['pending', 'preparing', 'ready']).count().get();
  const quiet = !shop?.isOpen || (shop?.ordersPaused === true && openOrders.data().count === 0);
  if (!quiet) {
    console.error('Kantin açık ve sipariş alıyor (ya da açık sipariş var): yarış olmasın diye yazılmadı. Kantin kapalıyken ya da siparişler durdurulup açık sipariş kalmayınca tekrar çalıştır.');
    process.exitCode = 1;
    return;
  }

  const writer = db.bulkWriter();
  for (const d of oldStats.docs) if (!daily.has(d.id)) writer.delete(d.ref);
  for (const d of newDocs) writer.set(db.doc(`dailyStats/${d.date}`), d);
  const oldMonths = await db.collectionGroup('months').get();
  for (const d of oldMonths.docs) if (d.ref.path.startsWith('userStats/')) writer.delete(d.ref);
  await writer.flush();
  const writer2 = db.bulkWriter();
  for (const [key, m] of months) writer2.set(db.doc(`userStats/${key.split('|')[0]}/months/${m.month}`), m);
  await writer2.close();
  console.log(`Yazıldı: ${daily.size} gün, ${months.size} öğrenci-ay.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

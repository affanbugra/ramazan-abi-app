// İstatistiklere giren bir siparişin özeti. Hem tetikleyici (applyStats) hem de geçmişi yeniden
// hesaplayan script (rebuild-stats) aynı kuralı kullanır; rakamlar iki yolda da aynı çıkar.
import type { OrderDoc, OrderItem } from './models';
import { orderItemName } from './orderName';
import { businessDate, istanbulHour } from './time';

export const OTHER_CATEGORY = { id: 'diger', name: 'Diğer' };

export interface CategoryRef {
  id: string;
  name: string;
}

/** Kategori bulunamazsa (ürün/kategori silinmiş) "Diğer" sayılır. */
export type CategoryLookup = (item: OrderItem) => CategoryRef;

export interface OrderLine {
  key: string; // `${productId}~${variantId}`: çeşit düzeyi
  productId: string;
  productName: string; // "Yumurta" (1.1 raporları ürün düzeyinde okur)
  name: string; // "Sucuklu Yumurta"
  qty: number;
  revenue: number;
  category: CategoryRef;
}

export interface OrderSummary {
  date: string; // iş günü (03:00)
  month: string; // "2026-11"
  hour: string; // gerçek saat "00".."23"
  total: number;
  prepMinutes: number | null;
  lines: OrderLine[];
}

export function itemKey(productId: string, variantId: string): string {
  return `${productId}~${variantId}`;
}

/** Siparişte görünen ad; 1.1 öncesi kalemlerde aynı kuralla üretilir. */
export function itemDisplayName(item: OrderItem): string {
  return item.displayName ?? orderItemName(item.productName, item.variantName, item.variantName === 'Standart' ? 1 : 2);
}

export function summarizeOrder(order: OrderDoc, categoryOf: CategoryLookup): OrderSummary {
  const created = order.createdAt.toDate();
  const date = businessDate(created);
  const byKey = new Map<string, OrderLine>();
  for (const item of order.items) {
    const key = itemKey(item.productId, item.variantId);
    const existing = byKey.get(key);
    if (existing) {
      existing.qty += item.qty;
      existing.revenue += item.qty * item.unitPrice;
      continue;
    }
    byKey.set(key, {
      key,
      productId: item.productId,
      productName: item.productName,
      name: itemDisplayName(item),
      qty: item.qty,
      revenue: item.qty * item.unitPrice,
      category: categoryOf(item),
    });
  }
  let prepMinutes: number | null = null;
  if (order.acceptedAt && order.readyAt) {
    const minutes = (order.readyAt.toMillis() - order.acceptedAt.toMillis()) / 60_000;
    prepMinutes = Math.max(0, Math.round(minutes * 10) / 10);
  }
  return {
    date,
    month: date.slice(0, 7),
    hour: istanbulHour(created),
    total: order.total,
    prepMinutes,
    lines: [...byKey.values()],
  };
}

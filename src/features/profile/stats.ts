// Öğrencinin istatistikleri: userStats/{uid}/months (sunucu yazar; yılda ~12 doküman, tek dinleyici).
// Dönem hesapları kantinci raporlarıyla aynı (iş günü 03:00, hafta Pzt-Paz, takvim ayı).
import { orderBy, query } from 'firebase/firestore';
import { typedCollection } from '@/lib/firebase';
import { useLiveCollection } from '@/lib/useFirestore';
import type { DailyStats, UserMonthStats, WithId } from '@/types/models';
import type { PeriodRange } from '@/features/reports/api';
import type { Slice } from '@/features/reports/charts';

export function useMyMonthStats(uid: string | null) {
  return useLiveCollection(uid ? `my-stats-${uid}` : null, () =>
    query(typedCollection<UserMonthStats>(`userStats/${uid}/months`), orderBy('month')),
  );
}

interface DayRow {
  date: string;
  spent: number;
  count: number;
  items: Record<string, number>;
  cats: Record<string, number>;
}

function allDays(months: WithId<UserMonthStats>[]): DayRow[] {
  return months.flatMap((m) =>
    Object.entries(m.days ?? {}).map(([date, d]) => ({ date, spent: d.spent ?? 0, count: d.count ?? 0, items: d.items ?? {}, cats: d.cats ?? {} })),
  );
}

export interface MyStats {
  spent: number;
  count: number;
  /** Rapor sütunları için gün satırları (DailyStats biçiminde: revenue = harcama, delivered = sipariş) */
  days: Partial<DailyStats>[];
  top: { key: string; name: string; qty: number }[];
  categories: Slice[];
  favorite: string | null;
}

export function buildMyStats(months: WithId<UserMonthStats>[], range: PeriodRange, topCount: number): MyStats {
  const itemNames: Record<string, string> = {};
  const catNames: Record<string, string> = {};
  for (const m of months) {
    Object.assign(itemNames, m.itemNames ?? {});
    Object.assign(catNames, m.catNames ?? {});
  }
  const every = allDays(months);
  const inRange = every.filter((d) => (!range.start || d.date >= range.start) && (!range.end || d.date <= range.end));

  const sumItems = (rows: DayRow[]) => {
    const totals = new Map<string, number>();
    for (const r of rows) for (const [k, q] of Object.entries(r.items)) totals.set(k, (totals.get(k) ?? 0) + q);
    // Aynı ad (farklı ürün kimliği) tek satırda birleşir
    const byName = new Map<string, { key: string; name: string; qty: number }>();
    for (const [key, qty] of totals) {
      const name = itemNames[key] ?? key;
      const prev = byName.get(name);
      byName.set(name, { key: prev?.key ?? key, name, qty: (prev?.qty ?? 0) + qty });
    }
    return [...byName.values()].sort((a, b) => b.qty - a.qty);
  };

  const cats = new Map<string, number>();
  for (const r of inRange) for (const [k, v] of Object.entries(r.cats)) cats.set(k, (cats.get(k) ?? 0) + v);

  return {
    spent: inRange.reduce((s, d) => s + d.spent, 0),
    count: inRange.reduce((s, d) => s + d.count, 0),
    days: inRange.map((d) => ({ date: d.date, revenue: d.spent, delivered: d.count })),
    top: sumItems(inRange).slice(0, topCount),
    categories: [...cats.entries()].map(([key, value]) => ({ key, name: catNames[key] ?? 'Diğer', value })),
    favorite: sumItems(every)[0]?.name ?? null,
  };
}

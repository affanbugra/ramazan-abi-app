// Kantinci raporları: dönem (Gün / Hafta / Ay / Tümü), sütunlar, kategori ve en çok satanlar.
// dailyStats doküman id'leri iş günüdür (03:00'te başlar).
import { orderBy, query, where } from 'firebase/firestore';
import { typedCollection } from '@/lib/firebase';
import { useLiveCollection } from '@/lib/useFirestore';
import type { CategoryDoc, DailyStats, ProductDoc, WithId } from '@/types/models';
import {
  addDays,
  addMonths,
  businessDate,
  dayLabel,
  dayLabelWithWeekday,
  daysInMonth,
  monthLabel,
  monthOf,
  monthShort,
  weekLabel,
  weekStart,
  WEEKDAYS_SHORT,
} from '@/utils/businessDay';
import type { Bar, Slice } from './charts';

export type Period = 'day' | 'week' | 'month' | 'all';

export const PERIODS: { key: Period; label: string }[] = [
  { key: 'day', label: 'Gün' },
  { key: 'week', label: 'Hafta' },
  { key: 'month', label: 'Ay' },
  { key: 'all', label: 'Tümü' },
];

export interface PeriodRange {
  start: string | null; // Tümü'de null
  end: string | null;
  label: string;
  canNext: boolean;
}

/** Seçili dönemin tarih aralığı ve başlığı. `anchor`: o dönemin içinden herhangi bir iş günü. */
export function periodRange(period: Period, anchor: string, today = businessDate()): PeriodRange {
  switch (period) {
    case 'day':
      return {
        start: anchor,
        end: anchor,
        label: anchor === today ? `Bugün, ${dayLabel(anchor)}` : anchor === addDays(today, -1) ? `Dün, ${dayLabel(anchor)}` : dayLabelWithWeekday(anchor),
        canNext: anchor < today,
      };
    case 'week': {
      const start = weekStart(anchor);
      const current = start === weekStart(today);
      return { start, end: addDays(start, 6), label: current ? `Bu hafta · ${weekLabel(start)}` : weekLabel(start), canNext: !current };
    }
    case 'month': {
      const month = monthOf(anchor);
      return {
        start: `${month}-01`,
        end: `${month}-${String(daysInMonth(month)).padStart(2, '0')}`,
        label: monthLabel(month),
        canNext: month < monthOf(today),
      };
    }
    default:
      return { start: null, end: null, label: 'Başlangıçtan beri', canNext: false };
  }
}

/** ‹ / › ile bir önceki/sonraki döneme */
export function shiftAnchor(period: Period, anchor: string, dir: -1 | 1): string {
  if (period === 'day') return addDays(anchor, dir);
  if (period === 'week') return addDays(weekStart(anchor), dir * 7);
  if (period === 'month') return `${addMonths(monthOf(anchor), dir)}-01`;
  return anchor;
}

export function useDailyStatsRange(range: PeriodRange) {
  const key = `stats-${range.start ?? 'all'}-${range.end ?? 'all'}`;
  return useLiveCollection(key, () =>
    range.start && range.end
      ? query(typedCollection<DailyStats>('dailyStats'), where('date', '>=', range.start), where('date', '<=', range.end), orderBy('date'))
      : query(typedCollection<DailyStats>('dailyStats'), orderBy('date')),
  );
}

// İş gününün saat sırası: 03..23, 00..02
const BUSINESS_HOURS = Array.from({ length: 24 }, (_, i) => String((i + 3) % 24).padStart(2, '0'));

/** Seçili döneme göre sütunlar: Gün→saatler, Hafta→günler, Ay→haftalar, Tümü→aylar */
export function buildBars(period: Period, range: PeriodRange, days: Partial<DailyStats>[], today = businessDate()): Bar[] {
  const byDate = new Map(days.map((d) => [d.date ?? '', d]));
  const dayValue = (date: string) => ({ value: byDate.get(date)?.revenue ?? 0, count: byDate.get(date)?.delivered ?? 0 });

  if (period === 'day') {
    const d = days[0];
    const counts = d?.byHour ?? {};
    const revenue = d?.byHourRevenue;
    const active = BUSINESS_HOURS.map((h, i) => ((counts[h] ?? 0) > 0 ? i : -1)).filter((i) => i >= 0);
    if (active.length === 0) return [];
    const from = Math.min(...active);
    const to = Math.max(...active);
    return BUSINESS_HOURS.slice(from, to + 1).map((h) => ({
      key: h,
      label: h,
      // 1.2 öncesi günlerde saat başı ciro yok: boy sipariş sayısına göre
      value: revenue ? revenue[h] ?? 0 : counts[h] ?? 0,
      count: counts[h] ?? 0,
    }));
  }

  if (period === 'week' && range.start) {
    return WEEKDAYS_SHORT.map((label, i) => {
      const date = addDays(range.start as string, i);
      return { key: date, label, ...dayValue(date), current: date === today };
    });
  }

  if (period === 'month' && range.start && range.end) {
    const bars: Bar[] = [];
    let date = range.start;
    while (date <= range.end) {
      const week = weekStart(date);
      const last = [addDays(week, 6), range.end].sort()[0];
      let value = 0;
      let count = 0;
      for (let d = date; d <= last; d = addDays(d, 1)) {
        value += dayValue(d).value;
        count += dayValue(d).count;
      }
      const first = Number(date.slice(8));
      const lastDay = Number(last.slice(8));
      bars.push({ key: date, label: first === lastDay ? String(first) : `${first}-${lastDay}`, value, count, current: today >= date && today <= last });
      date = addDays(last, 1);
    }
    return bars;
  }

  // Tümü: ilk kayıtlı aydan bu aya kadar her ay
  const months = new Map<string, { value: number; count: number }>();
  for (const d of days) {
    const m = monthOf(d.date ?? '');
    const prev = months.get(m) ?? { value: 0, count: 0 };
    months.set(m, { value: prev.value + (d.revenue ?? 0), count: prev.count + (d.delivered ?? 0) });
  }
  const first = [...months.keys()].sort()[0];
  if (!first) return [];
  const bars: Bar[] = [];
  for (let m = first; m <= monthOf(today); m = addMonths(m, 1)) {
    bars.push({ key: m, label: monthShort(m), ...(months.get(m) ?? { value: 0, count: 0 }), current: m === monthOf(today) });
  }
  return bars;
}

export interface Report {
  revenue: number;
  delivered: number;
  avgPrepMinutes: number | null;
  categories: Slice[];
  top: { key: string; name: string; qty: number }[];
}

/**
 * Dönem özeti. 1.2 öncesi günlerde çeşit/kategori kırılımı yoksa ürün düzeyine ve ürünün güncel
 * kategorisine düşülür; bulunamayan "Diğer".
 */
export function buildReport(
  days: Partial<DailyStats>[],
  products: WithId<ProductDoc>[],
  categories: WithId<CategoryDoc>[],
  topCount: number,
): Report {
  const categoryOfProduct = new Map(products.map((p) => [p.id, p.categoryId]));
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));
  let revenue = 0;
  let delivered = 0;
  let prepSum = 0;
  let prepCount = 0;
  const cats = new Map<string, Slice>();
  const items = new Map<string, { key: string; name: string; qty: number }>();
  const addCat = (key: string, name: string, value: number) => {
    const prev = cats.get(key);
    cats.set(key, { key, name: categoryName.get(key) ?? name, value: (prev?.value ?? 0) + value });
  };

  for (const d of days) {
    revenue += d.revenue ?? 0;
    delivered += d.delivered ?? 0;
    prepSum += d.prepMinutesSum ?? 0;
    prepCount += d.prepCount ?? 0;
    if (d.byCategory) {
      for (const [id, c] of Object.entries(d.byCategory)) addCat(id, c.name, c.revenue);
    } else {
      for (const [productId, p] of Object.entries(d.byProduct ?? {})) {
        const catId = categoryOfProduct.get(productId);
        if (catId && categoryName.has(catId)) addCat(catId, categoryName.get(catId) as string, p.revenue);
        else addCat('diger', 'Diğer', p.revenue);
      }
    }
    // Çeşit düzeyi varsa o ("Sucuklu Yumurta"), yoksa ürün düzeyi; aynı ad tek satırda birleşir
    const source = d.byItem ?? d.byProduct ?? {};
    for (const [key, it] of Object.entries(source)) {
      const prev = items.get(it.name);
      items.set(it.name, { key: prev?.key ?? key, name: it.name, qty: (prev?.qty ?? 0) + it.qty });
    }
  }

  return {
    revenue,
    delivered,
    avgPrepMinutes: prepCount > 0 ? Math.round(prepSum / prepCount) : null,
    categories: [...cats.values()],
    top: [...items.values()].sort((a, b) => b.qty - a.qty).slice(0, topCount),
  };
}

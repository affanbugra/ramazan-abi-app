// İş günü ve dönem hesapları (İstanbul saati). Kantinin günü gece 03:00'te biter:
// 00:00-02:59 arası önceki güne sayılır (functions/src/time.ts ile AYNI kural).
const DATE_FORMAT = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' });
const HOUR_FORMAT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', hourCycle: 'h23' });

export const BUSINESS_DAY_START_HOUR = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

/** İstanbul tarihi "YYYY-MM-DD" */
export function istanbulDate(date: Date): string {
  return DATE_FORMAT.format(date);
}

/** İstanbul saati 0-23 */
export function istanbulHour(date: Date): number {
  return Number(HOUR_FORMAT.format(date));
}

/** İş günü "YYYY-MM-DD" (03:00'te başlar) */
export function businessDate(date: Date = new Date()): string {
  return istanbulDate(new Date(date.getTime() - BUSINESS_DAY_START_HOUR * 60 * 60 * 1000));
}

/** "YYYY-MM-DD" → o iş gününün başlangıç anı (İstanbul 03:00; Türkiye UTC+3, yaz saati yok). */
export function businessDayStart(date: string): Date {
  return new Date(`${date}T03:00:00+03:00`);
}

/** Takvim günü ekle: "2026-11-30" + 1 → "2026-12-01" */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  return new Date(d.getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

/** Haftanın günü: 0 = Pazartesi … 6 = Pazar */
export function weekdayIndex(date: string): number {
  return (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
}

/** Tarihin içinde olduğu haftanın Pazartesi'si */
export function weekStart(date: string): string {
  return addDays(date, -weekdayIndex(date));
}

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

/** "2026-11" → ayın gün sayısı */
export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const MONTHS_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const WEEKDAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
export const WEEKDAYS_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

/** "2026-11-22" → "22 Kasım" */
export function dayLabel(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

/** "2026-11-22" → "22 Kasım Pazar" */
export function dayLabelWithWeekday(date: string): string {
  return `${dayLabel(date)} ${WEEKDAYS[weekdayIndex(date)]}`;
}

/** "2026-11" → "Kasım 2026" */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function monthShort(month: string): string {
  return MONTHS_SHORT[Number(month.split('-')[1]) - 1];
}

/** Haftanın etiketi: "17-23 Kasım" ya da "28 Eki - 3 Kas" */
export function weekLabel(monday: string): string {
  const sunday = addDays(monday, 6);
  const [, m1, d1] = monday.split('-').map(Number);
  const [, m2, d2] = sunday.split('-').map(Number);
  return m1 === m2 ? `${d1}-${d2} ${MONTHS[m1 - 1]}` : `${d1} ${MONTHS_SHORT[m1 - 1]} - ${d2} ${MONTHS_SHORT[m2 - 1]}`;
}

/** Sabah saatleri mi (03:00-18:00): sabah kategorileri başta durur */
export function isMorningNow(now: Date = new Date()): boolean {
  const h = istanbulHour(now);
  return h >= BUSINESS_DAY_START_HOUR && h < 18;
}

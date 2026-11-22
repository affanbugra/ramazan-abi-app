// Gün hesapları Europe/Istanbul saatine göre (PROJE.md 8)
const DATE_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Istanbul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Örn. "2026-10-21" */
export function istanbulDate(date: Date): string {
  return DATE_FORMAT.format(date);
}

const HOUR_FORMAT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', hourCycle: 'h23' });

/** İstanbul saatine göre "08".."23" */
export function istanbulHour(date: Date): string {
  return HOUR_FORMAT.format(date).padStart(2, '0');
}

/** Kantinin günü gece 03:00'te biter: 00:00-02:59 arası önceki güne sayılır. */
export const BUSINESS_DAY_START_HOUR = 3;

/** İş günü: İstanbul saatine göre, 03:00'te başlayan gün. Örn. 22 Kas 01:30 → "2026-11-21" */
export function businessDate(date: Date): string {
  return istanbulDate(new Date(date.getTime() - BUSINESS_DAY_START_HOUR * 60 * 60 * 1000));
}

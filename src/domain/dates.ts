// Dates travel as 'YYYY-MM-DD' text, so no time zone can move them to another day.

/** '26/11/2026' → '2026-11-26'. Rejects impossible dates such as 31/02. */
export function parseDate(text: string): string | null {
  const match = text.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!match) return null;
  const [, day, month, year] = match;
  const iso = `${year}-${month!.padStart(2, '0')}-${day!.padStart(2, '0')}`;
  return isRealDate(iso) ? iso : null;
}

export function isRealDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const date = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso;
}

const DAY = 86_400_000;
const inSpain = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' });

/** The day it was in Spain, whatever time zone the server runs in. */
export const dayInSpain = (moment: Date) => inSpain.format(moment);
export const today = () => dayInSpain(new Date());

export const addDays = (iso: string, days: number) =>
  new Date(Date.parse(iso) + days * DAY).toISOString().slice(0, 10);

export const daysUntil = (iso: string, start = today()) =>
  Math.round((Date.parse(iso) - Date.parse(start)) / DAY);

/** '2026-11-26' → '26/11/2026' */
export const showDate = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2026-11-26' → '26 Nov' */
export function shortDate(iso: string) {
  const [, month, day] = iso.split('-').map(Number);
  return `${day} ${MONTHS[month! - 1]}`;
}

/** '1,234.56' or '1.234,56' → 123456. Returns null if it is not an amount. */
export function toCents(text: string): number | null {
  const clean = text.replace(/[€\s]/g, '');
  const match = clean.match(
    /^(\d{1,3}(?:,\d{3})+|\d{1,3}(?:\.\d{3})+|\d{1,7})(?:([.,])(\d{1,2}))?$/,
  );
  if (!match) return null;
  const [, whole, decimalSign, decimals = ''] = match;
  // One sign cannot group thousands and mark decimals in the same amount.
  if (decimalSign && whole!.includes(decimalSign)) return null;
  return Number(whole!.replace(/[.,]/g, '')) * 100 + Number(decimals.padEnd(2, '0'));
}

/** 123456 → '1,234.56' */
export function toText(cents: number | null): string {
  if (cents === null) return '';
  const sign = cents < 0 ? '-' : '';
  const absolute = Math.abs(cents);
  const whole = String(Math.floor(absolute / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}${whole}.${String(absolute % 100).padStart(2, '0')}`;
}

export const money = (cents: number | null) => (cents === null ? 'No amount' : `€${toText(cents)}`);

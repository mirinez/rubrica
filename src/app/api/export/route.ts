import { NextResponse } from 'next/server';
import { getContext } from '@/app/context';
import { showDate } from '@/domain/dates';
import { exportReady } from '@/services/approval';
import { UserError } from '@/services/errors';

const HEADER = ['Supplier', 'Tax ID', 'IBAN', 'Number', 'Due date', 'Net', 'VAT', 'Total'];

/** Plain decimals, because Excel does not read '1,234.56' as a number everywhere. */
const decimal = (cents: number | null) => ((cents ?? 0) / 100).toFixed(2);

/** Excel runs text that starts with these signs as a formula, and this text comes from outside. */
const isFormula = (value: string) => /^[=+\-@\t\r]/.test(value);
const cell = (value: string) => `"${(isFormula(value) ? `'${value}` : value).replace(/"/g, '""')}"`;

const toCsv = (rows: string[][]) => rows.map((row) => row.map(cell).join(';')).join('\r\n');

export async function POST() {
  const { db, ctx } = await getContext();
  if (!ctx) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 });
  try {
    const rows = (await exportReady(db, ctx)).map((invoice) => [
      invoice.supplier,
      invoice.taxId,
      invoice.iban,
      invoice.number,
      showDate(invoice.dueDate),
      decimal(invoice.base),
      decimal(invoice.vat),
      decimal(invoice.total),
    ]);
    // The BOM at the start makes Excel read accents correctly.
    return new Response(`\uFEFF${toCsv([HEADER, ...rows])}`, {
      headers: { 'content-type': 'text/csv; charset=utf-8' },
    });
  } catch (error) {
    if (error instanceof UserError)
      return NextResponse.json({ error: error.message }, { status: 422 });
    throw error;
  }
}

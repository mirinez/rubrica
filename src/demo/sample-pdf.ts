import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { addDays, showDate, today } from '@/domain/dates';
import { toText } from '@/domain/money';
import { formatIban } from '@/domain/tax';
import type { Company } from '@/reading/reader';
import { sampleIban, SUPPLIERS } from './companies';
import type { Sample } from './samples';

export type InvoicePdf = {
  supplier: string;
  taxId: string;
  iban: string;
  number: string;
  description: string;
  customer: Company;
  date: string;
  dueDate: string;
  base: number;
  vat: number;
  total: number;
};

const A4: [number, number] = [595, 842];
const LEFT = 56;
const RIGHT = 539;
const TOTALS = 350;

/** Draws a simple invoice with selectable text. */
export async function createPdf(invoice: InvoicePdf): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const page = document.addPage(A4);
  const regular = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);

  type Style = { bold?: boolean; size?: number };
  const left = (text: string, x: number, y: number, style: Style = {}) =>
    page.drawText(text, {
      x,
      y,
      size: style.size ?? 10,
      font: style.bold ? bold : regular,
      color: rgb(0.09, 0.09, 0.1),
    });
  const right = (text: string, y: number, style: Style = {}) => {
    const font = style.bold ? bold : regular;
    left(text, RIGHT - font.widthOfTextAtSize(text, style.size ?? 10), y, style);
  };
  const line = (start: number, y: number) =>
    page.drawLine({
      start: { x: start, y },
      end: { x: RIGHT, y },
      thickness: 0.7,
      color: rgb(0.3, 0.3, 0.32),
    });

  left(invoice.supplier, LEFT, 766, { bold: true, size: 16 });
  right('INVOICE', 766, { bold: true, size: 16 });
  left(`Tax ID: ${invoice.taxId}`, LEFT, 744);
  right(`Invoice no: ${invoice.number}`, 744);
  right(`Date: ${showDate(invoice.date)}`, 728);
  right(`Due: ${showDate(invoice.dueDate)}`, 712);

  left('Bill to', LEFT, 668);
  left(invoice.customer.name, LEFT, 652, { bold: true, size: 11 });
  left(`Tax ID: ${invoice.customer.taxId}`, LEFT, 636);

  left('Description', LEFT, 586, { bold: true });
  right('Amount', 586, { bold: true });
  line(LEFT, 577);
  left(invoice.description, LEFT, 558);
  right(toText(invoice.base), 558);

  left('Net amount', TOTALS, 484);
  right(`€${toText(invoice.base)}`, 484);
  left('VAT 21%', TOTALS, 464);
  right(`€${toText(invoice.vat)}`, 464);
  line(TOTALS, 452);
  left('TOTAL', TOTALS, 432, { bold: true, size: 13 });
  right(`€${toText(invoice.total)}`, 432, { bold: true, size: 13 });

  left('Payment by bank transfer to', LEFT, 140);
  left(formatIban(invoice.iban), LEFT, 124, { bold: true });
  left('Sample document', LEFT, 60, { size: 8 });
  return document.save();
}

export const VAT_RATE = 0.21;
/** Used by the seed and by the "Duplicate" sample, which must match. */
export const DUPLICATED_NUMBER = 'OV-0933';
/** €12.40 that should not be there. */
export const EXTRA_CENTS = 1240;

const CASES = {
  correct: [SUPPLIERS.sol, 200000, 'Warehouse deep clean'],
  small: [SUPPLIERS.ruiz, 12000, 'Paper and toner'],
  large: [SUPPLIERS.marea, 600000, 'Catalogue design'],
  'wrong-total': [SUPPLIERS.vidal, 150000, 'December freight'],
  'new-account': [SUPPLIERS.atlas, 180000, 'Policy extension'],
  duplicate: [SUPPLIERS.vera, 180000, '3 monitors'],
} as const;

/** A new number each time, so the same sample can be uploaded twice without being a duplicate. */
let count = 1;
const nextNumber = () => `EX-${Date.now().toString(36).slice(-6).toUpperCase()}${count++}`;

export function samplePdf(sample: Exclude<Sample, 'scan'>, customer: Company) {
  const [supplier, base, description] = CASES[sample];
  const vat = Math.round(base * VAT_RATE);
  return createPdf({
    supplier: supplier.name,
    taxId: supplier.taxId,
    iban: sample === 'new-account' ? sampleIban(999) : supplier.iban,
    number: sample === 'duplicate' ? DUPLICATED_NUMBER : nextNumber(),
    description,
    customer,
    date: today(),
    dueDate: addDays(today(), 30),
    base,
    vat,
    total: base + vat + (sample === 'wrong-total' ? EXTRA_CENTS : 0),
  });
}

/** A crooked, grainy scan with no text inside. Only AI can read it. */
export const scanPdf = () => readFile(path.join(process.cwd(), 'samples', 'scan.pdf'));

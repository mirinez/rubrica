import { parseDate } from '@/domain/dates';
import type { Box, Boxes, InvoiceField } from '@/domain/invoice';
import { toCents } from '@/domain/money';
import { normalize } from '@/domain/tax';
import { readLines, type Chunk, type Line } from './pdf';
import { NoTextError, type Reading } from './reader';

type Found = { value: string; box: Box } | null;

const AMOUNT = String.raw`(?:€|EUR)?\s*(\d{1,3}(?:[.,]\d{3})*[.,]\d{2}|\d+[.,]\d{2})`;
const DATE = String.raw`(\d{1,2}[/.-]\d{1,2}[/.-]\d{4})`;
const NUMBER = String.raw`([A-Z0-9][A-Z0-9/-]*\d[A-Z0-9/-]*)`;

/** A label followed by its value, such as "Due date: 31/12/2026". */
const labelled = (labels: string, value: string) =>
  new RegExp(String.raw`(?<!\p{L})(?:${labels})\s*[:#]?\s*${value}`, 'giu');

// Labels in English and Spanish. The first group of each pattern is the value.
const PATTERNS = {
  taxId: /(?<![\p{L}\d])([A-HJNP-SUVW]-?\d{7}-?[0-9A-J]|\d{8}-?[A-Z])(?![\p{L}\d])/giu,
  iban: /(ES\d{2}(?:\s?\d{4}){5})/giu,
  number: labelled(
    String.raw`invoice\s+(?:no\.?|number|#)|n[º°]|n[uú]mero(?:\s+de\s+factura)?|n[uú]m\.?`,
    NUMBER,
  ),
  date: labelled(String.raw`(?:invoice\s+)?date|fecha(?:\s+de\s+(?:factura|emisi[oó]n))?`, DATE),
  dueDate: labelled(String.raw`due(?:\s+date)?|payable\s+by|vencimiento|vence(?:\s+el)?`, DATE),
  base: labelled(String.raw`net(?:\s+amount)?|subtotal|base(?:\s+imponible)?`, AMOUNT),
  vat: labelled(String.raw`(?:vat|iva)\s*(?:\(?\d{1,2}\s*%\)?)?`, AMOUNT),
  total: labelled(String.raw`total(?:\s+(?:due|amount|factura))?`, AMOUNT),
};

function find(lines: Line[], pattern: RegExp, accepts = (_value: string) => true): Found {
  for (const line of lines) {
    for (const match of line.text.matchAll(pattern)) {
      const value = match[1]!;
      if (!accepts(value)) continue;
      const start = match.index + match[0].lastIndexOf(value);
      return { value, box: boxOf(line, start, start + value.length) };
    }
  }
  return null;
}

/** The box around part of a line. It may start or end in the middle of a chunk. */
function boxOf(line: Line, start: number, end: number): Box {
  const parts = line.chunks
    .filter((chunk) => chunk.start < end && chunk.end > start)
    .map((chunk) => {
      const charWidth = chunk.w / Math.max(1, chunk.end - chunk.start);
      return {
        left: chunk.x + (Math.max(start, chunk.start) - chunk.start) * charWidth,
        right: chunk.x + (Math.min(end, chunk.end) - chunk.start) * charWidth,
        top: chunk.y,
        bottom: chunk.y + chunk.h,
      };
    });
  const x = Math.min(...parts.map((part) => part.left));
  const y = Math.min(...parts.map((part) => part.top));
  return {
    x,
    y,
    w: Math.max(...parts.map((part) => part.right)) - x,
    h: Math.max(...parts.map((part) => part.bottom)) - y,
  };
}

const wholeChunk = (chunk: Chunk | undefined): Found =>
  chunk
    ? { value: chunk.text.trim(), box: { x: chunk.x, y: chunk.y, w: chunk.w, h: chunk.h } }
    : null;

/** The supplier has no label: it is the first thing on the page, besides the word "invoice". */
const findSupplier = (lines: Line[]) =>
  wholeChunk(lines[0]?.chunks.find((chunk) => !/^(invoice|factura)$/i.test(chunk.text.trim())));

/** The description is the first line under its heading. */
function findDescription(lines: Line[]) {
  const heading = lines.findIndex((line) =>
    /^\s*(description|concepto|descripci[oó]n)/i.test(line.text),
  );
  return heading >= 0 ? wholeChunk(lines[heading + 1]?.chunks[0]) : null;
}

/** Free and instant, but it needs a PDF with selectable text. */
export async function readWithRules(pdf: Uint8Array, ownTaxId: string): Promise<Reading> {
  const { lines, pages } = await readLines(pdf);
  if (!lines.length) throw new NoTextError(pages);

  const found: Record<InvoiceField, Found> = {
    supplier: findSupplier(lines),
    description: findDescription(lines),
    // The customer's tax ID is on the invoice too.
    taxId: find(lines, PATTERNS.taxId, (value) => normalize(value) !== normalize(ownTaxId)),
    iban: find(lines, PATTERNS.iban),
    number: find(lines, PATTERNS.number),
    date: find(lines, PATTERNS.date),
    dueDate: find(lines, PATTERNS.dueDate),
    base: find(lines, PATTERNS.base),
    vat: find(lines, PATTERNS.vat),
    // From the bottom up, because the final total comes last.
    total: find([...lines].reverse(), PATTERNS.total),
  };

  const boxes: Boxes = {};
  for (const [field, match] of Object.entries(found))
    if (match) boxes[field as InvoiceField] = match.box;

  const valueOf = (field: InvoiceField) => found[field]?.value ?? '';
  return {
    boxes,
    data: {
      supplier: valueOf('supplier'),
      description: valueOf('description'),
      taxId: normalize(valueOf('taxId')),
      iban: normalize(valueOf('iban')),
      number: valueOf('number'),
      date: parseDate(valueOf('date')),
      dueDate: parseDate(valueOf('dueDate')),
      base: toCents(valueOf('base')),
      vat: toCents(valueOf('vat')),
      total: toCents(valueOf('total')),
    },
  };
}

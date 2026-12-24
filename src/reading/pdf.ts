import type { TextItem } from 'pdfjs-dist/types/src/display/api';
import type { Box } from '@/domain/invoice';

/** A piece of text, with its place in the line (start, end) and on the page. */
export type Chunk = Box & { text: string; start: number; end: number };
export type Line = { text: string; chunks: Chunk[] };

/** Two pieces of text closer than this, in points, are on the same line. */
const SAME_LINE = 3;

const leftOf = (item: TextItem) => item.transform[4] as number;
const baselineOf = (item: TextItem) => item.transform[5] as number;

function groupByLine(items: TextItem[]): TextItem[][] {
  const rows: { baseline: number; items: TextItem[] }[] = [];
  for (const item of items.sort((a, b) => baselineOf(b) - baselineOf(a))) {
    const baseline = baselineOf(item);
    const row = rows.find((other) => Math.abs(other.baseline - baseline) < SAME_LINE);
    if (row) row.items.push(item);
    else rows.push({ baseline, items: [item] });
  }
  return rows.map((row) => row.items.sort((a, b) => leftOf(a) - leftOf(b)));
}

function toLine(items: TextItem[], width: number, height: number): Line {
  let text = '';
  const chunks = items.map((item) => {
    if (text) text += ' ';
    const start = text.length;
    text += item.str;
    const fontHeight = item.height || Math.abs(item.transform[3]);
    return {
      text: item.str,
      start,
      end: text.length,
      x: leftOf(item) / width,
      // PDF counts from the bottom up. The factors leave room above and below the letters.
      y: 1 - (baselineOf(item) + fontHeight * 0.85) / height,
      w: item.width / width,
      h: (fontHeight * 1.1) / height,
    };
  });
  return { text, chunks };
}

/** The text of the first page, line by line from top to bottom. */
export async function readLines(pdf: Uint8Array): Promise<{ lines: Line[]; pages: number }> {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  // pdf.js takes over the buffer it receives, so it gets a copy.
  const task = getDocument({ data: new Uint8Array(pdf), useSystemFonts: true, verbosity: 0 });
  try {
    const document = await task.promise;
    const page = await document.getPage(1);
    const [, , width, height] = page.view as [number, number, number, number];
    const items = (await page.getTextContent()).items.filter(
      (item): item is TextItem => 'str' in item && item.str.trim() !== '',
    );
    return {
      lines: groupByLine(items).map((row) => toLine(row, width, height)),
      pages: document.numPages,
    };
  } finally {
    await task.destroy();
  }
}

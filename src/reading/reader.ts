import type { Boxes, InvoiceData } from '@/domain/invoice';

export type Company = { name: string; taxId: string };

/** What a reader gets out of a PDF. */
export type Reading = { data: InvoiceData; boxes: Boxes };

/** The PDF opens but has no text inside: it is a scan or a photo. */
export class NoTextError extends Error {
  constructor(readonly pages: number) {
    super('The PDF has no text.');
  }
}

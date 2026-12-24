/** The fields we read from an invoice. Amounts are in cents: with decimals, 0.1 + 0.2 is not 0.3. */
export type InvoiceData = {
  supplier: string;
  taxId: string;
  iban: string;
  number: string;
  description: string;
  date: string | null;
  dueDate: string | null;
  base: number | null;
  vat: number | null;
  total: number | null;
};

export type InvoiceField = keyof InvoiceData;

/** Where a field is on the page, from 0 to 1, with the origin at the top left. */
export type Box = { x: number; y: number; w: number; h: number };
export type Boxes = Partial<Record<InvoiceField, Box>>;

export const EMPTY_INVOICE: InvoiceData = {
  supplier: '',
  taxId: '',
  iban: '',
  number: '',
  description: '',
  date: null,
  dueDate: null,
  base: null,
  vat: null,
  total: null,
};

const REQUIRED: InvoiceField[] = [
  'supplier',
  'taxId',
  'iban',
  'number',
  'dueDate',
  'base',
  'vat',
  'total',
];

/** Zero is a value: some invoices have no VAT. */
export const isEmpty = (value: unknown) => value === null || value === '';

export const missingFields = (data: InvoiceData) => REQUIRED.filter((key) => isEmpty(data[key]));

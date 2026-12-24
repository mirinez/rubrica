import { parseDate, showDate } from '@/domain/dates';
import type { InvoiceData, InvoiceField } from '@/domain/invoice';
import { toCents, toText } from '@/domain/money';
import { formatIban } from '@/domain/tax';

type FieldInfo = { name: InvoiceField; label: string; wide?: boolean; placeholder?: string };

export const FIELDS: FieldInfo[] = [
  { name: 'supplier', label: 'Supplier', wide: true },
  { name: 'taxId', label: 'Tax ID' },
  { name: 'number', label: 'Number' },
  { name: 'date', label: 'Date', placeholder: 'dd/mm/yyyy' },
  { name: 'dueDate', label: 'Due date', placeholder: 'dd/mm/yyyy' },
  { name: 'base', label: 'Net (€)' },
  { name: 'vat', label: 'VAT (€)' },
  { name: 'total', label: 'Total (€)', wide: true },
  { name: 'description', label: 'Description', wide: true },
  { name: 'iban', label: 'IBAN', wide: true },
];

/** The form keeps what was typed, even if it is not valid yet. */
export type FormValues = Record<InvoiceField, string>;

export const toFormValues = (data: InvoiceData): FormValues => ({
  supplier: data.supplier,
  taxId: data.taxId,
  iban: formatIban(data.iban),
  number: data.number,
  description: data.description,
  date: showDate(data.date),
  dueDate: showDate(data.dueDate),
  base: toText(data.base),
  vat: toText(data.vat),
  total: toText(data.total),
});

export const toInvoiceData = (values: FormValues): InvoiceData => ({
  ...values,
  date: parseDate(values.date),
  dueDate: parseDate(values.dueDate),
  base: toCents(values.base),
  vat: toCents(values.vat),
  total: toCents(values.total),
});

import type { InvoiceData, InvoiceField } from './invoice';
import { money } from './money';
import { isValidIban, isValidTaxId, normalize } from './tax';

export type AlertCode =
  'missing' | 'sum' | 'taxId' | 'duplicate' | 'iban_wrong' | 'iban_new' | 'iban_changed';

export type Alert = {
  code: AlertCode;
  field: InvoiceField;
  /** 'error' blocks approval. 'confirm' needs a person to check it first. */
  type: 'error' | 'confirm';
  text: string;
};

/** The checks a company can turn on and off. */
export type Checks = { sum: boolean; taxId: boolean; iban: boolean; duplicate: boolean };

/** What the checks need to know about earlier invoices. */
export type History = { knownIban: string | null; duplicate: boolean };

/** The text people see for each alert. */
export const ALERTS: Record<AlertCode, { title: string; why: string; todo: string }> = {
  sum: {
    title: "Doesn't add up",
    why: 'Net plus VAT is not the total. You would pay the wrong amount.',
    todo: 'Check the PDF. Fix the amount, or return the invoice if the supplier got it wrong.',
  },
  iban_changed: {
    title: 'Different account',
    why: 'This supplier used to be paid into another account. It is a classic sign of a fake invoice.',
    todo: 'Call the supplier on the number you already have. If it is right, tick the box.',
  },
  iban_new: {
    title: 'New supplier',
    why: 'This is their first invoice, so there is no account to compare with.',
    todo: 'Confirm the account with the supplier and tick the box.',
  },
  iban_wrong: {
    title: 'Wrong account',
    why: 'The IBAN is missing or has a wrong digit.',
    todo: 'Copy it again from the PDF.',
  },
  duplicate: {
    title: 'Duplicate',
    why: 'You already have an invoice with this number from this supplier. You would pay it twice.',
    todo: 'Compare both. If they match, return it.',
  },
  taxId: {
    title: 'Wrong tax ID',
    why: 'The number does not follow the official format.',
    todo: 'Copy it again from the PDF.',
  },
  missing: {
    title: 'Missing data',
    why: 'Something could not be read from the PDF.',
    todo: 'Fill in the marked fields.',
  },
};

const MISSING: [InvoiceField, string][] = [
  ['supplier', 'supplier'],
  ['number', 'invoice number'],
  ['dueDate', 'due date'],
  ['base', 'net amount'],
  ['vat', 'VAT'],
];

export function checkInvoice(data: InvoiceData, checks: Checks, history: History): Alert[] {
  const alerts: Alert[] = [];
  const add = (code: AlertCode, field: InvoiceField, text: string, type: Alert['type'] = 'error') =>
    alerts.push({ code, field, type, text });

  if (checks.duplicate && history.duplicate)
    add('duplicate', 'number', `Invoice ${data.number} already exists for this supplier.`);

  if (checks.sum && data.base !== null && data.vat !== null && data.total) {
    const sum = data.base + data.vat;
    const difference = data.total - sum;
    if (difference)
      add(
        'sum',
        'total',
        `Net plus VAT is ${money(sum)}. The total says ${money(Math.abs(difference))} ${difference > 0 ? 'more' : 'less'}.`,
      );
  }

  for (const [field, name] of MISSING)
    if (!String(data[field] ?? '').trim()) add('missing', field, `The ${name} is missing.`);
  if (data.total === null || data.total <= 0) add('missing', 'total', 'The total is missing.');

  if (!data.taxId.trim()) add('missing', 'taxId', 'The tax ID is missing.');
  else if (checks.taxId && !isValidTaxId(data.taxId))
    add('taxId', 'taxId', 'The tax ID is not valid.');

  if (!data.iban.trim()) add('missing', 'iban', 'The IBAN is missing.');
  else if (!isValidIban(data.iban)) add('iban_wrong', 'iban', 'The IBAN is not valid.');
  else if (checks.iban && !history.knownIban)
    add('iban_new', 'iban', 'First invoice from this supplier.', 'confirm');
  else if (checks.iban && normalize(data.iban) !== normalize(history.knownIban!))
    add('iban_changed', 'iban', 'This is not the account on earlier invoices.', 'confirm');

  return alerts;
}

import { describe, expect, it } from 'vitest';
import { toCents, toText } from '@/domain/money';
import { parseDate } from '@/domain/dates';
import { isValidTaxId, makeTaxId, makeIban, isValidIban } from '@/domain/tax';
import { checkInvoice } from '@/domain/alerts';
import { requiredSignoffs } from '@/domain/approval';
import type { InvoiceData } from '@/domain/invoice';

const checks = { sum: true, taxId: true, iban: true, duplicate: true };
const iban = makeIban('00000000000000000011');
const good: InvoiceData = {
  supplier: 'X',
  taxId: makeTaxId('B', '0000011'),
  iban,
  number: 'F-1',
  description: '',
  date: '2026-12-01',
  dueDate: '2026-12-31',
  base: 10000,
  vat: 2100,
  total: 12100,
};
const history = { knownIban: iban, duplicate: false };

describe('amounts', () => {
  it.each([
    ['1,234.56', 123456],
    ['1.234,56', 123456],
    ['1,234,567.80', 123456780],
    ['591.15', 59115],
    ['591,15', 59115],
    ['12', 1200],
    ['€3.5', 350],
    ['3,5 €', 350],
    ['0.29', 29],
  ])('reads %s', (text, cents) => expect(toCents(text)).toBe(cents));
  it.each(['', 'abc', '1.23,00', '1,23.00', '1.234.56', '-5'])('rejects "%s"', (text) =>
    expect(toCents(text)).toBeNull(),
  );
  it('there and back', () => expect(toCents(toText(341855))).toBe(341855));
});

describe('identifiers', () => {
  it('Spanish tax IDs', () => {
    expect(isValidTaxId('A58818501')).toBe(true);
    expect(isValidTaxId('A58818502')).toBe(false);
    expect(isValidTaxId('12345678Z')).toBe(true);
  });
  it('IBAN', () => {
    expect(isValidIban('ES91 2100 0418 4502 0005 1332')).toBe(true);
    expect(isValidIban('ES91 2100 0418 4502 0005 1333')).toBe(false);
  });
  it('impossible dates', () =>
    expect([parseDate('31/02/2026'), parseDate('1/3/2026')]).toEqual([null, '2026-03-01']));
});

describe('checks', () => {
  it('a correct invoice has no alerts', () =>
    expect(checkInvoice(good, checks, history)).toEqual([]));
  it('the total does not add up', () =>
    expect(checkInvoice({ ...good, total: 13340 }, checks, history)).toMatchObject([
      { field: 'total', type: 'error' },
    ]));
  it('passes with the rule turned off', () =>
    expect(checkInvoice({ ...good, total: 13340 }, { ...checks, sum: false }, history)).toEqual(
      [],
    ));
  it('duplicate', () =>
    expect(checkInvoice(good, checks, { ...history, duplicate: true })).toMatchObject([
      { field: 'number', type: 'error' },
    ]));
  it('a different IBAN asks for confirmation', () =>
    expect(
      checkInvoice(good, checks, { ...history, knownIban: makeIban('00000000000000000012') }),
    ).toMatchObject([{ field: 'iban', type: 'confirm' }]));
});

describe('approval route', () => {
  const limits = { autoLimit: 100000, singleLimit: 500000 };
  it.each([
    [100000, 0],
    [100001, 1],
    [500000, 1],
    [500001, 2],
  ])('%i cents: %i sign-offs', (total, count) =>
    expect(requiredSignoffs(total, limits)).toHaveLength(count),
  );
  it('a new supplier is never approved automatically', () =>
    expect(requiredSignoffs(5000, limits, false)).toEqual(['manager']));
});

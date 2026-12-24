import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, type Db } from '@/db';
import * as t from '@/db/schema';
import { COMPANIES } from '@/demo/companies';
import { samplePdf } from '@/demo/sample-pdf';
import { processQueue } from '@/services/queue';
import { approveData, exportReady, returnInvoice, signOff } from '@/services/approval';
import { getPdf, listInvoices, uploadInvoice } from '@/services/invoices';
import { publishPolicy } from '@/services/policy';
import { openSession, readSession, type Ctx } from '@/services/session';

let db: Db;
let miriam: Ctx;
let lara: Ctx;
let alina: Ctx;
/** The same person, but signed in to the other company. */
let outsider: Ctx;

const view = async (id: number) =>
  (await listInvoices(db, miriam)).find((invoice) => invoice.id === id)!;
const uploadSample = async (which: Parameters<typeof samplePdf>[0]) => {
  const id = await uploadInvoice(db, miriam, 'x.pdf', await samplePdf(which, COMPANIES[0]));
  await processQueue(db, null);
  return view(id);
};

beforeAll(async () => {
  db = await createDb();
  const users = await db.select().from(t.users).orderBy(t.users.id);
  [miriam, lara, alina] = (await Promise.all(
    users.map(async (user) => (await readSession(db, (await openSession(db, user.id))!))!),
  )) as [Ctx, Ctx, Ctx];
  outsider = { ...miriam, companyId: 2 };
});

describe('from upload to payment', () => {
  it('reads the PDF and finds where each field is', async () => {
    const invoice = await uploadSample('correct');
    expect(invoice).toMatchObject({
      status: 'review',
      supplier: 'Sol Cleaning',
      description: 'Warehouse deep clean',
      base: 200000,
      vat: 42000,
      total: 242000,
      alerts: [],
      aiFields: [],
    });
    expect(Object.keys(invoice.boxes).sort()).toEqual([
      'base',
      'date',
      'description',
      'dueDate',
      'iban',
      'number',
      'supplier',
      'taxId',
      'total',
      'vat',
    ]);
    for (const box of Object.values(invoice.boxes))
      expect(box.x >= 0 && box.x + box.w <= 1 && box.y >= 0 && box.y + box.h <= 1).toBe(true);
  });
  it('over €5,000: two sign-offs, in order', async () => {
    const invoice = await uploadSample('large');
    await approveData(db, miriam, invoice.id, invoice, false);
    await expect(signOff(db, alina, invoice.id, true, '')).rejects.toThrow("area manager's turn");
    await expect(signOff(db, miriam, invoice.id, true, '')).rejects.toThrow('cannot sign it off');
    await signOff(db, lara, invoice.id, true, '');
    expect((await view(invoice.id)).status).toBe('approval');
    await signOff(db, alina, invoice.id, true, '');
    expect((await view(invoice.id)).status).toBe('ready');
  });
  it('under €1,000: approved automatically', async () => {
    const invoice = await uploadSample('small');
    await approveData(db, miriam, invoice.id, invoice, false);
    expect((await view(invoice.id)).status).toBe('ready');
  });
  it('a total that does not add up cannot be approved', async () => {
    const invoice = await uploadSample('wrong-total');
    await expect(approveData(db, miriam, invoice.id, invoice, true)).rejects.toThrow(
      'Net plus VAT is',
    );
    await approveData(
      db,
      miriam,
      invoice.id,
      { ...invoice, total: invoice.base! + invoice.vat! },
      false,
    );
    expect((await view(invoice.id)).events.some((e) => e.text.startsWith('Total changed'))).toBe(
      true,
    );
  });
  it('a different IBAN needs confirmation', async () => {
    const invoice = await uploadSample('new-account');
    await expect(approveData(db, miriam, invoice.id, invoice, false)).rejects.toThrow(/confirm/i);
    await approveData(db, miriam, invoice.id, invoice, true);
  });
  it('spots the duplicate', async () =>
    expect((await uploadSample('duplicate')).alerts).toMatchObject([{ field: 'number' }]));
  it('a rejection sends it back to review and cancels earlier sign-offs', async () => {
    const invoice = await uploadSample('large');
    await approveData(db, miriam, invoice.id, invoice, false);
    await signOff(db, lara, invoice.id, true, '');
    await expect(signOff(db, alina, invoice.id, false, ' ')).rejects.toThrow('Write why');
    await signOff(db, alina, invoice.id, false, 'No purchase order');
    expect(await view(invoice.id)).toMatchObject({
      status: 'review',
      note: 'Alina Ferrer rejected it: No purchase order',
    });
    await approveData(db, miriam, invoice.id, invoice, false);
    expect((await view(invoice.id)).signoffs.map((s) => s.status)).toEqual(['pending', 'pending']);
  });
  it('two sign-offs at the same time count as one', async () => {
    const invoice = await uploadSample('correct');
    await approveData(db, miriam, invoice.id, invoice, false);
    const r = await Promise.allSettled([
      signOff(db, lara, invoice.id, true, ''),
      signOff(db, lara, invoice.id, true, ''),
    ]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
  });
  it('a broken PDF goes to review after 3 attempts', async () => {
    const id = await uploadInvoice(
      db,
      miriam,
      'broken.pdf',
      new TextEncoder().encode('%PDF-1.4 broken'),
    );
    await processQueue(db, null);
    expect(await view(id)).toMatchObject({
      status: 'review',
      note: expect.stringContaining('could not be read'),
    });
    await returnInvoice(db, miriam, id, 'Damaged file');
  });
  it('exporting takes each invoice only once', async () => {
    expect((await exportReady(db, miriam)).length).toBeGreaterThan(2);
    await expect(exportReady(db, miriam)).rejects.toThrow('no invoices');
  });
});

describe('permissions and separation between companies', () => {
  it('another company cannot see or touch an invoice', async () => {
    const invoice = (await listInvoices(db, miriam)).find(
      (invoice) => invoice.number === 'LC-5507',
    )!;
    expect((await listInvoices(db, outsider)).some((other) => other.id === invoice.id)).toBe(false);
    expect(await getPdf(db, outsider, invoice.id)).toBeNull();
    await expect(approveData(db, outsider, invoice.id, invoice, true)).rejects.toThrow('find');
    await expect(returnInvoice(db, outsider, invoice.id, 'x')).rejects.toThrow('find');
  });
  it('each role does its own job', async () => {
    await expect(uploadInvoice(db, lara, 'x.pdf', new Uint8Array())).rejects.toThrow(
      'Only accounts',
    );
    await expect(
      publishPolicy(db, miriam, {
        autoLimit: 1,
        singleLimit: 2,
        checks: { sum: true, taxId: true, iban: true, duplicate: true },
      }),
    ).rejects.toThrow('Only the finance director');
  });
  it('only accepts PDF files', async () => {
    await expect(
      uploadInvoice(db, miriam, 'x.pdf', new TextEncoder().encode('hello')),
    ).rejects.toThrow('not a PDF');
  });
  it('a made-up session does not get in', async () =>
    expect(await readSession(db, 'made-up')).toBeNull());
});

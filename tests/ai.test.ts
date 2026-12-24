import type Anthropic from '@anthropic-ai/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDb, type Db } from '@/db';
import * as t from '@/db/schema';
import { COMPANIES, SUPPLIERS } from '@/demo/companies';
import { createPdf, samplePdf, scanPdf } from '@/demo/sample-pdf';
import type { InvoiceData } from '@/domain/invoice';
import { createAiReader, type AiReader } from '@/reading/ai-reader';
import { listInvoices, uploadInvoice } from '@/services/invoices';
import { processQueue } from '@/services/queue';
import { aiCallsToday } from '@/services/read-invoice';
import { openSession, readSession, type Ctx } from '@/services/session';

const answer = {
  supplier: SUPPLIERS.rayo.name,
  taxId: SUPPLIERS.rayo.taxId,
  iban: SUPPLIERS.rayo.iban,
  number: 'MR-6188',
  description: 'Express deliveries, December',
  date: '2026-12-18',
  dueDate: '2027-01-17',
  base: 146000,
  vat: 30660,
  total: 176660,
} satisfies InvoiceData;

let db: Db;
let ctx: Ctx;

/** Uploads a PDF, reads it and returns the invoice as people see it. */
const uploadAndRead = async (pdf: Uint8Array, ai: AiReader | null) => {
  const id = await uploadInvoice(db, ctx, 'x.pdf', pdf);
  await processQueue(db, ai);
  return (await listInvoices(db, ctx)).find((invoice) => invoice.id === id)!;
};

beforeEach(async () => {
  db = await createDb();
  ctx = (await readSession(db, (await openSession(db, 1))!))!;
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('when AI is used', () => {
  it('reads a scan, and a person still has to approve it', async () => {
    const invoice = await uploadAndRead(await scanPdf(), async () => answer);
    expect(invoice).toMatchObject({ ...answer, status: 'review', note: null, alerts: [] });
    expect(invoice.aiFields).toHaveLength(10);
    expect(invoice.events.some((e) => e.text === 'Data read with AI')).toBe(true);
  });
  it('is not called when the rules read everything', async () => {
    const ai = vi.fn();
    await uploadAndRead(await samplePdf('correct', COMPANIES[0]), ai);
    expect(ai).not.toHaveBeenCalled();
  });
  it('only fills the gaps: what the rules read stays', async () => {
    const pdf = await createPdf({
      ...answer,
      date: '2026-12-18',
      dueDate: '',
      customer: COMPANIES[0],
    });
    const invoice = await uploadAndRead(pdf, async () => ({ ...answer, total: 1 }));
    expect(invoice).toMatchObject({ total: 176660, dueDate: '2027-01-17', aiFields: ['dueDate'] });
  });
  it('what it reads goes through the same checks', async () => {
    const invoice = await uploadAndRead(await scanPdf(), async () => ({
      ...answer,
      total: 999900,
      iban: SUPPLIERS.sol.iban,
    }));
    expect(invoice.alerts.map((a) => a.code)).toEqual(['sum', 'iban_changed']);
  });
});

describe('when AI is not available', () => {
  it('without a key the scan is filled in by hand', async () => {
    expect(await uploadAndRead(await scanPdf(), null)).toMatchObject({
      status: 'review',
      aiFields: [],
      note: expect.stringContaining('AI reading is off'),
    });
  });
  it('a failure is not retried, and is filled in by hand', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const ai = vi.fn().mockRejectedValue(new Error('Overloaded'));
    expect(await uploadAndRead(await scanPdf(), ai)).toMatchObject({
      status: 'review',
      note: expect.stringContaining('could not read it'),
    });
    expect(ai).toHaveBeenCalledTimes(1);
    expect((await db.select().from(t.aiCalls))[0]!.error).toBe('Overloaded');
  });
  it('stops at the daily limit', async () => {
    vi.stubEnv('AI_DAILY_LIMIT', '1');
    const ai = vi.fn().mockResolvedValue(answer);
    await uploadAndRead(await scanPdf(), ai);
    expect((await uploadAndRead(await scanPdf(), ai)).note).toContain('daily AI limit');
    expect(ai).toHaveBeenCalledTimes(1);
    expect(await aiCallsToday(db, 1)).toBe(1);
  });
});

describe('the answer from Claude', () => {
  const raw = {
    supplier: ' Rayo  Couriers ',
    taxId: 'b-00000190',
    iban: 'ES00 1',
    number: 'MR-1',
    description: null,
    date: '2026-02-31',
    dueDate: '2027-01-17',
    net: '1460.00',
    vat: 'about 300',
    total: '1766.6',
  };
  const fake = (r: object) => ({ messages: { parse: vi.fn().mockResolvedValue(r) } });
  it('is cleaned, and values that make no sense are dropped', async () => {
    const client = fake({ stop_reason: 'end_turn', parsed_output: raw });
    const d = await createAiReader(client as unknown as Anthropic, 'some-model')(
      new Uint8Array([1]),
      COMPANIES[0],
    );
    expect(d).toMatchObject({
      supplier: 'Rayo Couriers',
      taxId: 'B00000190',
      iban: 'ES001',
      description: '',
      date: null,
      dueDate: '2027-01-17',
      base: 146000,
      vat: null,
      total: 176660,
    });
    expect(client.messages.parse.mock.calls[0]![0]).toMatchObject({
      model: 'some-model',
      messages: [{ content: [{ type: 'document' }, { type: 'text' }] }],
    });
  });
  it('is not used if it is a refusal or was cut short', async () => {
    const client = fake({ stop_reason: 'max_tokens', parsed_output: raw });
    await expect(
      createAiReader(client as unknown as Anthropic, 'm')(new Uint8Array([1]), COMPANIES[0]),
    ).rejects.toThrow('did not finish');
  });
});

import { beforeAll, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { createDb, type Db } from '@/db';
import * as t from '@/db/schema';
import { COMPANIES } from '@/demo/companies';
import { samplePdf } from '@/demo/sample-pdf';
import { VISIT } from '@/demo/samples';
import { endVisit, findVisit, peopleOf, startVisit } from '@/demo/visits';
import { getPdf, listInvoices, uploadInvoice } from '@/services/invoices';
import { openSession, readSession, type Ctx } from '@/services/session';

let db: Db;

async function visitor() {
  const { token, userId } = await startVisit(db);
  const ctx = (await readSession(db, (await openSession(db, userId))!)) as Ctx;
  return { token, ctx, id: (await findVisit(db, token))! };
}

beforeAll(async () => {
  db = await createDb();
});

it('gives each visitor a copy that nobody else can see', async () => {
  const [one, two] = [await visitor(), await visitor()];
  const invoice = (await listInvoices(db, one.ctx))[0]!;
  expect(await getPdf(db, one.ctx, invoice.id)).not.toBeNull();
  expect(await getPdf(db, two.ctx, invoice.id)).toBeNull();

  const [first, second] = [await peopleOf(db, one.id), await peopleOf(db, two.id)];
  expect(first).toHaveLength(3);
  expect(first.map((p) => p.id).some((id) => second.some((p) => p.id === id))).toBe(false);
  expect(await peopleOf(db, null)).toHaveLength(3);
});

it('stops at the upload limit', async () => {
  const { ctx } = await visitor();
  const pdf = await samplePdf('correct', COMPANIES[0]);
  for (let i = 0; i < VISIT.uploads; i++) await uploadInvoice(db, ctx, 'x.pdf', pdf);
  await expect(uploadInvoice(db, ctx, 'x.pdf', pdf)).rejects.toThrow('uploads of this demo');
});

it('deletes the whole copy, but remembers the AI calls', async () => {
  const { id, ctx, token } = await visitor();
  const invoice = (await listInvoices(db, ctx))[0]!;
  await db.insert(t.aiCalls).values({ companyId: ctx.companyId, invoiceId: invoice.id });
  await endVisit(db, id);
  expect(await findVisit(db, token)).toBeNull();
  expect(await listInvoices(db, ctx)).toHaveLength(0);
  expect(await db.select().from(t.users).where(eq(t.users.id, ctx.userId))).toHaveLength(0);
  expect(await db.select().from(t.aiCalls)).toHaveLength(1);
});

it('closes a copy after its time', async () => {
  const { id, token } = await visitor();
  const createdAt = new Date(Date.now() - (VISIT.hours + 1) * 3_600_000);
  await db.update(t.visits).set({ createdAt }).where(eq(t.visits.id, id));
  expect(await findVisit(db, token)).toBeNull();
});

it('deletes the oldest copy when there are too many', async () => {
  const first = await visitor();
  await db.insert(t.visits).values(Array.from({ length: 60 }, (_, i) => ({ hash: `filler ${i}` })));
  const last = await visitor();
  expect(await findVisit(db, first.token)).toBeNull();
  expect(await findVisit(db, last.token)).toBe(last.id);
  expect(await db.select().from(t.visits)).toHaveLength(50);
});

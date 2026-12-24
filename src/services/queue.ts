import { and, eq, sql } from 'drizzle-orm';
import type { Db } from '@/db';
import { companies, invoices, jobs } from '@/db/schema';
import { defaultAiReader, type AiReader } from '@/reading/ai-reader';
import { logEvent } from './events';
import { readInvoice } from './read-invoice';

const MAX_ATTEMPTS = 3;
const UNREADABLE = 'The PDF could not be read';

type Job = typeof jobs.$inferSelect;

/** Reads every PDF that is waiting. */
export async function processQueue(db: Db, ai: AiReader | null = defaultAiReader()) {
  for (let job = await takeJob(db); job; job = await takeJob(db)) await runJob(db, job, ai);
}

/**
 * Finds a job and claims it in one query. `skip locked` stops two processes from taking the same
 * one, and a job that has been running for five minutes is considered lost.
 */
async function takeJob(db: Db): Promise<Job | undefined> {
  const next = sql`(
    select id from jobs
    where status = 'pending'
      or (status = 'running' and touched_at < now() - interval '5 minutes')
    order by id limit 1
    for update skip locked
  )`;
  const [job] = await db
    .update(jobs)
    .set({ status: 'running', attempts: sql`${jobs.attempts} + 1`, touchedAt: new Date() })
    .where(eq(jobs.id, next))
    .returning();
  return job;
}

async function runJob(db: Db, job: Job, ai: AiReader | null) {
  const [invoice] = await db
    .select({
      id: invoices.id,
      companyId: invoices.companyId,
      pdf: invoices.pdf,
      company: { name: companies.name, taxId: companies.taxId },
    })
    .from(invoices)
    .innerJoin(companies, eq(companies.id, invoices.companyId))
    .where(eq(invoices.id, job.invoiceId));
  // The visitor started again, and the invoice went with the old copy.
  if (!invoice) return;
  const event = { companyId: invoice.companyId, invoiceId: job.invoiceId };
  const stillWaiting = and(eq(invoices.id, job.invoiceId), eq(invoices.status, 'received'));

  try {
    const { data, boxes, aiFields, note } = await readInvoice(db, invoice, ai);
    const text = aiFields.length ? 'Data read with AI' : note ? UNREADABLE : 'Data read from PDF';
    await db.transaction(async (tx) => {
      const saved = await tx
        .update(invoices)
        .set({ ...data, boxes, aiFields, note, status: 'review' })
        .where(stillWaiting)
        .returning({ id: invoices.id });
      if (saved.length) await logEvent(tx, { ...event, text });
      await tx.update(jobs).set({ status: 'done' }).where(eq(jobs.id, job.id));
    });
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    const isLastAttempt = job.attempts >= MAX_ATTEMPTS;
    await db
      .update(jobs)
      .set({ status: isLastAttempt ? 'failed' : 'pending', error })
      .where(eq(jobs.id, job.id));
    if (!isLastAttempt) return;

    // It goes to review anyway, so that someone can fill it in by hand.
    await db
      .update(invoices)
      .set({ status: 'review', note: `${UNREADABLE}. Fill in the data by hand.` })
      .where(stillWaiting);
    await logEvent(db, { ...event, text: UNREADABLE });
  }
}

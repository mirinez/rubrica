import { and, asc, desc, eq, getTableColumns, isNotNull } from 'drizzle-orm';
import type { Db } from '@/db';
import { events, invoices, jobs, signoffs, suppliers, users } from '@/db/schema';
import { countUpload } from '@/demo/visits';
import { checkInvoice } from '@/domain/alerts';
import { stageOf, whyNotSign } from '@/domain/approval';
import { reject } from './errors';
import { logEvent } from './events';
import { getPolicy } from './policy';
import type { Ctx } from './session';

const MAX_PDF_BYTES = 5_000_000;

/** Every column except the PDF, which is heavy and only needed to show it. */
const { pdf: _pdf, ...invoiceColumns } = getTableColumns(invoices);
export { invoiceColumns };

export async function uploadInvoice(db: Db, ctx: Ctx, fileName: string, pdf: Uint8Array) {
  if (ctx.role !== 'accounts') reject('Only accounts can upload invoices.');
  if (pdf.length > MAX_PDF_BYTES) reject('The file is larger than 5 MB.');
  if (Buffer.from(pdf.subarray(0, 5)).toString('latin1') !== '%PDF-')
    reject('The file is not a PDF.');

  return db.transaction(async (tx) => {
    await countUpload(tx, ctx.companyId, pdf.length);
    const [added] = await tx
      .insert(invoices)
      .values({
        companyId: ctx.companyId,
        fileName: fileName.slice(0, 120),
        pdf,
        uploadedBy: ctx.userId,
      })
      .returning({ id: invoices.id });
    const invoiceId = added!.id;
    await tx.insert(jobs).values({ invoiceId });
    await logEvent(tx, {
      companyId: ctx.companyId,
      invoiceId,
      userId: ctx.userId,
      text: 'Invoice uploaded',
    });
    return invoiceId;
  });
}

export type Invoice = Awaited<ReturnType<typeof listInvoices>>[number];

/** Five queries, whether there are 10 invoices or 1,000. The checks then run in memory. */
export async function listInvoices(db: Db, ctx: Ctx) {
  const ownInvoices = eq(invoices.companyId, ctx.companyId);
  const [rows, allSignoffs, allEvents, knownSuppliers, policy] = await Promise.all([
    db
      .select(invoiceColumns)
      .from(invoices)
      .where(ownInvoices)
      .orderBy(asc(invoices.dueDate), asc(invoices.id)),
    db
      .select({
        invoiceId: signoffs.invoiceId,
        order: signoffs.order,
        role: signoffs.role,
        status: signoffs.status,
        userId: signoffs.userId,
        name: users.name,
      })
      .from(signoffs)
      .innerJoin(invoices, eq(invoices.id, signoffs.invoiceId))
      .leftJoin(users, eq(users.id, signoffs.userId))
      .where(ownInvoices)
      .orderBy(signoffs.order),
    db
      .select({
        invoiceId: events.invoiceId,
        text: events.text,
        createdAt: events.createdAt,
        name: users.name,
      })
      .from(events)
      .leftJoin(users, eq(users.id, events.userId))
      .where(and(eq(events.companyId, ctx.companyId), isNotNull(events.invoiceId)))
      .orderBy(desc(events.id)),
    db
      .select({ taxId: suppliers.taxId, iban: suppliers.iban })
      .from(suppliers)
      .where(eq(suppliers.companyId, ctx.companyId)),
    getPolicy(db, ctx.companyId),
  ]);

  const ibanByTaxId = new Map(knownSuppliers.map((supplier) => [supplier.taxId, supplier.iban]));
  const signoffsByInvoice = Map.groupBy(allSignoffs, (signoff) => signoff.invoiceId);
  const eventsByInvoice = Map.groupBy(allEvents, (event) => event.invoiceId);
  const sameNumber = Map.groupBy(
    rows.filter((invoice) => invoice.status !== 'returned'),
    duplicateKey,
  );

  return rows.map((invoice) => {
    const ownSignoffs = signoffsByInvoice.get(invoice.id) ?? [];
    const history = {
      knownIban: ibanByTaxId.get(invoice.taxId) ?? null,
      duplicate: !!invoice.number && (sameNumber.get(duplicateKey(invoice))?.length ?? 0) > 1,
    };
    return {
      ...invoice,
      stage: stageOf(invoice.status, ownSignoffs),
      alerts: invoice.status === 'review' ? checkInvoice(invoice, policy.checks, history) : [],
      signoffs: ownSignoffs,
      events: eventsByInvoice.get(invoice.id) ?? [],
      blockedBy: whyNotSign(ctx, invoice, ownSignoffs),
    };
  });
}

const duplicateKey = (invoice: { taxId: string; number: string }) =>
  `${invoice.taxId}|${invoice.number.trim().toUpperCase()}`;

export async function getPdf(db: Db, ctx: Ctx, id: number) {
  const [invoice] = await db
    .select({ pdf: invoices.pdf })
    .from(invoices)
    .where(and(eq(invoices.id, id), eq(invoices.companyId, ctx.companyId)));
  return invoice?.pdf ?? null;
}

import { and, eq, ne, sql } from 'drizzle-orm';
import type { Db, Tx } from '@/db';
import { invoices, signoffs, suppliers } from '@/db/schema';
import { checkInvoice } from '@/domain/alerts';
import { requiredSignoffs, whyNotSign } from '@/domain/approval';
import type { InvoiceData } from '@/domain/invoice';
import { money } from '@/domain/money';
import { normalize } from '@/domain/tax';
import { reject } from './errors';
import { logEvent } from './events';
import { invoiceColumns } from './invoices';
import { getPolicy } from './policy';
import type { Ctx } from './session';

/** Locks the row until the transaction ends, so two people cannot change it at once. */
async function lockInvoice(tx: Tx, ctx: Ctx, id: number) {
  const [invoice] = await tx
    .select(invoiceColumns)
    .from(invoices)
    .where(and(eq(invoices.id, id), eq(invoices.companyId, ctx.companyId)))
    .for('update');
  return invoice ?? reject('We cannot find that invoice.');
}

async function runChecks(db: Db | Tx, companyId: number, id: number, data: InvoiceData) {
  const policy = await getPolicy(db, companyId);
  const taxId = normalize(data.taxId);
  const number = data.number.trim().toUpperCase();
  const [supplier] = await db
    .select()
    .from(suppliers)
    .where(and(eq(suppliers.companyId, companyId), eq(suppliers.taxId, taxId)));
  const [duplicate] = await db
    .select({ id: invoices.id })
    .from(invoices)
    .where(
      and(
        eq(invoices.companyId, companyId),
        ne(invoices.id, id),
        ne(invoices.status, 'returned'),
        eq(invoices.taxId, taxId),
        sql`upper(${invoices.number}) = ${number}`,
      ),
    )
    .limit(1);
  const alerts = checkInvoice(data, policy.checks, {
    knownIban: supplier?.iban ?? null,
    duplicate: !!duplicate && !!number,
  });
  return { alerts, policy, knownSupplier: !!supplier };
}

/** The alerts an invoice would have with this data, while someone is still typing. */
export async function previewAlerts(db: Db, ctx: Ctx, id: number, data: InvoiceData) {
  const { alerts } = await runChecks(db, ctx.companyId, id, data);
  return alerts;
}

export async function approveData(
  db: Db,
  ctx: Ctx,
  id: number,
  input: InvoiceData,
  confirmed: boolean,
) {
  if (ctx.role !== 'accounts') reject('Only accounts can approve the data.');

  await db.transaction(async (tx) => {
    const invoice = await lockInvoice(tx, ctx, id);
    if (invoice.status !== 'review') reject('This invoice is no longer waiting for review.');

    const { alerts, policy, knownSupplier } = await runChecks(tx, ctx.companyId, id, input);
    const error = alerts.find((alert) => alert.type === 'error');
    if (error) reject(error.text);
    if (alerts.length && !confirmed) reject('The account still has to be confirmed.');

    const data = {
      ...input,
      taxId: normalize(input.taxId),
      iban: normalize(input.iban),
      number: input.number.trim(),
    };

    const event = { companyId: ctx.companyId, invoiceId: id, userId: ctx.userId };
    if (invoice.total !== null && invoice.total !== data.total)
      await logEvent(tx, {
        ...event,
        text: `Total changed from ${money(invoice.total)} to ${money(data.total)}`,
      });
    if (alerts.length) await logEvent(tx, { ...event, text: 'Account confirmed' });
    await logEvent(tx, { ...event, text: 'Data approved' });

    await tx
      .insert(suppliers)
      .values({ companyId: ctx.companyId, name: data.supplier, taxId: data.taxId, iban: data.iban })
      .onConflictDoUpdate({
        target: [suppliers.companyId, suppliers.taxId],
        set: { iban: data.iban },
      });

    // Sign-offs from an earlier round no longer count: the data may have changed.
    await tx.delete(signoffs).where(eq(signoffs.invoiceId, id));
    const roles = requiredSignoffs(data.total!, policy, knownSupplier);
    if (roles.length)
      await tx
        .insert(signoffs)
        .values(roles.map((role, index) => ({ invoiceId: id, order: index + 1, role })));
    else
      await logEvent(tx, {
        companyId: ctx.companyId,
        invoiceId: id,
        text: 'Auto-approved by amount',
      });

    await tx
      .update(invoices)
      .set({
        ...data,
        status: roles.length ? 'approval' : 'ready',
        reviewedBy: ctx.userId,
        note: null,
      })
      .where(eq(invoices.id, id));
  });
}

export async function signOff(db: Db, ctx: Ctx, id: number, approves: boolean, reason: string) {
  await db.transaction(async (tx) => {
    const invoice = await lockInvoice(tx, ctx, id);
    const all = await tx
      .select()
      .from(signoffs)
      .where(eq(signoffs.invoiceId, id))
      .orderBy(signoffs.order);
    const blocked = whyNotSign(ctx, invoice, all);
    if (blocked) reject(blocked);
    if (!approves && !reason.trim()) reject('Write why you are rejecting it.');

    const pending = all.filter((signoff) => signoff.status === 'pending');
    await tx
      .update(signoffs)
      .set({ status: approves ? 'approved' : 'rejected', userId: ctx.userId })
      .where(eq(signoffs.id, pending[0]!.id));

    if (!approves)
      await tx
        .update(invoices)
        .set({ status: 'review', note: `${ctx.name} rejected it: ${reason.trim()}` })
        .where(eq(invoices.id, id));
    else if (pending.length === 1)
      await tx.update(invoices).set({ status: 'ready' }).where(eq(invoices.id, id));

    await logEvent(tx, {
      companyId: ctx.companyId,
      invoiceId: id,
      userId: ctx.userId,
      text: approves ? 'Signed off' : `Rejected: ${reason.trim()}`,
    });
  });
}

export async function returnInvoice(db: Db, ctx: Ctx, id: number, reason: string) {
  if (ctx.role !== 'accounts') reject('Only accounts can return invoices.');
  if (!reason.trim()) reject('Write why you are returning it.');

  await db.transaction(async (tx) => {
    const invoice = await lockInvoice(tx, ctx, id);
    if (invoice.status !== 'review') reject('Only invoices waiting for review can be returned.');
    await tx
      .update(invoices)
      .set({ status: 'returned', note: reason.trim() })
      .where(eq(invoices.id, id));
    await logEvent(tx, {
      companyId: ctx.companyId,
      invoiceId: id,
      userId: ctx.userId,
      text: `Returned to supplier: ${reason.trim()}`,
    });
  });
}

/** Marks what is ready to pay as exported and returns exactly those rows, so none goes out twice. */
export async function exportReady(db: Db, ctx: Ctx) {
  if (ctx.role !== 'accounts') reject('Only accounts can export.');

  return db.transaction(async (tx) => {
    const exported = await tx
      .update(invoices)
      .set({ status: 'exported' })
      .where(and(eq(invoices.companyId, ctx.companyId), eq(invoices.status, 'ready')))
      .returning(invoiceColumns);
    if (!exported.length) reject('There are no invoices ready to pay.');
    for (const invoice of exported)
      await logEvent(tx, {
        companyId: ctx.companyId,
        invoiceId: invoice.id,
        userId: ctx.userId,
        text: 'Exported to accounting',
      });
    return exported;
  });
}

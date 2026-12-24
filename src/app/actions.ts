'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import type { InvoiceData } from '@/domain/invoice';
import * as approval from '@/services/approval';
import { UserError } from '@/services/errors';
import * as policies from '@/services/policy';
import { closeSession, openSession, SESSION_DAYS, switchCompany } from '@/services/session';
import { COOKIE, DEMO, getContext, requireSession } from './context';

// Server actions are public endpoints: everything is validated, even from our own forms.
const MAX_CENTS = 1_000_000_000;
const id = z.number().int().positive();
const bool = z.boolean();
const reason = z.string().max(500);
const cents = z.number().int().min(0).max(MAX_CENTS).nullable();
const date = z.iso.date().nullable();
const invoiceData = z.object({
  supplier: z.string().trim().max(120),
  taxId: z.string().max(20),
  iban: z.string().max(42),
  number: z.string().max(40),
  description: z.string().max(200),
  date,
  dueDate: date,
  base: cents,
  vat: cents,
  total: cents,
});
const policy = z.object({
  autoLimit: z.number().int().min(0).max(MAX_CENTS),
  singleLimit: z.number().int().min(1).max(MAX_CENTS),
  checks: z.object({ sum: bool, taxId: bool, iban: bool, duplicate: bool }),
});

export type ActionResult = { error?: string };

/** Runs a change. Expected errors come back as text, and the rest go to the error page. */
async function run(change: () => Promise<unknown>): Promise<ActionResult> {
  try {
    await change();
  } catch (error) {
    if (error instanceof UserError) return { error: error.message };
    if (error instanceof z.ZodError) return { error: 'Some of the data is not valid.' };
    throw error;
  }
  revalidatePath('/', 'layout');
  return {};
}

export async function demoSignIn(form: FormData) {
  if (!DEMO) redirect('/login');
  const { db, token: oldToken } = await getContext();
  const token = await openSession(db, id.parse(Number(form.get('user'))));
  if (!token) redirect('/login');
  if (oldToken) await closeSession(db, oldToken);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    // The demo also runs in production mode on http://localhost.
    secure: process.env.NODE_ENV === 'production' && process.env.APP_DEMO !== '1',
    path: '/',
    maxAge: SESSION_DAYS * 86_400,
  });
  revalidatePath('/', 'layout');
  redirect('/invoices');
}

export async function signOut() {
  const { db, token } = await getContext();
  if (token) await closeSession(db, token);
  (await cookies()).delete(COOKIE);
  redirect('/login');
}

export async function pickCompany(form: FormData) {
  const { db, token, ctx } = await requireSession();
  await switchCompany(db, token, ctx, id.parse(Number(form.get('company'))));
  revalidatePath('/', 'layout');
  redirect('/invoices');
}

export async function previewAlerts(invoiceId: number, data: InvoiceData) {
  const { db, ctx } = await requireSession();
  return approval.previewAlerts(db, ctx, id.parse(invoiceId), invoiceData.parse(data));
}

export async function approveData(invoiceId: number, data: InvoiceData, confirmed: boolean) {
  const { db, ctx } = await requireSession();
  return run(() =>
    approval.approveData(
      db,
      ctx,
      id.parse(invoiceId),
      invoiceData.parse(data),
      bool.parse(confirmed),
    ),
  );
}

export async function signOff(invoiceId: number, approves: boolean, text: string) {
  const { db, ctx } = await requireSession();
  return run(() =>
    approval.signOff(db, ctx, id.parse(invoiceId), bool.parse(approves), reason.parse(text)),
  );
}

export async function returnInvoice(invoiceId: number, text: string) {
  const { db, ctx } = await requireSession();
  return run(() => approval.returnInvoice(db, ctx, id.parse(invoiceId), reason.parse(text)));
}

export async function publishPolicy(input: policies.Policy) {
  const { db, ctx } = await requireSession();
  return run(() => policies.publishPolicy(db, ctx, policy.parse(input)));
}

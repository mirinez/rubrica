import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getDb, PUBLIC_DEMO } from '@/db';
import { findVisit } from '@/demo/visits';
import { listInvoices } from '@/services/invoices';
import { readSession } from '@/services/session';

export const COOKIE = 'session';
export const VISIT_COOKIE = 'visit';

/** Sign-in without a password, to try the app. Closed in production unless you ask for it. */
export const DEMO =
  process.env.NODE_ENV !== 'production' || process.env.APP_DEMO === '1' || PUBLIC_DEMO;

// `cache` runs these once per request, even if the layout and the page both need them.

export const getContext = cache(async () => {
  const db = await getDb();
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  const visitId = PUBLIC_DEMO ? await findVisit(db, jar.get(VISIT_COOKIE)?.value) : null;
  // In the public demo a session is only valid together with its visit.
  const ctx = PUBLIC_DEMO && !visitId ? null : await readSession(db, token);
  return { db, token, ctx, visitId };
});

export async function requireSession() {
  const { db, token, ctx, visitId } = await getContext();
  if (!ctx || !token) redirect('/login');
  return { db, token, ctx, visitId };
}

export const myInvoices = cache(async () => {
  const { db, ctx } = await requireSession();
  return listInvoices(db, ctx);
});

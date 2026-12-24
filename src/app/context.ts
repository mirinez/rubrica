import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getDb } from '@/db';
import { listInvoices } from '@/services/invoices';
import { readSession } from '@/services/session';

export const COOKIE = 'session';

/** Sign-in without a password, to try the app. Closed in production unless you ask for it. */
export const DEMO =
  process.env.NODE_ENV !== 'production' ||
  process.env.APP_DEMO === '1' ||
  process.env.PUBLIC_DEMO === '1';

/** On the internet, where every visitor shares the same data. */
export const PUBLIC_DEMO = process.env.PUBLIC_DEMO === '1';

// `cache` runs these once per request, even if the layout and the page both need them.

export const getContext = cache(async () => {
  const db = await getDb();
  const token = (await cookies()).get(COOKIE)?.value;
  return { db, token, ctx: await readSession(db, token) };
});

export async function requireSession() {
  const { db, token, ctx } = await getContext();
  if (!ctx || !token) redirect('/login');
  return { db, token, ctx };
}

export const myInvoices = cache(async () => {
  const { db, ctx } = await requireSession();
  return listInvoices(db, ctx);
});

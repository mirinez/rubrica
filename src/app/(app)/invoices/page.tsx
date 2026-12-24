import { after } from 'next/server';
import { DEMO, myInvoices, requireSession } from '@/app/context';
import { Overview } from '@/components/overview/Overview';
import { PUBLIC_DEMO } from '@/db';
import { getPolicy } from '@/services/policy';
import { processQueue } from '@/services/queue';

export const metadata = { title: 'Overview' };

type Props = { searchParams: Promise<{ moved?: string }> };

export default async function OverviewPage({ searchParams }: Props) {
  const { db, ctx } = await requireSession();
  const [invoices, policy, { moved }] = await Promise.all([
    myInvoices(),
    getPolicy(db, ctx.companyId),
    searchParams,
  ]);
  // Picks up what was left unread if the server stopped halfway.
  if (invoices.some((invoice) => invoice.status === 'received')) after(() => processQueue(db));
  return (
    <Overview
      // Switching person or company starts the screen again.
      key={`${ctx.companyId}-${ctx.userId}`}
      invoices={invoices}
      me={{ name: ctx.name.split(' ')[0]!, role: ctx.role }}
      limits={{ auto: policy.autoLimit, single: policy.singleLimit }}
      demo={DEMO}
      publicDemo={PUBLIC_DEMO}
      justMoved={Number(moved) || null}
    />
  );
}

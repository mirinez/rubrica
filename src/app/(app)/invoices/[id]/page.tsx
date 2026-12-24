import { notFound } from 'next/navigation';
import { myInvoices, requireSession } from '@/app/context';
import { Review } from '@/components/review/Review';

export const metadata = { title: 'Review invoice' };

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { ctx } = await requireSession();
  const id = Number((await params).id);
  const invoice = (await myInvoices()).find((candidate) => candidate.id === id);
  if (!invoice || invoice.status === 'received') notFound();
  return (
    <Review
      key={`${invoice.id}-${invoice.status}`}
      invoice={invoice}
      editable={invoice.status === 'review' && ctx.role === 'accounts'}
    />
  );
}

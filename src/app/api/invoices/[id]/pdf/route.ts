import { getContext } from '@/app/context';
import { getPdf } from '@/services/invoices';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { db, ctx } = await getContext();
  const id = Number((await params).id);
  const pdf = ctx && Number.isInteger(id) ? await getPdf(db, ctx, id) : null;
  if (!pdf) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(pdf), {
    headers: {
      'content-type': 'application/pdf',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

import { after, NextResponse } from 'next/server';
import { getContext } from '@/app/context';
import { UserError } from '@/services/errors';
import { uploadInvoice } from '@/services/invoices';
import { processQueue } from '@/services/queue';

/** A little more than a PDF can weigh, to leave room for the rest of the form. */
const MAX_REQUEST_BYTES = 6_000_000;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const { db, ctx } = await getContext();
  if (!ctx) return fail('Please sign in again.', 401);
  if (Number(request.headers.get('content-length') ?? 0) > MAX_REQUEST_BYTES)
    return fail('The file is larger than 5 MB.', 413);

  const file = (await request.formData()).get('file');
  if (!(file instanceof File)) return fail('No file was sent.', 400);
  try {
    const pdf = new Uint8Array(await file.arrayBuffer());
    const id = await uploadInvoice(db, ctx, file.name, pdf);
    // The PDF is read after answering, so nobody waits for it.
    after(() => processQueue(db));
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    if (error instanceof UserError) return fail(error.message, 422);
    throw error;
  }
}

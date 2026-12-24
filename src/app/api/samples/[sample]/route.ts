import { DEMO, getContext } from '@/app/context';
import { samplePdf, scanPdf } from '@/demo/sample-pdf';
import { SAMPLES, type Sample } from '@/demo/samples';

const isSample = (name: string): name is Sample => Object.hasOwn(SAMPLES, name);

export async function GET(_: Request, { params }: { params: Promise<{ sample: string }> }) {
  const { ctx } = await getContext();
  const { sample } = await params;
  if (!ctx || !DEMO || !isSample(sample)) return new Response('Not found', { status: 404 });
  const customer = { name: ctx.company, taxId: ctx.companyTaxId };
  const pdf = sample === 'scan' ? await scanPdf() : await samplePdf(sample, customer);
  return new Response(new Uint8Array(pdf), { headers: { 'content-type': 'application/pdf' } });
}

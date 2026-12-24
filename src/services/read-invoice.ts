import { and, count, eq, gte, sql } from 'drizzle-orm';
import { PUBLIC_DEMO, type Db } from '@/db';
import { aiCalls } from '@/db/schema';
import {
  EMPTY_INVOICE,
  isEmpty,
  missingFields,
  type InvoiceData,
  type InvoiceField,
} from '@/domain/invoice';
import { aiDailyLimit, type AiReader } from '@/reading/ai-reader';
import { NoTextError, type Company, type Reading } from '@/reading/reader';
import { readWithRules } from '@/reading/rules-reader';

/** AI is paid by the page, and an invoice is rarely longer than this. */
const MAX_AI_PAGES = 10;

type PdfToRead = { id: number; companyId: number; pdf: Uint8Array; company: Company };
type Result = Reading & { aiFields: InvoiceField[]; note: string | null };

/** Rules first, because they are free and instant. AI only for what they could not find. */
export async function readInvoice(
  db: Db,
  invoice: PdfToRead,
  ai: AiReader | null,
): Promise<Result> {
  let reading: Reading = { data: EMPTY_INVOICE, boxes: {} };
  let scannedPages = 0;
  try {
    reading = await readWithRules(invoice.pdf, invoice.company.taxId);
  } catch (error) {
    if (!(error instanceof NoTextError)) throw error;
    scannedPages = error.pages;
  }
  const isScan = scannedPages > 0;
  if (!missingFields(reading.data).length) return { ...reading, aiFields: [], note: null };

  const withoutAi = (reason: string): Result => ({
    ...reading,
    aiFields: [],
    note: isScan ? `This PDF is a scan and ${reason}. Fill in the data by hand.` : null,
  });
  if (!ai) return withoutAi('AI reading is off');
  if (scannedPages > MAX_AI_PAGES) return withoutAi(`it has more than ${MAX_AI_PAGES} pages`);
  if ((await aiCallsToday(db, PUBLIC_DEMO ? undefined : invoice.companyId)) >= aiDailyLimit())
    return withoutAi('the daily AI limit has been reached');

  // Written down before calling, so a call that fails also counts towards the limit.
  const [call] = await db
    .insert(aiCalls)
    .values({ companyId: invoice.companyId, invoiceId: invoice.id })
    .returning({ id: aiCalls.id });
  try {
    const answer = await ai(invoice.pdf, invoice.company);
    const { data, aiFields } = fillGaps(reading.data, answer);
    const nothingRead = isScan && !aiFields.length;
    return {
      data,
      boxes: reading.boxes,
      aiFields,
      note: nothingRead ? 'AI could not read this scan. Fill in the data by hand.' : null,
    };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    console.error('AI reading failed:', error);
    await db.update(aiCalls).set({ error }).where(eq(aiCalls.id, call!.id));
    return withoutAi('AI could not read it');
  }
}

/** What the rules found stays, because it was copied from the text itself. */
function fillGaps(data: InvoiceData, answer: InvoiceData) {
  const aiFields = (Object.keys(answer) as InvoiceField[]).filter(
    (field) => isEmpty(data[field]) && !isEmpty(answer[field]),
  );
  const added = Object.fromEntries(aiFields.map((field) => [field, answer[field]]));
  return { data: { ...data, ...added }, aiFields };
}

/** Without a company it counts everyone, so the visitors of the public demo share one limit. */
export async function aiCallsToday(db: Db, companyId?: number) {
  const [row] = await db
    .select({ calls: count() })
    .from(aiCalls)
    .where(
      and(
        companyId ? eq(aiCalls.companyId, companyId) : undefined,
        gte(aiCalls.createdAt, sql`now() - interval '24 hours'`),
      ),
    );
  return row!.calls;
}

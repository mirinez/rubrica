import { desc, eq } from 'drizzle-orm';
import type { Db, Tx } from '@/db';
import { events, invoices, users } from '@/db/schema';
import type { Ctx } from './session';

type NewEvent = { companyId: number; invoiceId?: number; userId?: number; text: string };

/** Call it with the transaction of the change, so both are saved or neither is. */
export const logEvent = (db: Db | Tx, event: NewEvent) => db.insert(events).values(event);

export const listEvents = (db: Db, ctx: Ctx) =>
  db
    .select({
      id: events.id,
      text: events.text,
      createdAt: events.createdAt,
      name: users.name,
      invoiceId: events.invoiceId,
      number: invoices.number,
      supplier: invoices.supplier,
    })
    .from(events)
    .leftJoin(users, eq(users.id, events.userId))
    .leftJoin(invoices, eq(invoices.id, events.invoiceId))
    .where(eq(events.companyId, ctx.companyId))
    .orderBy(desc(events.createdAt), desc(events.id))
    .limit(200);

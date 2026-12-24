import { and, eq, ne, sql } from 'drizzle-orm';
import type { Db } from '@/db';
import { invoices, suppliers } from '@/db/schema';
import type { Ctx } from './session';

export const listSuppliers = (db: Db, ctx: Ctx) =>
  db
    .select({
      id: suppliers.id,
      name: suppliers.name,
      taxId: suppliers.taxId,
      iban: suppliers.iban,
      invoices: sql<number>`count(${invoices.id})::int`,
      total: sql<number>`coalesce(sum(${invoices.total}), 0)::int`,
    })
    .from(suppliers)
    .leftJoin(
      invoices,
      and(
        eq(invoices.companyId, suppliers.companyId),
        eq(invoices.taxId, suppliers.taxId),
        ne(invoices.status, 'returned'),
      ),
    )
    .where(eq(suppliers.companyId, ctx.companyId))
    .groupBy(suppliers.id)
    .orderBy(suppliers.name);

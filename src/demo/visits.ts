import { createHash, randomBytes } from 'node:crypto';
import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lt,
  notInArray,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { Db, Tx } from '@/db';
import { companies, members, users, visits } from '@/db/schema';
import { UserError } from '@/services/errors';
import { addSampleData } from './seed';
import { VISIT } from './samples';

/** The oldest copies go first, so the database never fills up. */
const MAX_VISITS = 50;

const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const oldest = () => new Date(Date.now() - VISIT.hours * 3_600_000);

/** Gives a visitor of the public demo their own companies. Returns the token for the cookie. */
export async function startVisit(db: Db) {
  const recent = db
    .select({ id: visits.id })
    .from(visits)
    .orderBy(desc(visits.id))
    .limit(MAX_VISITS - 1);
  await deleteVisits(db, or(lt(visits.createdAt, oldest()), notInArray(visits.id, recent))!);

  const token = randomBytes(32).toString('base64url');
  const userId = await addSampleData(db, hash(token));
  return { token, userId };
}

export async function findVisit(db: Db, token: string | undefined): Promise<number | null> {
  if (!token) return null;
  const [visit] = await db
    .select({ id: visits.id })
    .from(visits)
    .where(and(eq(visits.hash, hash(token)), gt(visits.createdAt, oldest())));
  return visit?.id ?? null;
}

export const endVisit = (db: Db, id: number) => deleteVisits(db, eq(visits.id, id));

/** The companies go first, with all their invoices, because the people are named in them. */
const deleteVisits = (db: Db, which: SQL) =>
  db.transaction(async (tx) => {
    const old = await tx.select({ id: visits.id }).from(visits).where(which).for('update');
    const ids = old.map((visit) => visit.id);
    if (!ids.length) return;
    await tx.delete(companies).where(inArray(companies.visitId, ids));
    await tx.delete(users).where(inArray(users.visitId, ids));
    await tx.delete(visits).where(inArray(visits.id, ids));
  });

/** The people a visitor can sign in as: only the ones in their own copy. */
export const peopleOf = (db: Db, visitId: number | null) =>
  db
    .selectDistinctOn([users.id], { id: users.id, name: users.name, role: members.role })
    .from(users)
    .innerJoin(members, eq(members.userId, users.id))
    .where(visitId === null ? isNull(users.visitId) : eq(users.visitId, visitId))
    .orderBy(asc(users.id));

/** Adds one to the uploads of a visit. Companies outside the public demo have no limit. */
export async function countUpload(tx: Tx, companyId: number, bytes: number) {
  const [company] = await tx
    .select({ visitId: companies.visitId })
    .from(companies)
    .where(eq(companies.id, companyId));
  if (!company?.visitId) return;
  if (bytes > VISIT.megabytes * 1_000_000)
    throw new UserError(`in this demo a PDF can be up to ${VISIT.megabytes} MB.`);
  const counted = await tx
    .update(visits)
    .set({ uploads: sql`${visits.uploads} + 1` })
    .where(and(eq(visits.id, company.visitId), lt(visits.uploads, VISIT.uploads)))
    .returning({ id: visits.id });
  if (!counted.length)
    throw new UserError(`you have used the ${VISIT.uploads} uploads of this demo.`);
}

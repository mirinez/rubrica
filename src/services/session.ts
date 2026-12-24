import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt } from 'drizzle-orm';
import type { Db } from '@/db';
import { companies, members, sessions, users } from '@/db/schema';
import type { Role } from '@/domain/approval';

/** Who you are and which company you are in. Every service takes it and filters by it. */
export type Ctx = {
  userId: number;
  companyId: number;
  role: Role;
  name: string;
  company: string;
  companyTaxId: string;
};

export const SESSION_DAYS = 7;

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

/** Returns the token for the cookie, or null if the person belongs to no company. */
export async function openSession(db: Db, userId: number): Promise<string | null> {
  const [membership] = await db
    .select()
    .from(members)
    .where(eq(members.userId, userId))
    .orderBy(members.companyId)
    .limit(1);
  if (!membership) return null;

  const token = randomBytes(32).toString('base64url');
  await db.insert(sessions).values({
    hash: hash(token),
    userId,
    companyId: membership.companyId,
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000),
  });
  return token;
}

/** The role is read on every request, so whoever leaves a company loses access at once. */
export async function readSession(db: Db, token: string | undefined): Promise<Ctx | null> {
  if (!token) return null;
  const [session] = await db
    .select({
      userId: users.id,
      name: users.name,
      companyId: companies.id,
      company: companies.name,
      companyTaxId: companies.taxId,
      role: members.role,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .innerJoin(companies, eq(companies.id, sessions.companyId))
    .innerJoin(
      members,
      and(eq(members.companyId, sessions.companyId), eq(members.userId, sessions.userId)),
    )
    .where(and(eq(sessions.hash, hash(token)), gt(sessions.expiresAt, new Date())));
  return session ?? null;
}

export const closeSession = (db: Db, token: string) =>
  db.delete(sessions).where(eq(sessions.hash, hash(token)));

export async function switchCompany(db: Db, token: string, ctx: Ctx, companyId: number) {
  const [membership] = await db
    .select()
    .from(members)
    .where(and(eq(members.companyId, companyId), eq(members.userId, ctx.userId)));
  if (!membership) return;
  await db
    .update(sessions)
    .set({ companyId })
    .where(eq(sessions.hash, hash(token)));
}

export const myCompanies = (db: Db, userId: number) =>
  db
    .select({ id: companies.id, name: companies.name })
    .from(members)
    .innerJoin(companies, eq(companies.id, members.companyId))
    .where(eq(members.userId, userId))
    .orderBy(companies.id);

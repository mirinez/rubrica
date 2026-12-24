import { eq } from 'drizzle-orm';
import type { Db, Tx } from '@/db';
import { policies } from '@/db/schema';
import type { Checks } from '@/domain/alerts';
import type { Limits } from '@/domain/approval';
import { money } from '@/domain/money';
import { reject } from './errors';
import { logEvent } from './events';
import type { Ctx } from './session';

export type Policy = Limits & { checks: Checks };

export async function getPolicy(db: Db | Tx, companyId: number) {
  const [policy] = await db.select().from(policies).where(eq(policies.companyId, companyId));
  return policy!;
}

export async function publishPolicy(db: Db, ctx: Ctx, policy: Policy) {
  if (ctx.role !== 'director') reject('Only the finance director can change the rules.');
  if (policy.autoLimit >= policy.singleLimit)
    reject('The first limit must be lower than the second.');

  const checksOff = Object.entries(policy.checks)
    .filter(([, on]) => !on)
    .map(([name]) => name);
  const limits = `No sign-off up to ${money(policy.autoLimit)}, one up to ${money(policy.singleLimit)}`;

  await db.transaction(async (tx) => {
    await tx.update(policies).set(policy).where(eq(policies.companyId, ctx.companyId));
    await logEvent(tx, {
      companyId: ctx.companyId,
      userId: ctx.userId,
      text: `Rules published. ${limits}${checksOff.length ? `. Checks off: ${checksOff.join(', ')}` : ''}`,
    });
  });
}

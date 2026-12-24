import { requireSession } from '@/app/context';
import { Rules } from '@/components/rules/Rules';
import { aiDailyLimit, aiIsOn } from '@/reading/ai-reader';
import { getPolicy } from '@/services/policy';
import { aiCallsToday } from '@/services/read-invoice';

export const metadata = { title: 'Supplier invoices' };

export default async function RulesPage() {
  const { db, ctx } = await requireSession();
  const { autoLimit, singleLimit, checks } = await getPolicy(db, ctx.companyId);
  return (
    <Rules
      key={`${ctx.companyId}-${ctx.userId}`}
      published={{ autoLimit, singleLimit, checks }}
      editable={ctx.role === 'director'}
      ai={{ on: aiIsOn(), used: await aiCallsToday(db, ctx.companyId), limit: aiDailyLimit() }}
    />
  );
}

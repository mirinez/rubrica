import { asc, eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { demoSignIn } from '@/app/actions';
import { DEMO, getContext } from '@/app/context';
import { Avatar } from '@/components/ui/Avatar';
import { Brand } from '@/components/ui/Brand';
import { members, users } from '@/db/schema';
import type { Role } from '@/domain/approval';

const WHAT_THEY_DO: Record<Role, string> = {
  accounts: 'Accounts. Uploads and reviews invoices. Start here.',
  manager: 'Area manager. Signs off medium and large invoices.',
  director: 'Finance director. Signs off large ones and sets the rules.',
};

export default async function LoginPage() {
  const { db, ctx } = await getContext();
  if (ctx) redirect('/invoices');
  const people = DEMO
    ? await db
        .selectDistinctOn([users.id], { id: users.id, name: users.name, role: members.role })
        .from(users)
        .innerJoin(members, eq(members.userId, users.id))
        .orderBy(asc(users.id))
    : [];
  return (
    <div className="entry">
      <main>
        <div className="brand" style={{ padding: 0 }}>
          <Brand />
        </div>
        {DEMO ? (
          <>
            <h1>Who is signing in?</h1>
            <form action={demoSignIn} className="stack">
              {people.map((person) => (
                <button key={person.id} className="person" name="user" value={person.id}>
                  <Avatar name={person.name} />
                  <span>
                    <b>{person.name}</b>
                    <br />
                    <span className="muted">{WHAT_THEY_DO[person.role]}</span>
                  </span>
                </button>
              ))}
            </form>
            <p className="muted small">Made-up people and companies, for trying the app.</p>
          </>
        ) : (
          <p>Demo sign-in is closed in this environment.</p>
        )}
      </main>
    </div>
  );
}

import { redirect } from 'next/navigation';
import { demoSignIn, startDemo } from '@/app/actions';
import { DEMO, getContext } from '@/app/context';
import { Avatar } from '@/components/ui/Avatar';
import { StartButton } from '@/components/ui/StartButton';
import { Brand } from '@/components/ui/Brand';
import { PUBLIC_DEMO } from '@/db';
import { VISIT } from '@/demo/samples';
import { peopleOf } from '@/demo/visits';
import type { Role } from '@/domain/approval';

const WHAT_THEY_DO: Record<Role, string> = {
  accounts: 'Accounts. Uploads and reviews invoices. Start here.',
  manager: 'Area manager. Signs off medium and large invoices.',
  director: 'Finance director. Signs off large ones and sets the rules.',
};

export default async function LoginPage() {
  const { db, ctx, visitId } = await getContext();
  if (ctx) redirect('/invoices');
  const isNew = PUBLIC_DEMO && !visitId;
  const people = DEMO && !isNew ? await peopleOf(db, visitId) : [];
  return (
    <div className="entry">
      <main>
        <div className="brand" style={{ padding: 0 }}>
          <Brand />
        </div>
        {isNew ? (
          <>
            <h1>Try Rúbrica as if it were yours</h1>
            <p>
              You get your own company with sample invoices. Review them, sign them off, change the
              rules and upload up to {VISIT.uploads} PDFs. Nobody else sees what you do.
            </p>
            <form action={startDemo}>
              <StartButton>Open the app</StartButton>
            </form>
            <p className="muted small">
              No account needed. Your copy is deleted after {VISIT.hours} hours.
            </p>
          </>
        ) : DEMO ? (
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
            {PUBLIC_DEMO && (
              <form action={startDemo}>
                <StartButton plain>Start again with new data</StartButton>
              </form>
            )}
          </>
        ) : (
          <p>Demo sign-in is closed in this environment.</p>
        )}
      </main>
    </div>
  );
}

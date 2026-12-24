import Link from 'next/link';
import type { ReactNode } from 'react';
import { demoSignIn, pickCompany, signOut } from '@/app/actions';
import { DEMO, myInvoices, requireSession } from '@/app/context';
import { Breadcrumb } from '@/components/layout/Breadcrumb';
import { Nav } from '@/components/layout/Nav';
import { Avatar } from '@/components/ui/Avatar';
import { Brand } from '@/components/ui/Brand';
import { Icon } from '@/components/ui/Icon';
import { users } from '@/db/schema';
import { ROLE_NAME } from '@/domain/approval';
import { myCompanies } from '@/services/session';

/** The menu and the top bar around every page. Without a session, it goes to the login page. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const { db, ctx } = await requireSession();
  const [companies, people, invoices] = await Promise.all([
    myCompanies(db, ctx.userId),
    DEMO ? db.select().from(users).orderBy(users.id) : [],
    myInvoices(),
  ]);
  return (
    <div className="app">
      <aside className="menu">
        <Link className="brand" href="/invoices">
          <Brand />
        </Link>
        <Nav
          toReview={invoices.filter((invoice) => invoice.status === 'review').length}
          toSign={invoices.filter((invoice) => !invoice.blockedBy).length}
        />
        <details className="pick company" key={ctx.companyId}>
          <summary aria-label={`Switch company. Now: ${ctx.company}`}>
            <Avatar name={ctx.company} />
            <span className="grow">
              <b>{ctx.company}</b>
              <br />
              <span className="muted small">{ROLE_NAME[ctx.role]}</span>
            </span>
            <Icon name="chevrons" />
          </summary>
          <form action={pickCompany} className="list">
            {companies.map((company) => (
              <button key={company.id} name="company" value={company.id}>
                {company.name}
                {company.id === ctx.companyId && <Icon name="ok" />}
              </button>
            ))}
          </form>
        </details>
      </aside>
      <div className="content">
        <div className="topbar">
          <Breadcrumb company={ctx.company} />
          <details className="pick" key={ctx.userId}>
            <summary aria-label={`Account: ${ctx.name}`}>
              <Avatar name={ctx.name} />
              {ctx.name}
              <Icon name="chevrons" size={14} />
            </summary>
            <div className="list">
              {DEMO && (
                <form action={demoSignIn}>
                  <p className="muted small">Try as someone else</p>
                  {people.map((person) => (
                    <button key={person.id} name="user" value={person.id}>
                      {person.name}
                      {person.id === ctx.userId && <Icon name="ok" />}
                    </button>
                  ))}
                </form>
              )}
              <form action={signOut}>
                <button>Log out</button>
              </form>
            </div>
          </details>
        </div>
        <main className="board">{children}</main>
      </div>
    </div>
  );
}

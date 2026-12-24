import { requireSession } from '@/app/context';
import { Card } from '@/components/invoice/cards';
import { ALERT_ICON } from '@/components/invoice/signal';
import { STAGES } from '@/components/invoice/stages';
import { Avatar } from '@/components/ui/Avatar';
import { Dot, type IconName, type Tone } from '@/components/ui/Icon';
import { ALERTS, type AlertCode } from '@/domain/alerts';
import type { Stage } from '@/domain/approval';
import { money } from '@/domain/money';
import { getPolicy } from '@/services/policy';

export const metadata = { title: 'How it works' };
const STEPS: Stage[] = ['received', 'review', 'manager', 'director', 'ready', 'exported'];

const PEOPLE = [
  {
    name: 'Míriam D. Martínez',
    role: 'Accounts',
    does: 'Uploads invoices, fixes the data and exports them for payment.',
    cannot: 'Cannot approve the spending.',
  },
  {
    name: 'Lara Oliver',
    role: 'Area manager',
    does: 'Confirms that the purchase was really ordered. Gives the first sign-off.',
    cannot: 'Cannot upload invoices or change the rules.',
  },
  {
    name: 'Alina Ferrer',
    role: 'Finance director',
    does: 'Gives the second sign-off on large amounts and sets the limits.',
    cannot: 'Cannot upload invoices or sign off before Lara.',
  },
];

const COLOURS: { icon: IconName; tone: Tone; text: string }[] = [
  { icon: 'pencil', tone: 'check', text: 'Purple: needs a look' },
  { icon: 'calendar', tone: 'urgent', text: 'Pink: urgent or rejected' },
  { icon: 'doc', tone: 'auto', text: 'Magenta: done by the app' },
  { icon: 'ok', tone: 'ok', text: 'Teal: approved' },
  { icon: 'calendar', tone: 'normal', text: 'Grey: nothing new' },
];

export default async function HelpPage() {
  const { db, ctx } = await requireSession();
  const { autoLimit, singleLimit } = await getPolicy(db, ctx.companyId);
  return (
    <>
      <header className="bar">
        <h1>How it works</h1>
      </header>
      <div className="guide">
        <section>
          <h2>What it is for</h2>
          <p>
            A company gets invoices from its suppliers and has to pay them. Before paying, three
            things need checking: that the data is right, that the purchase was really ordered, and
            that it is not a scam. The app takes each invoice through those checks, in order, and
            notes who did what.
          </p>
        </section>
        <section>
          <h2>Who uses the app</h2>
          <p>
            There are three people because nobody should be able to add an invoice and approve it
            alone. A mistake or a scam has to get past several pairs of eyes.
          </p>
          <div className="grid">
            {PEOPLE.map((person, index) => (
              <article key={person.name} className="card still">
                <div className="body">
                  <div className="row">
                    <Avatar name={person.name} color={index} />
                    <span>
                      <b>{person.name}</b>
                      <br />
                      <span className="muted small">{person.role}</span>
                    </span>
                  </div>
                  <p>{person.does}</p>
                  <p className="muted small">{person.cannot}</p>
                </div>
              </article>
            ))}
          </div>
          <p className="muted">
            To try it, switch person at the top right. In a real company, each one would sign in
            with their own account.
          </p>
        </section>
        <section>
          <h2>The path of an invoice</h2>
          <div className="grid">
            {STEPS.map((stage, index) => {
              const { icon, tone, name, what, who } = STAGES[stage];
              return (
                <Card key={stage} icon={icon} tone={tone} title={`${index + 1}. ${name}`}>
                  <p>{what}</p>
                  <p className="muted small">Who: {who}</p>
                </Card>
              );
            })}
          </div>
        </section>
        <section>
          <h2>Who has to sign off</h2>
          <div className="table">
            <table>
              <thead>
                <tr>
                  <th>Amount</th>
                  <th>Sign-offs</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Up to {money(autoLimit)}</td>
                  <td>None, if the supplier is already known</td>
                </tr>
                <tr>
                  <td>Up to {money(singleLimit)}</td>
                  <td>Area manager</td>
                </tr>
                <tr>
                  <td>Over {money(singleLimit)}</td>
                  <td>Area manager and finance director</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="muted">
            The finance director can change these limits in Supplier invoices.
          </p>
        </section>
        <section>
          <h2>Where AI helps</h2>
          <p>
            Most PDFs carry their text inside, so plain rules read them for free. When the PDF is a
            scan, or something is missing, AI reads it. AI only copies data: it never approves,
            signs off or pays. The same checks run on what it read, and a person always compares it
            with the PDF.
          </p>
        </section>
        <section>
          <h2>What each alert means</h2>
          <div className="table">
            <table>
              <thead>
                <tr>
                  <th>Alert</th>
                  <th>What is wrong</th>
                  <th>What to do</th>
                </tr>
              </thead>
              <tbody>
                {(Object.keys(ALERTS) as AlertCode[]).map((code) => (
                  <tr key={code}>
                    <td>
                      <span className="pill t-check">
                        <Dot name={ALERT_ICON[code]} tone="check" />
                        {ALERTS[code].title}
                      </span>
                    </td>
                    <td>{ALERTS[code].why}</td>
                    <td>{ALERTS[code].todo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section>
          <h2>What each colour means</h2>
          <div className="row wrap">
            {COLOURS.map(({ icon, tone, text }) => (
              <span key={tone} className={`pill t-${tone}`}>
                <Dot name={icon} tone={tone} />
                {text}
              </span>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

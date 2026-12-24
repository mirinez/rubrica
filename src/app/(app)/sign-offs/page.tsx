import Link from 'next/link';
import { myInvoices, requireSession } from '@/app/context';
import { Card } from '@/components/invoice/cards';
import { signalOf } from '@/components/invoice/signal';
import { SignOff } from '@/components/invoice/SignOff';
import { money } from '@/domain/money';

export const metadata = { title: 'My sign-offs' };

export default async function SignOffsPage() {
  const { ctx } = await requireSession();
  const waitingForMe = (await myInvoices()).filter((invoice) => !invoice.blockedBy);
  return (
    <>
      <header className="bar">
        <h1>My sign-offs</h1>
        <span className="muted small">
          Signing off means you recognise the purchase and it can be paid.
        </span>
      </header>
      {waitingForMe.length ? (
        <div className="grid">
          {waitingForMe.map((invoice) => {
            const { icon, tone, text } = signalOf(invoice);
            return (
              <Card key={invoice.id} icon={icon} tone={tone} title={text}>
                <div>
                  <h2>{invoice.supplier}</h2>
                  <p className="muted">
                    {invoice.description}, {invoice.number}
                  </p>
                </div>
                <div>
                  <div className="amount num">{money(invoice.total)}</div>
                  <Link className="purple small" href={`/invoices/${invoice.id}`}>
                    View PDF
                  </Link>
                </div>
                <SignOff invoice={invoice} />
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="table">
          <p className="empty">
            {ctx.role === 'accounts'
              ? 'Accounts does not sign off invoices. To try it, switch to Lara or Alina at the top right.'
              : 'You have nothing to sign off.'}
          </p>
        </div>
      )}
    </>
  );
}

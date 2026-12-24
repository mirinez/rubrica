import Link from 'next/link';
import type { ReactNode } from 'react';
import { AiCard, AlertCard, Card, NoteCard } from '@/components/invoice/cards';
import { InvoiceHistory, InvoicePath } from '@/components/invoice/InvoiceTimeline';
import { signalOf } from '@/components/invoice/signal';
import { SignOff } from '@/components/invoice/SignOff';
import { STAGES } from '@/components/invoice/stages';
import { Dot, Icon } from '@/components/ui/Icon';
import type { Role, Stage } from '@/domain/approval';
import { money } from '@/domain/money';
import type { Invoice } from '@/services/invoices';
import { countInvoices } from './InvoiceMap';
import type { InvoicesByStage, Me } from './types';

type NextUpProps = {
  me: Me;
  byStage: InvoicesByStage;
  onSelectInvoice: (id: number) => void;
  onExport: () => void;
};

/** The first thing you see: what needs you, in order, each task with its button. */
export function NextUp({ me, byStage, onSelectInvoice, onExport }: NextUpProps) {
  const isAccounts = me.role === 'accounts';
  const toDo = isAccounts
    ? byStage.review
    : [...byStage.manager, ...byStage.director].filter((invoice) => !invoice.blockedBy);
  const [first] = toDo;
  const toExport = isAccounts ? byStage.ready.length : 0;

  return (
    <>
      <div>
        <h2>Hi, {me.name}</h2>
        <p className="muted">
          {first || toExport ? 'Here is what needs you.' : 'Nothing pending.'}
        </p>
      </div>
      {first && (
        <Card
          icon={isAccounts ? 'pencil' : 'sign'}
          tone="check"
          title={`${countInvoices(toDo.length)} to ${isAccounts ? 'review' : 'sign off'}`}
        >
          <p className="muted">
            Start with <b className="ink">{first.supplier || first.fileName}</b>.{' '}
            {signalOf(first).text}.
          </p>
          {isAccounts ? (
            <Link className="button primary" href={`/invoices/${first.id}`}>
              Review
            </Link>
          ) : (
            <button className="button primary" onClick={() => onSelectInvoice(first.id)}>
              View and sign off
            </button>
          )}
        </Card>
      )}
      {toExport > 0 && (
        <Card icon="euro" tone="ok" title={`${countInvoices(toExport)} ready to pay`}>
          <p className="muted">Download the file for accounting.</p>
          <button className="button" onClick={onExport}>
            <Icon name="download" />
            Export CSV
          </button>
        </Card>
      )}
      <section>
        <h3>Reading the map</h3>
        <p className="muted">Each box is a step. Invoices follow the lines until they are done.</p>
        <Link className="purple" href="/help">
          How it works
        </Link>
      </section>
    </>
  );
}

type StageDetailsProps = {
  stage: Stage;
  invoices: Invoice[];
  role: Role;
  onExport: () => void;
  renderRow: (invoice: Invoice) => ReactNode;
};

export function StageDetails({ stage, invoices, role, onExport, renderRow }: StageDetailsProps) {
  const { name, icon, tone, what, who } = STAGES[stage];
  return (
    <>
      <div className="row">
        <Dot name={icon} tone={tone} size={28} />
        <h2>{name}</h2>
      </div>
      <p>{what}</p>
      <dl>
        <div>
          <dt>Who handles it</dt>
          <dd>{who}</dd>
        </div>
      </dl>
      {stage === 'ready' && role === 'accounts' && (
        <button className="button primary" disabled={!invoices.length} onClick={onExport}>
          <Icon name="download" />
          Export {countInvoices(invoices.length)}
        </button>
      )}
      {invoices.length > 0 && (
        <section>
          <h3>Invoices</h3>
          {invoices.map(renderRow)}
        </section>
      )}
    </>
  );
}

export function InvoiceDetails({ invoice, role }: { invoice: Invoice; role: Role }) {
  const signal = signalOf(invoice);
  const canReview = invoice.stage === 'review' && role === 'accounts';
  const [mainAlert] = invoice.alerts;
  return (
    <>
      <div>
        <h2>{invoice.supplier || invoice.fileName}</h2>
        <p className="muted small">
          {[invoice.description, invoice.number].filter(Boolean).join(', ')}
        </p>
      </div>
      <div>
        <div className="amount num">{money(invoice.total)}</div>
        <span className={`pill t-${signal.tone}`}>
          <Dot name={signal.icon} tone={signal.tone} />
          {signal.text}
        </span>
      </div>
      <NoteCard invoice={invoice} />
      <AiCard invoice={invoice} />
      {mainAlert && <AlertCard alert={mainAlert} />}
      {invoice.stage === 'received' ? (
        <p className="muted">{STAGES.received.what}</p>
      ) : (
        <Link className={`button${canReview ? ' primary' : ''}`} href={`/invoices/${invoice.id}`}>
          {canReview ? 'Review' : 'View PDF'}
        </Link>
      )}
      <SignOff invoice={invoice} />
      <InvoicePath invoice={invoice} />
      <InvoiceHistory invoice={invoice} />
    </>
  );
}

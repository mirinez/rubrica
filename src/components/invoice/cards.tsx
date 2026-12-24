import type { ReactNode } from 'react';
import { Dot, type IconName, type Tone } from '@/components/ui/Icon';
import { ALERTS, type Alert } from '@/domain/alerts';
import type { Invoice } from '@/services/invoices';
import { ALERT_ICON, wasRejected } from './signal';

type CardProps = { icon: IconName; tone: Tone; title: ReactNode; children: ReactNode };

/** A white card with a coloured strip on top. */
export function Card({ icon, tone, title, children }: CardProps) {
  return (
    <article className="card still">
      <span className={`strip t-${tone}`}>
        <Dot name={icon} tone={tone} />
        {title}
      </span>
      <div className="body">{children}</div>
    </article>
  );
}

export function AlertCard({
  alert,
  children,
}: {
  alert: Pick<Alert, 'code' | 'text'>;
  children?: ReactNode;
}) {
  const { title, why, todo } = ALERTS[alert.code];
  return (
    <Card icon={ALERT_ICON[alert.code]} tone="check" title={title}>
      <p>
        <b>{alert.text}</b>
      </p>
      <p className="muted">{why}</p>
      <p>{todo}</p>
      {children}
    </Card>
  );
}

export function AiCard({ invoice }: { invoice: Invoice }) {
  const count = invoice.aiFields.length;
  if (!count || invoice.stage !== 'review') return null;
  return (
    <Card icon="spark" tone="auto" title="Read with AI">
      <p>
        <b>{count === 1 ? '1 field was' : `${count} fields were`} read by AI.</b>
      </p>
      <p className="muted">
        AI can misread a number. The checks still run, but compare the marked fields with the PDF
        before you approve.
      </p>
    </Card>
  );
}

/** Why it was rejected or returned, or why it could not be read. */
export function NoteCard({ invoice }: { invoice: Invoice }) {
  if (!invoice.note) return null;
  if (invoice.stage === 'returned')
    return (
      <Card icon="undo" tone="urgent" title="Reason">
        {invoice.note}
      </Card>
    );
  if (wasRejected(invoice))
    return (
      <Card icon="undo" tone="urgent" title="Rejected">
        {invoice.note}
      </Card>
    );
  return (
    <Card icon="pencil" tone="check" title="Could not be read">
      {invoice.note}
    </Card>
  );
}

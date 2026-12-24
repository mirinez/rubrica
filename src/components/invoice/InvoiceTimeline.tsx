import { Icon } from '@/components/ui/Icon';
import type { Stage } from '@/domain/approval';
import { dayInSpain, shortDate } from '@/domain/dates';
import type { Invoice } from '@/services/invoices';
import { STAGES } from './stages';

/** What is done, where the invoice is now and what is left. */
export function InvoicePath({ invoice }: { invoice: Invoice }) {
  if (invoice.stage === 'returned') return null;
  const signoffStages = invoice.signoffs.map((signoff) => signoff.role as Stage);
  const stages: Stage[] = ['received', 'review', ...signoffStages, 'ready', 'exported'];
  const current = stages.indexOf(invoice.stage);

  return (
    <section>
      <h3>Its path</h3>
      <ol className="path">
        {stages.map((stage, index) => {
          const isHere = index === current;
          const isDone = index < current || invoice.stage === 'exported';
          const signer = invoice.signoffs.find((signoff) => signoff.role === stage)?.name;
          return (
            <li
              key={stage}
              className={isDone ? 'done' : isHere ? 'here' : ''}
              aria-current={isHere ? 'step' : undefined}
            >
              <span className="dot">{isDone && <Icon name="ok" size={11} stroke={2.2} />}</span>
              <span>
                {STAGES[stage].name}
                <span className="muted small">
                  {isDone && signer && `, ${signer}`}
                  {!isDone && isHere && `, now. ${STAGES[stage].who}`}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      {invoice.stage === 'review' && <p className="muted small">Sign-offs depend on the amount.</p>}
    </section>
  );
}

export function InvoiceHistory({ invoice }: { invoice: Invoice }) {
  return (
    <section>
      <h3>History</h3>
      {invoice.events.map((event, index) => (
        <div className="event" key={index}>
          <time>{shortDate(dayInSpain(event.createdAt))}</time>
          <span>
            {event.text}
            {event.name && <span className="muted">, {event.name}</span>}
          </span>
        </div>
      ))}
    </section>
  );
}

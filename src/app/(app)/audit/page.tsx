import Link from 'next/link';
import { requireSession } from '@/app/context';
import { Dot, type IconName, type Tone } from '@/components/ui/Icon';
import { listEvents } from '@/services/events';

export const metadata = { title: 'Audit log' };

const dateAndTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Madrid',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

// The first match wins.
const LOOKS: [RegExp, IconName, Tone][] = [
  [/^(Rejected|Returned)/, 'undo', 'urgent'],
  [/^Data read with AI/, 'spark', 'auto'],
  [/^Data read/, 'doc', 'auto'],
  [/^(Signed|Exported|Auto)/, 'ok', 'ok'],
  [/^Invoice uploaded/, 'upload', 'normal'],
  [/./, 'pencil', 'check'],
];

function EventIcon({ text }: { text: string }) {
  const [, icon, tone] = LOOKS.find(([pattern]) => pattern.test(text))!;
  return <Dot name={icon} tone={tone} size={22} />;
}

export default async function AuditPage() {
  const { db, ctx } = await requireSession();
  const events = await listEvents(db, ctx);
  return (
    <>
      <header className="bar">
        <h1>Audit log</h1>
        <span className="muted small">Who did what, and when.</span>
      </header>
      <div className="table">
        <table>
          <thead>
            <tr>
              <th>When</th>
              <th>Who</th>
              <th>What</th>
              <th>Invoice</th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id}>
                <td className="num nowrap">{dateAndTime.format(event.createdAt)}</td>
                <td>{event.name ?? <span className="muted">The app</span>}</td>
                <td>
                  <span className="row">
                    <EventIcon text={event.text} />
                    {event.text}
                  </span>
                </td>
                <td>
                  {event.invoiceId && (
                    <Link prefetch={false} className="purple" href={`/invoices/${event.invoiceId}`}>
                      {event.supplier ? `${event.supplier}, ${event.number}` : 'Not read yet'}
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

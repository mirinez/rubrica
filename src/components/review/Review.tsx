'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { approveData, previewAlerts, returnInvoice } from '@/app/actions';
import { AiCard, NoteCard } from '@/components/invoice/cards';
import { InvoiceHistory, InvoicePath } from '@/components/invoice/InvoiceTimeline';
import { ReasonForm } from '@/components/invoice/ReasonForm';
import { SignOff } from '@/components/invoice/SignOff';
import { STAGES } from '@/components/invoice/stages';
import { ErrorText } from '@/components/ui/ErrorText';
import { Icon } from '@/components/ui/Icon';
import type { Alert } from '@/domain/alerts';
import type { InvoiceField } from '@/domain/invoice';
import { money, toText } from '@/domain/money';
import type { Invoice } from '@/services/invoices';
import { FIELDS, toFormValues, toInvoiceData, type FormValues } from './fields';
import { ReviewAlerts } from './ReviewAlerts';

// pdf.js only works in the browser.
const PdfViewer = dynamic(() => import('./PdfViewer').then((module) => module.PdfViewer), {
  ssr: false,
  loading: () => <div className="paper" />,
});

const TYPING_PAUSE_MS = 250;

/** Asks the server for the alerts once typing stops, and ignores answers that arrive too late. */
function useAlerts(invoice: Invoice, values: FormValues, editable: boolean) {
  const [alerts, setAlerts] = useState<Alert[]>(invoice.alerts);
  useEffect(() => {
    if (!editable) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const fresh = await previewAlerts(invoice.id, toInvoiceData(values)).catch(() => null);
      if (fresh && !stale) setAlerts(fresh);
    }, TYPING_PAUSE_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [values, editable, invoice.id]);
  return alerts;
}

function titleFor(alerts: Alert[], readWithAi: boolean) {
  if (alerts.length) return `${alerts.length} ${alerts.length === 1 ? 'thing' : 'things'} to check`;
  // With AI, passing the checks does not mean every value was read right.
  return readWithAi ? 'Checks passed' : 'All correct';
}

/** The PDF on one side and its data on the other. Editable only while it waits for review. */
export function Review({ invoice, editable }: { invoice: Invoice; editable: boolean }) {
  const router = useRouter();
  const [values, setValues] = useState(() => toFormValues(invoice));
  const [focused, setFocused] = useState<InvoiceField>(invoice.alerts[0]?.field ?? 'total');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string>();
  const [waiting, startTransition] = useTransition();
  const alerts = useAlerts(invoice, values, editable);

  useEffect(() => {
    if (editable) router.prefetch('/invoices');
  }, [editable, router]);

  const data = toInvoiceData(values);
  const sum = data.base !== null && data.vat !== null ? data.base + data.vat : null;
  const canApprove = alerts.every((alert) => alert.type === 'confirm' && confirmed);

  const change = (field: InvoiceField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setError(undefined);
    // The confirmation was for the previous account.
    if (field === 'iban' || field === 'taxId') setConfirmed(false);
  };

  const goBack = () => router.push(`/invoices?moved=${invoice.id}`);

  const approve = () =>
    startTransition(async () => {
      const result = await approveData(invoice.id, data, confirmed);
      if (result.error) setError(result.error);
      else goBack();
    });

  const sendBack = async (reason: string) => {
    const result = await returnInvoice(invoice.id, reason);
    if (!result.error) goBack();
    return result;
  };

  return (
    <>
      <header className="bar">
        <Link href="/invoices" aria-label="Back to overview" className="round back">
          <Icon name="back" size={17} />
        </Link>
        <h1>{invoice.supplier || invoice.fileName}</h1>
        <span className="tag">{STAGES[invoice.stage].name}</span>
        <span className="grow" />
        {editable && (
          <>
            <ReasonForm text="Return" question="Why are you returning it?" send={sendBack} />
            <button className="button primary" disabled={!canApprove || waiting} onClick={approve}>
              {waiting ? 'Saving' : 'Approve data'}
            </button>
          </>
        )}
      </header>

      <div className="columns">
        <section className="sheet" aria-label="Original document">
          <PdfViewer id={invoice.id} box={invoice.boxes[focused]} />
        </section>
        <aside className="panel width" aria-label="Invoice data">
          {editable ? (
            <div>
              <h2>{titleFor(alerts, invoice.aiFields.length > 0)}</h2>
              <p className="muted small">
                {alerts.length
                  ? 'Solve it and you can approve.'
                  : 'Compare with the PDF and approve.'}
              </p>
            </div>
          ) : (
            <h2>{money(invoice.total)}</h2>
          )}
          <NoteCard invoice={invoice} />
          <AiCard invoice={invoice} />
          {editable && (
            <div className="stack" aria-live="polite">
              <ReviewAlerts
                alerts={alerts}
                sum={sum}
                onFixTotal={(total) => {
                  change('total', toText(total));
                  setFocused('total');
                }}
                confirmed={confirmed}
                onConfirm={setConfirmed}
              />
              <ErrorText>{error}</ErrorText>
            </div>
          )}
          <div className="data">
            {FIELDS.map(({ name, label, wide, placeholder }) => {
              const alert = alerts.find((candidate) => candidate.field === name);
              const isWrong = alert?.type === 'error';
              const isDoubtful = alert?.type === 'confirm' && !confirmed;
              return (
                <label
                  key={name}
                  className={`fieldbox${wide ? ' full' : ''}${isWrong || isDoubtful ? ' wrong' : ''}`}
                >
                  <span>
                    {label}
                    {invoice.stage === 'review' && invoice.aiFields.includes(name) && <em>AI</em>}
                  </span>
                  <input
                    name={name}
                    className="num"
                    value={values[name]}
                    readOnly={!editable}
                    aria-invalid={isWrong}
                    onFocus={() => setFocused(name)}
                    onChange={(event) => change(name, event.target.value)}
                    placeholder={placeholder}
                  />
                </label>
              );
            })}
          </div>
          <SignOff invoice={invoice} />
          <InvoicePath invoice={invoice} />
          <InvoiceHistory invoice={invoice} />
        </aside>
      </div>
    </>
  );
}

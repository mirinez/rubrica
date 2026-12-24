'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { STAGES } from '@/components/invoice/stages';
import { Icon } from '@/components/ui/Icon';
import type { Stage } from '@/domain/approval';
import { daysUntil } from '@/domain/dates';
import type { Invoice } from '@/services/invoices';
import { InvoiceMap } from './InvoiceMap';
import { InvoiceRow } from './InvoiceRow';
import { InvoiceTable } from './InvoiceTable';
import { InvoiceDetails, NextUp, StageDetails } from './panels';
import type { InvoicesByStage, Me, Selection } from './types';
import { Upload } from './Upload';

const REFRESH_MS = 500;
const ARRIVING_MS = 1500;
const TOAST_MS = 5000;

const isOpen = (invoice: Invoice) => invoice.stage !== 'exported' && invoice.stage !== 'returned';

const FILTERS = {
  All: () => true,
  'Due in 7 days': (invoice: Invoice) =>
    isOpen(invoice) && !!invoice.dueDate && daysUntil(invoice.dueDate) <= 7,
  'With alerts': (invoice: Invoice) =>
    invoice.alerts.length > 0 || (invoice.stage === 'review' && !!invoice.note),
};
type Filter = keyof typeof FILTERS;

function groupByStage(invoices: Invoice[]): InvoicesByStage {
  const groups = Object.fromEntries(
    Object.keys(STAGES).map((stage) => [stage, [] as Invoice[]]),
  ) as InvoicesByStage;
  for (const invoice of invoices) groups[invoice.stage].push(invoice);
  // They come sorted by due date. Here, alerts go first and finished ones from newest to oldest.
  groups.review.sort((a, b) => Number(b.alerts.length > 0) - Number(a.alerts.length > 0));
  groups.exported.reverse();
  groups.returned.reverse();
  return groups;
}

/** Tells which invoices have just moved to another step, so that only those are animated. */
function useArriving(invoices: Invoice[], justMoved: number | null) {
  const [settled, setSettled] = useState(
    () =>
      new Map(
        invoices
          .filter((invoice) => invoice.id !== justMoved)
          .map((invoice) => [invoice.id, invoice.stage]),
      ),
  );
  useEffect(() => {
    const timer = setTimeout(
      () => setSettled(new Map(invoices.map((invoice) => [invoice.id, invoice.stage]))),
      ARRIVING_MS,
    );
    return () => clearTimeout(timer);
  }, [invoices]);
  return (invoice: Invoice) => settled.get(invoice.id) !== invoice.stage;
}

function useToast() {
  const [toast, setToast] = useState('');
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);
  return [toast, setToast] as const;
}

type Props = {
  invoices: Invoice[];
  me: Me;
  limits: { auto: number; single: number };
  demo: boolean;
  publicDemo: boolean;
  /** The invoice someone has just approved, to select it and animate it. */
  justMoved: number | null;
};

export function Overview({ invoices, me, limits, demo, publicDemo, justMoved }: Props) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('All');
  const [search, setSearch] = useState('');
  const [asTable, setAsTable] = useState(false);
  const [selection, setSelection] = useState<Selection>(justMoved ? { invoice: justMoved } : null);
  const [toast, setToast] = useToast();
  const isArriving = useArriving(invoices, justMoved);
  const byStage = useMemo(() => groupByStage(invoices), [invoices]);

  const isReading = byStage.received.length > 0;
  useEffect(() => {
    if (!isReading) return;
    const timer = setInterval(() => router.refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [isReading, router]);

  // Clean the address, so a reload does not animate it again.
  useEffect(() => {
    if (justMoved) window.history.replaceState(null, '', '/invoices');
  }, [justMoved]);

  const selectedInvoice =
    selection && 'invoice' in selection
      ? invoices.find((invoice) => invoice.id === selection.invoice)
      : undefined;
  const selectedStage = selection && 'stage' in selection ? selection.stage : undefined;
  const selectInvoice = (id: number) => setSelection({ invoice: id });
  const selectStage = (stage: Stage) => setSelection({ stage });

  const query = search.trim().toLowerCase();
  const matches = (invoice: Invoice) =>
    FILTERS[filter](invoice) &&
    `${invoice.supplier} ${invoice.number} ${invoice.fileName}`.toLowerCase().includes(query);

  async function exportReady() {
    const response = await fetch('/api/export', { method: 'POST' });
    if (!response.ok) {
      const { error } = (await response.json()) as { error: string };
      setToast(error);
      return;
    }
    const url = URL.createObjectURL(await response.blob());
    Object.assign(document.createElement('a'), { href: url, download: 'invoices.csv' }).click();
    URL.revokeObjectURL(url);
    setToast('File downloaded. The invoices are now Done.');
    selectStage('exported');
    router.refresh();
  }

  const renderRow = (invoice: Invoice) => (
    <InvoiceRow
      key={invoice.id}
      invoice={invoice}
      selected={selectedInvoice?.id === invoice.id}
      dimmed={!matches(invoice)}
      arriving={isArriving(invoice)}
      onSelect={() => selectInvoice(invoice.id)}
    />
  );

  return (
    <>
      <header className="bar">
        <h1>Overview</h1>
        <span className="grow" />
        <label className="search">
          <Icon name="find" />
          <input
            type="search"
            aria-label="Search invoices"
            placeholder="Supplier or number"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        {me.role === 'accounts' && (
          <Upload
            demo={demo}
            publicDemo={publicDemo}
            onUploaded={(id) => {
              selectInvoice(id);
              setToast('Invoice uploaded. Reading the PDF.');
            }}
          />
        )}
      </header>

      <div className="columns">
        <div className="stagearea">
          {asTable ? (
            <InvoiceTable
              invoices={invoices.filter(matches)}
              selectedId={selectedInvoice?.id}
              onSelect={selectInvoice}
            />
          ) : (
            <InvoiceMap
              byStage={byStage}
              role={me.role}
              limits={limits}
              selectedStage={selectedStage}
              onSelectStage={selectStage}
              renderRow={renderRow}
            />
          )}
          <div className="floating">
            {(Object.keys(FILTERS) as Filter[]).map((name) => (
              <button key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>
                {name}
              </button>
            ))}
            <i />
            <button className="neutral" aria-pressed={!asTable} onClick={() => setAsTable(false)}>
              Map
            </button>
            <button className="neutral" aria-pressed={asTable} onClick={() => setAsTable(true)}>
              Table
            </button>
          </div>
        </div>

        <aside
          className="panel"
          aria-label="Details"
          // A new key replays the entrance animation.
          key={selectedInvoice ? `${selectedInvoice.id}-${selectedInvoice.stage}` : selectedStage}
        >
          {(selectedInvoice || selectedStage) && (
            <button className="close" onClick={() => setSelection(null)}>
              <Icon name="back" size={14} />
              What&apos;s next
            </button>
          )}
          {selectedInvoice ? (
            <InvoiceDetails invoice={selectedInvoice} role={me.role} />
          ) : selectedStage ? (
            <StageDetails
              stage={selectedStage}
              invoices={byStage[selectedStage]}
              role={me.role}
              onExport={() => void exportReady()}
              renderRow={renderRow}
            />
          ) : (
            <NextUp
              me={me}
              byStage={byStage}
              onSelectInvoice={selectInvoice}
              onExport={() => void exportReady()}
            />
          )}
        </aside>
      </div>

      {toast && (
        <p className="toast" role="status">
          {toast}
        </p>
      )}
    </>
  );
}

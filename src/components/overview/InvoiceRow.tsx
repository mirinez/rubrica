import { signalOf } from '@/components/invoice/signal';
import { Dot } from '@/components/ui/Icon';
import { money } from '@/domain/money';
import type { Invoice } from '@/services/invoices';

export type RowProps = {
  invoice: Invoice;
  selected: boolean;
  dimmed: boolean;
  arriving: boolean;
  onSelect: () => void;
};

export function InvoiceRow({ invoice, selected, dimmed, arriving, onSelect }: RowProps) {
  const signal = signalOf(invoice);
  return (
    <button
      className={`item${dimmed ? ' dim' : ''}${arriving ? ' arriving' : ''}`}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <Dot name={signal.icon} tone={signal.tone} size={22} />
      <span className="grow">
        <span className="short">{invoice.supplier || invoice.fileName}</span>
        <span className={`short small x-${signal.tone}`}>{signal.text}</span>
      </span>
      <span className="num small">{invoice.total === null ? '' : money(invoice.total)}</span>
    </button>
  );
}

import { signalOf } from '@/components/invoice/signal';
import { STAGES } from '@/components/invoice/stages';
import { Dot } from '@/components/ui/Icon';
import { showDate } from '@/domain/dates';
import { money } from '@/domain/money';
import type { Invoice } from '@/services/invoices';

type Props = { invoices: Invoice[]; selectedId?: number; onSelect: (id: number) => void };

export function InvoiceTable({ invoices, selectedId, onSelect }: Props) {
  return (
    <div className="table">
      <table>
        <thead>
          <tr>
            <th>Supplier</th>
            <th>Status</th>
            <th>Step</th>
            <th>Due</th>
            <th className="right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((invoice) => {
            const signal = signalOf(invoice);
            return (
              <tr
                key={invoice.id}
                aria-selected={selectedId === invoice.id}
                onClick={() => onSelect(invoice.id)}
              >
                <td>
                  <button className="linkbtn">{invoice.supplier || invoice.fileName}</button>
                  <div className="muted small">{invoice.number}</div>
                </td>
                <td>
                  <span className={`pill t-${signal.tone}`}>
                    <Dot name={signal.icon} tone={signal.tone} />
                    {signal.text}
                  </span>
                </td>
                <td>{STAGES[invoice.stage].name}</td>
                <td className="num">{showDate(invoice.dueDate)}</td>
                <td className="right num">
                  <b>{money(invoice.total)}</b>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!invoices.length && <p className="empty muted">No invoices match.</p>}
    </div>
  );
}

import type { CSSProperties, ReactNode } from 'react';
import { STAGES } from '@/components/invoice/stages';
import { Dot } from '@/components/ui/Icon';
import type { Role, Stage } from '@/domain/approval';
import { money } from '@/domain/money';
import type { Invoice } from '@/services/invoices';
import { BOX_WIDTH, layoutMap, MAP_WIDTH, VISIBLE } from './map-layout';
import type { InvoicesByStage } from './types';

type Props = {
  byStage: InvoicesByStage;
  role: Role;
  limits: { auto: number; single: number };
  selectedStage?: Stage;
  onSelectStage: (stage: Stage) => void;
  renderRow: (invoice: Invoice) => ReactNode;
};

const withoutCents = (cents: number) => money(cents).replace('.00', '');

/** Every step as a box, joined by the paths an invoice can take. */
export function InvoiceMap({
  byStage,
  role,
  limits,
  selectedStage,
  onSelectStage,
  renderRow,
}: Props) {
  const counts = Object.fromEntries(
    Object.entries(byStage).map(([stage, invoices]) => [stage, invoices.length]),
  ) as Record<Stage, number>;
  const { boxes, wires, labels, height } = layoutMap(counts);

  return (
    <div className="scroller">
      <div className="map" style={{ height }}>
        <svg className="wires" width={MAP_WIDTH} height={height} aria-hidden="true">
          {wires.map((path) => (
            <path key={path} d={path} />
          ))}
        </svg>
        {boxes.map(({ stage, x, y, height: boxHeight }) => (
          <StageBox
            key={stage}
            stage={stage}
            style={{ left: x, top: y, height: boxHeight, width: BOX_WIDTH }}
            invoices={byStage[stage]}
            isMyTurn={STAGES[stage].role === role && byStage[stage].length > 0}
            selected={selectedStage === stage}
            onSelect={() => onSelectStage(stage)}
            renderRow={renderRow}
          />
        ))}
        <span className="wirelabel" style={labels.noSignoff}>
          up to {withoutCents(limits.auto)}, no sign-off
        </span>
        <span className="wirelabel" style={labels.twoSignoffs}>
          over {withoutCents(limits.single)}
        </span>
        <span className="wirelabel" style={labels.returned}>
          if wrong
        </span>
      </div>
    </div>
  );
}

type StageBoxProps = {
  stage: Stage;
  style: CSSProperties;
  invoices: Invoice[];
  isMyTurn: boolean;
  selected: boolean;
  onSelect: () => void;
  renderRow: (invoice: Invoice) => ReactNode;
};

function StageBox({
  stage,
  style,
  invoices,
  isMyTurn,
  selected,
  onSelect,
  renderRow,
}: StageBoxProps) {
  const { name, icon, tone } = STAGES[stage];
  const total = invoices.reduce((sum, invoice) => sum + (invoice.total ?? 0), 0);
  const hidden = invoices.length - VISIBLE;
  return (
    <section
      className={`box${isMyTurn ? ' mine' : ''}${selected ? ' chosen' : ''}`}
      style={style}
      aria-label={name}
    >
      <button className="boxhead" aria-pressed={selected} onClick={onSelect}>
        <span className={`strip t-${tone}`}>
          <Dot name={icon} tone={tone} />
          <span className="grow">{name}</span>
          {isMyTurn && <span className="yourturn">Your turn</span>}
        </span>
        <span className="summary">
          <span>{invoices.length ? countInvoices(invoices.length) : 'None'}</span>
          <span className="muted num">{total ? money(total) : ''}</span>
        </span>
      </button>
      {invoices.slice(0, VISIBLE).map(renderRow)}
      {hidden > 0 && (
        <button className="more" onClick={onSelect}>
          {hidden} more
        </button>
      )}
    </section>
  );
}

export const countInvoices = (count: number) => `${count} ${count === 1 ? 'invoice' : 'invoices'}`;

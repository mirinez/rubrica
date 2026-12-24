import { Dot } from '@/components/ui/Icon';
import type { Checks } from '@/domain/alerts';
import { ROUTES, type DiagramNode } from './diagram';

export type AiStatus = { on: boolean; used: number; limit: number };
/** The limits as they are typed. They may not be valid amounts yet. */
export type Draft = { autoLimit: string; singleLimit: string; checks: Checks };

const CHECKS: { key: keyof Checks; label: string }[] = [
  { key: 'sum', label: 'Net plus VAT is the total' },
  { key: 'taxId', label: 'The tax ID is valid' },
  { key: 'iban', label: 'The account is the usual one' },
  { key: 'duplicate', label: 'It is not a duplicate' },
];

type AmountFieldProps = {
  label: string;
  value: string;
  valid?: boolean;
  readOnly?: boolean;
  onChange: (value: string) => void;
};

const AmountField = ({ label, value, valid = true, readOnly, onChange }: AmountFieldProps) => (
  <label className="stack tight">
    <span className="muted small">{label}</span>
    <input
      className="field num"
      inputMode="decimal"
      readOnly={readOnly}
      aria-invalid={!valid}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  </label>
);

type StepPanelProps = {
  node: DiagramNode;
  draft: Draft;
  valid: { autoLimit: boolean; singleLimit: boolean };
  editable: boolean;
  ai: AiStatus;
  onChange: (draft: Draft) => void;
};

/** What a step does, with its settings if it has any. */
export function StepPanel({ node, draft, valid, editable, ai, onChange }: StepPanelProps) {
  return (
    <>
      <div className="row">
        <Dot name={node.icon} tone={node.tone} size={28} />
        <h2>{node.name}</h2>
      </div>
      <p>{node.help}</p>

      {node.id === 'read' && (
        <section>
          <h3>AI reading</h3>
          {ai.on ? (
            <p>
              On. Used {ai.used} of {ai.limit} times in the last 24 hours.
            </p>
          ) : (
            <p className="muted">
              Off. Scans have to be filled in by hand. Add an API key to turn it on: the README
              explains how.
            </p>
          )}
        </section>
      )}

      {node.id === 'review' && (
        <section>
          <h3>Checks</h3>
          {CHECKS.map(({ key, label }) => (
            <label key={key} className="checkline">
              <input
                type="checkbox"
                disabled={!editable}
                checked={draft.checks[key]}
                onChange={(event) =>
                  onChange({ ...draft, checks: { ...draft.checks, [key]: event.target.checked } })
                }
              />
              {label}
            </label>
          ))}
        </section>
      )}

      {ROUTES.some((route) => route.node === node.id) && (
        <section>
          <h3>Limits</h3>
          <AmountField
            label="No sign-off up to (€)"
            value={draft.autoLimit}
            valid={valid.autoLimit}
            readOnly={!editable}
            onChange={(autoLimit) => onChange({ ...draft, autoLimit })}
          />
          <AmountField
            label="One sign-off up to (€)"
            value={draft.singleLimit}
            valid={valid.singleLimit}
            readOnly={!editable}
            onChange={(singleLimit) => onChange({ ...draft, singleLimit })}
          />
        </section>
      )}
    </>
  );
}

type TestPanelProps = {
  amount: string;
  newSupplier: boolean;
  route?: number;
  onAmount: (amount: string) => void;
  onNewSupplier: (isNew: boolean) => void;
};

/** Type an amount and see who would have to sign it off. */
export function TestPanel({ amount, newSupplier, route, onAmount, onNewSupplier }: TestPanelProps) {
  return (
    <>
      <h2>Test an amount</h2>
      <AmountField label="Invoice amount (€)" value={amount} onChange={onAmount} />
      <label className="checkline">
        <input
          type="checkbox"
          checked={newSupplier}
          onChange={(event) => onNewSupplier(event.target.checked)}
        />
        New supplier
      </label>
      <p role="status">
        <b>
          {route === undefined ? 'Type an amount, for example 1,250.00.' : ROUTES[route]!.result}
        </b>
      </p>
    </>
  );
}

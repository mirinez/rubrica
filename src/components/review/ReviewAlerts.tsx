import { AlertCard } from '@/components/invoice/cards';
import type { Alert } from '@/domain/alerts';
import { money } from '@/domain/money';

type Props = {
  alerts: Alert[];
  /** Net plus VAT, or null if either is missing. */
  sum: number | null;
  onFixTotal: (total: number) => void;
  confirmed: boolean;
  onConfirm: (confirmed: boolean) => void;
};

export function ReviewAlerts({ alerts, sum, onFixTotal, confirmed, onConfirm }: Props) {
  // All the missing fields share one card.
  const missing = alerts.filter((alert) => alert.code === 'missing');
  const errors = alerts.filter((alert) => alert.type === 'error' && alert.code !== 'missing');
  const toConfirm = alerts.filter((alert) => alert.type === 'confirm');
  return (
    <>
      {errors.map((alert) => (
        <AlertCard key={alert.code} alert={alert}>
          {alert.code === 'sum' && sum !== null && (
            <button className="button" onClick={() => onFixTotal(sum)}>
              Change total to {money(sum)}
            </button>
          )}
        </AlertCard>
      ))}
      {missing.length > 0 && (
        <AlertCard
          alert={{ code: 'missing', text: missing.map((alert) => alert.text).join(' ') }}
        />
      )}
      {toConfirm.map((alert) => (
        <AlertCard key={alert.code} alert={alert}>
          <label className="checkline">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => onConfirm(event.target.checked)}
            />
            I have confirmed the account
          </label>
        </AlertCard>
      ))}
    </>
  );
}

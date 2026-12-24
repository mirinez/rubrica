import type { IconName, Tone } from '@/components/ui/Icon';
import { ALERTS, type AlertCode } from '@/domain/alerts';
import { daysUntil, shortDate } from '@/domain/dates';
import type { Invoice } from '@/services/invoices';

export const ALERT_ICON: Record<AlertCode, IconName> = {
  sum: 'notequal',
  iban_changed: 'bank',
  iban_new: 'bank',
  iban_wrong: 'bank',
  duplicate: 'copies',
  taxId: 'idcard',
  missing: 'pencil',
};

export const wasRejected = (invoice: Invoice) =>
  invoice.stage === 'review' && invoice.signoffs.some((signoff) => signoff.status === 'rejected');

type Signal = { tone: Tone; icon: IconName; text: string };

/** The one thing worth saying about an invoice when there is only room for a few words. */
export function signalOf(invoice: Invoice): Signal {
  if (invoice.stage === 'received') return { tone: 'auto', icon: 'doc', text: 'Reading the PDF' };
  if (invoice.stage === 'exported') return { tone: 'ok', icon: 'ok', text: 'Done' };
  if (invoice.stage === 'returned') return { tone: 'urgent', icon: 'undo', text: 'Returned' };
  if (wasRejected(invoice)) return { tone: 'urgent', icon: 'undo', text: 'Rejected' };

  const [alert] = invoice.alerts;
  if (alert) return { tone: 'check', icon: ALERT_ICON[alert.code], text: ALERTS[alert.code].title };
  if (invoice.stage === 'review' && invoice.aiFields.length)
    return { tone: 'auto', icon: 'spark', text: 'Read with AI' };

  return dueSignal(invoice.dueDate);
}

function dueSignal(dueDate: string | null): Signal {
  if (!dueDate) return { tone: 'normal', icon: 'calendar', text: 'No due date' };
  const days = daysUntil(dueDate);
  if (days < 0) return { tone: 'urgent', icon: 'calendar', text: `Was due ${shortDate(dueDate)}` };
  if (days === 0) return { tone: 'urgent', icon: 'calendar', text: 'Due today' };
  if (days === 1) return { tone: 'urgent', icon: 'calendar', text: 'Due tomorrow' };
  return { tone: 'normal', icon: 'calendar', text: `Due ${shortDate(dueDate)}` };
}

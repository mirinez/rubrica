import type { Role, Stage } from '@/domain/approval';
import type { Invoice } from '@/services/invoices';

export type Me = { name: string; role: Role };
export type InvoicesByStage = Record<Stage, Invoice[]>;
/** What the side panel shows: an invoice, a step, or what needs doing next. */
export type Selection = { invoice: number } | { stage: Stage } | null;

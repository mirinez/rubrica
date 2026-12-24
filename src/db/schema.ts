import {
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { Checks } from '@/domain/alerts';
import type { Boxes, InvoiceField } from '@/domain/invoice';

const bytes = customType<{ data: Uint8Array }>({ dataType: () => 'bytea' });

export const role = pgEnum('role', ['accounts', 'manager', 'director']);
export const status = pgEnum('status', [
  'received',
  'review',
  'approval',
  'ready',
  'exported',
  'returned',
]);
export const signoffStatus = pgEnum('signoff_status', ['pending', 'approved', 'rejected']);
export const jobStatus = pgEnum('job_status', ['pending', 'running', 'done', 'failed']);

/** The public demo gives every visitor their own copy. */
export const visits = pgTable('visits', {
  id: serial().primaryKey(),
  hash: text().notNull().unique(),
  uploads: integer().notNull().default(0),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const companies = pgTable('companies', {
  id: serial().primaryKey(),
  /** Only in the public demo. */
  visitId: integer().references(() => visits.id),
  name: text().notNull(),
  taxId: text().notNull(),
});

export const users = pgTable(
  'users',
  {
    id: serial().primaryKey(),
    visitId: integer().references(() => visits.id),
    name: text().notNull(),
    email: text().notNull(),
  },
  (t) => [unique('user_email').on(t.visitId, t.email).nullsNotDistinct()],
);

/** A person can belong to several companies, with a different role in each. */
export const members = pgTable(
  'members',
  {
    companyId: integer()
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    userId: integer()
      .notNull()
      .references(() => users.id),
    role: role().notNull(),
  },
  (t) => [primaryKey({ columns: [t.companyId, t.userId] })],
);

/** Only the hash of the token is stored, so reading this table does not let anyone in. */
export const sessions = pgTable('sessions', {
  hash: text().primaryKey(),
  userId: integer()
    .notNull()
    .references(() => users.id),
  companyId: integer()
    .notNull()
    .references(() => companies.id, { onDelete: 'cascade' }),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
});

export const suppliers = pgTable(
  'suppliers',
  {
    id: serial().primaryKey(),
    companyId: integer()
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    taxId: text().notNull(),
    iban: text().notNull(),
  },
  (t) => [uniqueIndex('supplier_tax_id').on(t.companyId, t.taxId)],
);

/** Amounts are in cents. */
export const invoices = pgTable(
  'invoices',
  {
    id: serial().primaryKey(),
    companyId: integer()
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    status: status().notNull().default('received'),
    fileName: text().notNull(),
    pdf: bytes().notNull(),
    supplier: text().notNull().default(''),
    taxId: text().notNull().default(''),
    iban: text().notNull().default(''),
    number: text().notNull().default(''),
    description: text().notNull().default(''),
    date: date({ mode: 'string' }),
    dueDate: date({ mode: 'string' }),
    base: integer(),
    vat: integer(),
    total: integer(),
    boxes: jsonb().$type<Boxes>().notNull().default({}),
    /** Why it was rejected or returned, or why it could not be read. */
    note: text(),
    /** Fields read by AI, marked for the reviewer. */
    aiFields: jsonb().$type<InvoiceField[]>().notNull().default([]),
    uploadedBy: integer()
      .notNull()
      .references(() => users.id),
    reviewedBy: integer().references(() => users.id),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('invoice_company_status').on(t.companyId, t.status)],
);

export const signoffs = pgTable(
  'signoffs',
  {
    id: serial().primaryKey(),
    invoiceId: integer()
      .notNull()
      .references(() => invoices.id, { onDelete: 'cascade' }),
    order: integer().notNull(),
    role: role().notNull(),
    status: signoffStatus().notNull().default('pending'),
    userId: integer().references(() => users.id),
  },
  (t) => [index('signoff_invoice').on(t.invoiceId)],
);

export const policies = pgTable('policies', {
  companyId: integer()
    .primaryKey()
    .references(() => companies.id, { onDelete: 'cascade' }),
  autoLimit: integer().notNull(),
  singleLimit: integer().notNull(),
  checks: jsonb().$type<Checks>().notNull(),
});

/** The audit log. Rows are added, never edited. */
export const events = pgTable(
  'events',
  {
    id: serial().primaryKey(),
    companyId: integer()
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    invoiceId: integer().references(() => invoices.id, { onDelete: 'cascade' }),
    userId: integer().references(() => users.id),
    text: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('event_company').on(t.companyId, t.id)],
);

/** PDFs waiting to be read. */
export const jobs = pgTable('jobs', {
  id: serial().primaryKey(),
  invoiceId: integer()
    .notNull()
    .references(() => invoices.id, { onDelete: 'cascade' }),
  status: jobStatus().notNull().default('pending'),
  attempts: integer().notNull().default(0),
  error: text(),
  touchedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/** One row per call to the AI, for the daily limit. It stays when a demo copy is deleted. */
export const aiCalls = pgTable(
  'ai_calls',
  {
    id: serial().primaryKey(),
    companyId: integer().references(() => companies.id, { onDelete: 'set null' }),
    invoiceId: integer().references(() => invoices.id, { onDelete: 'set null' }),
    error: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('ai_call_company').on(t.companyId, t.createdAt)],
);

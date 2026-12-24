import type { Db, Tx } from '@/db';
import * as t from '@/db/schema';
import { requiredSignoffs, type Role } from '@/domain/approval';
import { addDays, today } from '@/domain/dates';
import type { Reading } from '@/reading/reader';
import { readWithRules } from '@/reading/rules-reader';
import { COMPANIES, SUPPLIERS } from './companies';
import { createPdf, DUPLICATED_NUMBER, EXTRA_CENTS, VAT_RATE } from './sample-pdf';

const LIMITS = { autoLimit: 100000, singleLimit: 500000 };
const CHECKS = { sum: true, taxId: true, iban: true, duplicate: true };

type SampleInvoice = {
  /** Position in COMPANIES. */
  company: 0 | 1;
  supplier: keyof typeof SUPPLIERS;
  number: string;
  description: string;
  base: number;
  /** Days left until it is due. */
  dueIn: number;
  status: 'review' | 'approval' | 'ready' | 'exported';
  signed?: number;
  wrongTotal?: boolean;
};

// prettier-ignore
const INVOICES: SampleInvoice[] = [
  { company: 0, supplier: 'vidal', number: 'F-2291', description: 'November freight', base: 281500, dueIn: 3, status: 'review', wrongTotal: true },
  { company: 0, supplier: 'lumen', number: 'LC-5507', description: 'Annual hosting', base: 480000, dueIn: 16, status: 'review' },
  { company: 0, supplier: 'olmo', number: '2026/118', description: 'Team lunch', base: 61000, dueIn: 12, status: 'review' },
  { company: 0, supplier: 'marea', number: 'EM-071', description: 'Autumn campaign', base: 700000, dueIn: 1, status: 'approval', signed: 1 },
  { company: 0, supplier: 'sol', number: 'LS-1204', description: 'Monthly service', base: 100000, dueIn: 15, status: 'approval' },
  { company: 0, supplier: 'atlas', number: 'AT-3390', description: 'Fleet policy', base: 162000, dueIn: 4, status: 'ready', signed: 1 },
  { company: 0, supplier: 'granvia', number: 'GV-2701', description: 'Monthly rent', base: 350000, dueIn: 9, status: 'ready', signed: 1 },
  { company: 0, supplier: 'vera', number: DUPLICATED_NUMBER, description: '3 monitors', base: 180000, dueIn: 20, status: 'exported', signed: 1 },
  { company: 0, supplier: 'rayo', number: 'MR-6120', description: 'Monthly deliveries', base: 26300, dueIn: 11, status: 'exported' },
  { company: 1, supplier: 'ruiz', number: 'R-0101', description: 'Studio supplies', base: 45000, dueIn: 10, status: 'review' },
  { company: 1, supplier: 'lumen', number: 'LC-6010', description: 'Domain and email', base: 130000, dueIn: 18, status: 'approval' },
];

type Prepared = { sample: SampleInvoice; pdf: Uint8Array; reading: Reading };

async function prepare(sample: SampleInvoice): Promise<Prepared> {
  const supplier = SUPPLIERS[sample.supplier];
  const customer = COMPANIES[sample.company];
  const vat = Math.round(sample.base * VAT_RATE);
  const dueDate = addDays(today(), sample.dueIn);
  const pdf = await createPdf({
    supplier: supplier.name,
    taxId: supplier.taxId,
    iban: supplier.iban,
    number: sample.number,
    description: sample.description,
    customer,
    date: addDays(dueDate, -30),
    dueDate,
    base: sample.base,
    vat,
    total: sample.base + vat + (sample.wrongTotal ? EXTRA_CENTS : 0),
  });
  return { sample, pdf, reading: await readWithRules(pdf, customer.taxId) };
}

// Creating and reading the PDFs is the slow part, and they only change with the date.
let ready: { day: string; invoices: Promise<Prepared[]> } | undefined;

function prepareAll() {
  const day = today();
  if (ready?.day !== day) ready = { day, invoices: Promise.all(INVOICES.map(prepare)) };
  return ready.invoices;
}

/** Fills an empty database with sample data. */
export async function seed(db: Db) {
  const [existing] = await db.select({ id: t.companies.id }).from(t.companies).limit(1);
  if (!existing) await addSampleData(db);
}

/** Adds the sample companies, and returns the person to start with. */
export async function addSampleData(db: Db, visitHash?: string): Promise<number> {
  const prepared = await prepareAll();
  return db.transaction(async (tx) => {
    const visitId = visitHash ? await addVisit(tx, visitHash) : null;
    const { companyIds, userIds } = await addCompanies(tx, visitId);
    for (const [index, invoice] of prepared.entries()) {
      const hoursAgo = (prepared.length - index) * 5;
      const createdAt = new Date(Date.now() - hoursAgo * 3_600_000);
      await addInvoice(tx, invoice, companyIds[invoice.sample.company]!, userIds, createdAt);
    }
    return userIds.accounts;
  });
}

async function addVisit(tx: Tx, hash: string) {
  const [visit] = await tx.insert(t.visits).values({ hash }).returning({ id: t.visits.id });
  return visit!.id;
}

async function addCompanies(tx: Tx, visitId: number | null) {
  const companies = await tx
    .insert(t.companies)
    .values(COMPANIES.map((company) => ({ ...company, visitId })))
    .returning();
  const [miriam, lara, alina] = await tx
    .insert(t.users)
    .values([
      { visitId, name: 'Míriam D. Martínez', email: 'miriam@sample.test' },
      { visitId, name: 'Lara Oliver', email: 'lara@sample.test' },
      { visitId, name: 'Alina Ferrer', email: 'alina@sample.test' },
    ])
    .returning();
  const userIds: Record<Role, number> = {
    accounts: miriam!.id,
    manager: lara!.id,
    director: alina!.id,
  };

  for (const { id: companyId } of companies) {
    for (const [role, userId] of Object.entries(userIds))
      await tx.insert(t.members).values({ companyId, userId, role: role as Role });
    await tx.insert(t.policies).values({ companyId, ...LIMITS, checks: CHECKS });
  }

  // Olmo is missing on purpose: its first invoice shows the "New supplier" alert.
  const { olmo: _olmo, ...known } = SUPPLIERS;
  const [first, second] = companies;
  await tx
    .insert(t.suppliers)
    .values([
      ...Object.values(known).map((supplier) => ({ companyId: first!.id, ...supplier })),
      { companyId: second!.id, ...SUPPLIERS.lumen },
      { companyId: second!.id, ...SUPPLIERS.ruiz },
    ]);
  return { companyIds: companies.map((company) => company.id), userIds };
}

/** Adds an invoice together with the sign-offs and the history it would have by now. */
async function addInvoice(
  tx: Tx,
  { sample, pdf, reading }: Prepared,
  companyId: number,
  userIds: Record<Role, number>,
  createdAt: Date,
) {
  const reviewed = sample.status !== 'review';
  const [invoice] = await tx
    .insert(t.invoices)
    .values({
      companyId,
      status: sample.status,
      fileName: `${sample.number.replace('/', '-')}.pdf`,
      pdf,
      ...reading.data,
      boxes: reading.boxes,
      uploadedBy: userIds.accounts,
      reviewedBy: reviewed ? userIds.accounts : null,
      createdAt,
    })
    .returning({ id: t.invoices.id });
  const invoiceId = invoice!.id;

  const event = (text: string, userId: number | null, minutesLater: number) => ({
    companyId,
    invoiceId,
    userId,
    text,
    createdAt: new Date(createdAt.getTime() + minutesLater * 60_000),
  });
  const events = [
    event('Invoice uploaded', userIds.accounts, 0),
    event('Data read from PDF', null, 1),
  ];

  if (reviewed) {
    events.push(event('Data approved', userIds.accounts, 20));
    const roles = requiredSignoffs(reading.data.total!, LIMITS);
    if (!roles.length) events.push(event('Auto-approved by amount', null, 20));
    for (const [index, role] of roles.entries()) {
      const signed = index < (sample.signed ?? 0);
      await tx.insert(t.signoffs).values({
        invoiceId,
        order: index + 1,
        role,
        status: signed ? 'approved' : 'pending',
        userId: signed ? userIds[role] : null,
      });
      if (signed) events.push(event('Signed off', userIds[role], 90 + index));
    }
    if (sample.status === 'exported')
      events.push(event('Exported to accounting', userIds.accounts, 200));
  }
  await tx.insert(t.events).values(events);
}

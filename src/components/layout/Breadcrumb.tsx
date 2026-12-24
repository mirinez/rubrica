'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TITLES: Record<string, string> = {
  invoices: 'Overview',
  'sign-offs': 'My sign-offs',
  suppliers: 'Suppliers',
  rules: 'Supplier invoices',
  audit: 'Audit log',
  help: 'How it works',
};

export function Breadcrumb({ company }: { company: string }) {
  const [, section = '', invoiceId] = usePathname().split('/');
  return (
    <span className="grow muted">
      {company} /{' '}
      {invoiceId ? (
        <>
          <Link href="/invoices">Overview</Link> / <b className="ink">Invoice</b>
        </>
      ) : (
        <b className="ink">{TITLES[section]}</b>
      )}
    </span>
  );
}

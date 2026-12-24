'use client';

import { useState, useTransition } from 'react';
import { signOff } from '@/app/actions';
import { ErrorText } from '@/components/ui/ErrorText';
import type { Invoice } from '@/services/invoices';
import { ReasonForm } from './ReasonForm';

/** The buttons to approve or reject. Hidden when it is not this person's turn. */
export function SignOff({ invoice }: { invoice: Invoice }) {
  const [error, setError] = useState<string>();
  const [waiting, startTransition] = useTransition();
  if (invoice.blockedBy) return null;

  const approve = () =>
    startTransition(async () => {
      const result = await signOff(invoice.id, true, '');
      setError(result.error);
    });
  return (
    <div className="stack">
      <button className="button primary" disabled={waiting} onClick={approve}>
        {waiting ? 'Signing' : 'Sign off'}
      </button>
      <ReasonForm
        text="Reject"
        question="Why?"
        send={(reason) => signOff(invoice.id, false, reason)}
      />
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

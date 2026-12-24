'use client';

import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

/** Preparing a copy takes a moment, so the button says it is working. */
export function StartButton({ children, plain }: { children: ReactNode; plain?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button className={`button${plain ? '' : ' primary'}`} disabled={pending}>
      {pending ? 'Preparing your copy' : children}
    </button>
  );
}

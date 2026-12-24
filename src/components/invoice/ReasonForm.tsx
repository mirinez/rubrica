'use client';

import { useState, useTransition } from 'react';
import type { ActionResult } from '@/app/actions';
import { ErrorText } from '@/components/ui/ErrorText';

type Props = { text: string; question: string; send: (reason: string) => Promise<ActionResult> };

/** A button that asks for a reason before it does anything. */
export function ReasonForm({ text, question, send }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [waiting, startTransition] = useTransition();

  if (!open)
    return (
      <button className="button" onClick={() => setOpen(true)}>
        {text}
      </button>
    );

  const submit = () =>
    startTransition(async () => {
      const result = await send(reason);
      setError(result.error);
    });
  return (
    <form
      className="stack"
      style={{ flexBasis: '100%' }}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <label className="stack tight">
        <span className="muted small">{question}</span>
        <textarea
          autoFocus
          rows={2}
          maxLength={500}
          required
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      <ErrorText>{error}</ErrorText>
      <div className="row">
        <button className="button primary grow" disabled={waiting}>
          {text}
        </button>
        <button type="button" className="button" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

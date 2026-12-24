'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { ErrorText } from '@/components/ui/ErrorText';
import { Icon } from '@/components/ui/Icon';
import { SAMPLES, VISIT } from '@/demo/samples';

type Props = { demo: boolean; publicDemo: boolean; onUploaded: (id: number) => void };

async function uploadFile(file: File): Promise<{ id?: number; error?: string }> {
  const form = new FormData();
  form.set('file', file);
  try {
    const response = await fetch('/api/invoices', { method: 'POST', body: form });
    return await response.json();
  } catch {
    return { error: 'could not be uploaded. Try again.' };
  }
}

export function Upload({ demo, publicDemo, onUploaded }: Props) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string>();
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);

  async function send(files: File[]) {
    if (!files.length) return;
    setError(undefined);
    setUploading(true);
    let lastId = 0;
    let failure: string | undefined;
    for (const file of files) {
      const { id, error: reason } = await uploadFile(file);
      if (!id) {
        failure = `${file.name}: ${reason}`;
        break;
      }
      lastId = id;
    }
    setUploading(false);
    setError(failure);
    router.refresh();
    if (failure) return;
    dialog.current?.close();
    onUploaded(lastId);
  }

  async function sendSample(sample: string) {
    setError(undefined);
    setUploading(true);
    const response = await fetch(`/api/samples/${sample}`).catch(() => null);
    if (!response?.ok) {
      setUploading(false);
      setError('The sample could not be created.');
      return;
    }
    const pdf = await response.blob();
    await send([new File([pdf], `${sample}.pdf`, { type: 'application/pdf' })]);
  }

  return (
    <>
      <button
        className="button primary"
        onClick={() => {
          setError(undefined);
          dialog.current?.showModal();
        }}
      >
        <Icon name="upload" />
        Upload invoice
      </button>
      <dialog ref={dialog} aria-labelledby="upload-title">
        <div className="stack loose">
          <div className="row">
            <h2 id="upload-title" className="grow">
              Upload invoices
            </h2>
            <button className="round" aria-label="Close" onClick={() => dialog.current?.close()}>
              <Icon name="no" />
            </button>
          </div>
          <label
            className={`dropzone${dragging ? ' over' : ''}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              void send([...event.dataTransfer.files]);
            }}
          >
            <input
              className="hidden"
              type="file"
              accept="application/pdf"
              multiple
              disabled={uploading}
              onChange={(event) => {
                void send([...(event.target.files ?? [])]);
                // Lets the same file be chosen again.
                event.target.value = '';
              }}
            />
            <span>
              {uploading ? (
                'Uploading'
              ) : (
                <>
                  <b>Choose your PDFs</b>
                  <br />
                  or drop them here
                </>
              )}
              <br />
              <span className="muted small">Up to {publicDemo ? VISIT.megabytes : 5} MB each</span>
            </span>
          </label>
          <ErrorText>{error}</ErrorText>
          {publicDemo && (
            <p className="muted small">
              You can upload {VISIT.uploads} PDFs in this demo. Only you can see them, and they are
              deleted after {VISIT.hours} hours. Please do not use a real invoice.
            </p>
          )}
          {demo && (
            <div className="stack">
              <h3>Or try a sample</h3>
              <div className="samples">
                {Object.entries(SAMPLES).map(([sample, name]) => (
                  <button
                    key={sample}
                    className="button"
                    disabled={uploading}
                    onClick={() => void sendSample(sample)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}

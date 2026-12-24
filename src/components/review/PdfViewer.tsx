'use client';

import { useEffect, useRef, useState } from 'react';
import type { Box } from '@/domain/invoice';

const percent = (fraction: number) => `${fraction * 100}%`;

/** Draws the first page and marks the chosen field on it. */
export function PdfViewer({ id, box }: { id: number; box?: Box }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<string>();

  useEffect(() => {
    let active = true;
    let close = () => {};

    async function draw() {
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString();
      if (!active) return;

      const task = pdfjs.getDocument({ url: `/api/invoices/${id}/pdf` });
      close = () => void task.destroy();
      const page = await (await task.promise).getPage(1);
      const canvas = canvasRef.current;
      if (!active || !canvas) return;

      const size = page.getViewport({ scale: 1 });
      const fit = canvas.parentElement!.clientWidth / size.width;
      const sharpness = Math.min(2, window.devicePixelRatio || 1);
      const viewport = page.getViewport({ scale: fit * sharpness });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      setAspectRatio(`${size.width} / ${size.height}`);
      await page.render({ canvas, viewport }).promise;
    }

    draw().catch(() => {
      if (active) setError(true);
    });
    return () => {
      active = false;
      close();
    };
  }, [id]);

  return (
    <div className="paper" style={{ aspectRatio }}>
      <canvas ref={canvasRef} role="img" aria-label="Original invoice" />
      {box && !error && (
        <div
          className="mark"
          style={{
            left: percent(box.x),
            top: percent(box.y),
            width: percent(box.w),
            height: percent(box.h),
          }}
        />
      )}
      {error && <p className="muted">This PDF cannot be shown. It may be damaged.</p>}
    </div>
  );
}

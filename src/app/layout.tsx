import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/dm-sans';
import './globals.css';
import { APP_NAME } from '@/brand';

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s, ${APP_NAME}` },
  description: 'Supplier invoice approval',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

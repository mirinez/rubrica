import type { NextConfig } from 'next';

const config: NextConfig = {
  // These packages load their own files (wasm, worker) and cannot be bundled.
  serverExternalPackages: ['@electric-sql/pglite', 'pdfjs-dist', 'pg'],
  outputFileTracingIncludes: {
    '/*': [
      './drizzle/**/*',
      './samples/**/*',
      './node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs',
    ],
  },
  devIndicators: false,
};

export default config;

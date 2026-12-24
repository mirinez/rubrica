import type { NextConfig } from 'next';

const config: NextConfig = {
  // These packages load their own files (wasm, worker) and cannot be bundled.
  serverExternalPackages: ['@electric-sql/pglite', 'pdfjs-dist'],
  outputFileTracingIncludes: { '/*': ['./drizzle/**/*', './samples/**/*'] },
  devIndicators: false,
};

export default config;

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
  poweredByHeader: false,
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        // Other websites cannot show the app inside theirs.
        {
          key: 'Content-Security-Policy',
          value: "base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'none'",
        },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    },
  ],
};

export default config;

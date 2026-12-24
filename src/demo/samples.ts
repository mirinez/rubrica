// Apart from sample-pdf.ts, so that pdf-lib never reaches the browser.
export const SAMPLES = {
  correct: 'Correct, €2,420',
  small: 'Under €1,000',
  large: 'Over €5,000',
  'wrong-total': "Doesn't add up",
  'new-account': 'Different account',
  duplicate: 'Duplicate',
  scan: 'Scan, needs AI',
} as const;

export type Sample = keyof typeof SAMPLES;

/** What each visitor of the public demo can do with their copy. */
export const VISIT = { hours: 24, uploads: 10, megabytes: 1 };

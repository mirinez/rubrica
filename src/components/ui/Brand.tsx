import { APP_NAME } from '@/brand';

export const Brand = () => (
  <>
    <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26">
      <rect width="26" height="26" rx="8" fill="#cdee6a" />
      <path
        d="M5.5 18.5C9 10 12 5.8 13.6 6.6c2 1-4.3 10-2.5 11 1.5.9 3.4-4.4 4.9-3.8 1.3.6-.6 3.5.7 4 1 .4 2-.7 3.8-1.8"
        fill="none"
        stroke="#17181a"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
    {APP_NAME}
  </>
);

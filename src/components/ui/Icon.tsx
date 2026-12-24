/** Each icon is one line on a 16 × 16 grid. */
const PATHS = {
  bolt: 'M9 1.8L3.5 9H8l-1 5.2L12.5 7H8z',
  doc: 'M4 2h5.5L12 4.5V14H4zM6 7h4M6 10h4',
  ok: 'M3.5 8.3l3 3 6-6.5',
  no: 'M4 4l8 8M12 4l-8 8',
  spark: 'M8 2l1.5 4.5L14 8l-4.5 1.5L8 14l-1.5-4.5L2 8l4.5-1.5z',
  person: 'M8 8a2.6 2.6 0 1 0 0-5.2A2.6 2.6 0 0 0 8 8zM3 14c0-2.8 2.2-4.2 5-4.2s5 1.4 5 4.2',
  people:
    'M6 7.5a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6zM1.8 13.5c0-2.5 1.9-3.7 4.2-3.7s4.2 1.2 4.2 3.7M10.7 3.1a2.3 2.3 0 0 1 0 4.3M12 10.1c1.4.5 2.2 1.6 2.2 3.4',
  clock: 'M8 4v4l2.5 1.5',
  euro: 'M12 4.2A4.8 4.8 0 1 0 12 11.8M2.5 7h6M2.5 9.2h5.5',
  find: 'M7 11.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM10.5 10.5L14 14',
  upload: 'M8 10.5V2.8M4.8 5.8L8 2.6l3.2 3.2M3 13.3h10',
  download: 'M8 2.5v7.8M4.8 7.3L8 10.5l3.2-3.2M3 13.3h10',
  back: 'M13 8H3.5M7 4L3 8l4 4',
  chevrons: 'M5 6l3-3 3 3M5 10l3 3 3-3',
  notequal: 'M3.5 6h9M3.5 10h9M10 3.5l-4 9',
  bank: 'M2.5 6.5L8 3l5.5 3.5zM4.2 8.5V12M8 8.5V12M11.8 8.5V12M2.5 13.5h11',
  copies: 'M6 6h7v7.5H6zM10 6V2.8H3V10h3',
  idcard: 'M2 4h12v8.5H2zM4.5 9.8c0-1 .7-1.5 1.5-1.5s1.5.5 1.5 1.5M6 6.9v.1M9.5 7h2.5M9.5 9.5h2.5',
  pencil: 'M3 13l.7-3L10.5 3.2l2.3 2.3L6 12.3z',
  calendar: 'M2.8 4h10.4v9.2H2.8zM2.8 7h10.4M5.5 2.5V5M10.5 2.5V5',
  undo: 'M6 3.5L3 6.5l3 3M3 6.5h6.5a3.3 3.3 0 0 1 0 6.5H7',
  view: 'M2 2.5h4.5v4H2zM9.5 9.5H14v4H9.5zM6.5 4.5h2.3a2 2 0 0 1 2 2v3',
  sign: 'M3 12.8c2.5-6 4.5-9.3 5.5-8.8 1.2.6-3 6.3-1.8 7 1 .6 2.3-2.8 3.3-2.4.9.4-.4 2.3.5 2.6.7.2 1.3-.5 2.5-1.2',
  shop: 'M1.8 6l1.4-3.7h9.6L14.2 6v7.7H1.8zM1.8 6h12.4M6.2 13.7v-3.5h3.6v3.5',
  policy: 'M2 2h4v4H2zM10 10h4v4h-4zM10 2h4v4h-4zM6 4h4M12 6v4',
  history: 'M8 4.3V8l2.3 1.7M8 1.8a6.2 6.2 0 1 0 0 12.4A6.2 6.2 0 0 0 8 1.8z',
  help: 'M2.5 3h4A1.5 1.5 0 0 1 8 4.5V13a1.5 1.5 0 0 0-1.5-1.5h-4zM13.5 3h-4A1.5 1.5 0 0 0 8 4.5V13a1.5 1.5 0 0 1 1.5-1.5h4z',
};
export type IconName = keyof typeof PATHS;

type IconProps = { name: IconName; size?: number; stroke?: number };

export function Icon({ name, size = 16, stroke = 1.5 }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flex: 'none' }}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Each tone always means the same: magenta is the app, purple needs a look, and so on. */
export type Tone = 'normal' | 'auto' | 'check' | 'urgent' | 'ok';

/** An icon inside a coloured circle. */
export function Dot({ name, tone, size = 18 }: { name: IconName; tone: Tone; size?: number }) {
  return (
    <span className={`dot p-${tone}`} style={{ width: size, height: size }}>
      <Icon name={name} size={size * 0.66} stroke={1.8} />
    </span>
  );
}

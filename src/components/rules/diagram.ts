import type { IconName, Tone } from '@/components/ui/Icon';
import type { Limits } from '@/domain/approval';
import { money } from '@/domain/money';

export type NodeId =
  'upload' | 'read' | 'review' | 'return' | 'none' | 'one' | 'two' | 'ready' | 'done';

export type DiagramNode = {
  id: NodeId;
  x: number;
  y: number;
  tone: Tone;
  icon: IconName;
  name: string;
  text: string;
  help: string;
};

/** The three ways an invoice can go, by number of sign-offs. */
export const ROUTES: { node: NodeId; from: string; to: string; result: string }[] = [
  {
    node: 'none',
    from: 'M230 300h58q12 0 12-12v-14q0-12 12-12h18',
    to: 'M530 262h38q12 0 12 12v76q0 12 12 12h38',
    result: 'No sign-off needed.',
  },
  {
    node: 'one',
    from: 'M230 300h58q12 0 12 12v38q0 12 12 12h18',
    to: 'M530 362h100',
    result: 'The area manager signs off.',
  },
  {
    node: 'two',
    from: 'M230 300h58q12 0 12 12v138q0 12 12 12h18',
    to: 'M530 462h38q12 0 12-12v-76q0-12 12-12h38',
    result: 'The area manager and the finance director sign off.',
  },
];

/** The wires every invoice follows. */
export const FIXED_WIRES = 'M130 86v36M130 200v36M130 340v117M730 401v56';

export const diagramNodes = ({ autoLimit, singleLimit }: Limits): DiagramNode[] => [
  {
    id: 'upload',
    x: 30,
    y: 8,
    tone: 'check',
    icon: 'upload',
    name: 'Upload',
    text: 'Invoice received',
    help: 'It starts when accounts uploads a PDF. The invoice shows up at once and nobody waits for it to be read.',
  },
  {
    id: 'read',
    x: 30,
    y: 122,
    tone: 'auto',
    icon: 'doc',
    name: 'Read PDF',
    text: 'Extract the data',
    help: 'Rules look for the supplier, tax ID, number, dates, amounts and IBAN. If the PDF is a scan or something is missing, AI reads it. If that fails too, someone fills it in by hand.',
  },
  {
    id: 'review',
    x: 30,
    y: 236,
    tone: 'check',
    icon: 'pencil',
    name: 'Review',
    text: 'Check the data',
    help: 'These checks run on their own. Someone in accounts gives the final approval.',
  },
  {
    id: 'return',
    x: 30,
    y: 457,
    tone: 'urgent',
    icon: 'undo',
    name: 'Return',
    text: 'Back to supplier',
    help: 'If the supplier made a mistake, accounts returns the invoice and writes why. It is not paid. When the right one arrives, it is uploaded as new.',
  },
  {
    id: 'none',
    x: 330,
    y: 223,
    tone: 'normal',
    icon: 'bolt',
    name: 'No sign-off',
    text: `Up to ${money(autoLimit)}`,
    help: 'Small invoices from known suppliers need no sign-off. Someone always looks at the first invoice from a supplier.',
  },
  {
    id: 'one',
    x: 330,
    y: 323,
    tone: 'normal',
    icon: 'person',
    name: 'First sign-off',
    text: `Up to ${money(singleLimit)}`,
    help: 'One person signs off. Whoever uploaded or reviewed the invoice cannot.',
  },
  {
    id: 'two',
    x: 330,
    y: 423,
    tone: 'normal',
    icon: 'people',
    name: 'Two sign-offs',
    text: `Over ${money(singleLimit)}`,
    help: 'The area manager signs off first and the finance director second, always in that order. If someone rejects it, it goes back to review and earlier sign-offs are cancelled.',
  },
  {
    id: 'ready',
    x: 630,
    y: 323,
    tone: 'ok',
    icon: 'euro',
    name: 'Ready to pay',
    text: 'Fully signed off',
    help: 'The invoice has every sign-off and waits for accounts to export it.',
  },
  {
    id: 'done',
    x: 630,
    y: 457,
    tone: 'ok',
    icon: 'ok',
    name: 'Done',
    text: 'Sent to accounting',
    help: 'Accounts downloads a CSV with everything that is ready to pay. Each invoice goes out only once.',
  },
];

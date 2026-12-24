import type { IconName, Tone } from '@/components/ui/Icon';
import type { Role, Stage } from '@/domain/approval';

type StageInfo = {
  name: string;
  icon: IconName;
  tone: Tone;
  who: string;
  what: string;
  /** The role that has to act for the invoice to move on. */
  role?: Role;
};

/** The name, look and help text of each step. */
export const STAGES: Record<Stage, StageInfo> = {
  received: {
    name: 'Read PDF',
    icon: 'doc',
    tone: 'auto',
    who: 'The app, on its own',
    what: 'The app looks for the supplier, the amounts, the dates and the bank account. If the PDF is a scan, AI reads it. It takes a few seconds.',
  },
  review: {
    name: 'Review',
    icon: 'pencil',
    tone: 'check',
    who: 'Accounts',
    what: 'The app has read the data. A person compares it with the PDF, fixes what is wrong and approves it.',
    role: 'accounts',
  },
  manager: {
    name: 'First sign-off',
    icon: 'person',
    tone: 'normal',
    who: 'Area manager',
    what: 'The manager confirms that the purchase was really ordered. If not, they reject it and it goes back to Review.',
    role: 'manager',
  },
  director: {
    name: 'Second sign-off',
    icon: 'people',
    tone: 'normal',
    who: 'Finance director',
    what: 'Large invoices need a second sign-off. They get here once they have the first one.',
    role: 'director',
  },
  ready: {
    name: 'Ready to pay',
    icon: 'euro',
    tone: 'ok',
    who: 'Accounts',
    what: 'Every sign-off is in. Exporting downloads a CSV file for accounting and moves the invoices to Done.',
    role: 'accounts',
  },
  exported: {
    name: 'Done',
    icon: 'ok',
    tone: 'ok',
    who: 'Nobody',
    what: 'Accounting has them. They stay here so you can look them up.',
  },
  returned: {
    name: 'Returned',
    icon: 'undo',
    tone: 'urgent',
    who: 'The supplier',
    what: 'The supplier made a mistake. They are not paid. When the right one arrives, upload it as new.',
  },
};

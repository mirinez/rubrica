export type Role = 'accounts' | 'manager' | 'director';
export type Status = 'received' | 'review' | 'approval' | 'ready' | 'exported' | 'returned';
/** Like the status, but "approval" is split by whose turn it is. */
export type Stage = Exclude<Status, 'approval'> | 'manager' | 'director';

export type Limits = { autoLimit: number; singleLimit: number };

type Signoff = {
  order: number;
  role: Role;
  status: 'pending' | 'approved' | 'rejected';
  userId: number | null;
};

export const ROLE_NAME: Record<Role, string> = {
  accounts: 'Accounts',
  manager: 'Area manager',
  director: 'Finance director',
};

/** Who has to sign off, in order. An empty list means automatic approval. */
export function requiredSignoffs(total: number, limits: Limits, knownSupplier = true): Role[] {
  if (total <= limits.autoLimit && knownSupplier) return [];
  if (total <= limits.singleLimit) return ['manager'];
  return ['manager', 'director'];
}

/** Why this person cannot sign off, or null if they can. */
export function whyNotSign(
  person: { userId: number; role: Role },
  invoice: { status: Status; uploadedBy: number; reviewedBy: number | null },
  signoffs: Signoff[],
): string | null {
  if (invoice.status !== 'approval') return 'This invoice is not waiting for approval.';

  const [next] = signoffs
    .filter((signoff) => signoff.status === 'pending')
    .sort((a, b) => a.order - b.order);
  if (!next) return 'There are no sign-offs left.';

  if (person.userId === invoice.uploadedBy || person.userId === invoice.reviewedBy)
    return 'Whoever uploads or reviews an invoice cannot sign it off.';
  if (signoffs.some((signoff) => signoff.status === 'approved' && signoff.userId === person.userId))
    return 'You have already signed it off.';
  if (next.role !== person.role)
    return `It is the ${ROLE_NAME[next.role].toLowerCase()}'s turn to sign off.`;
  return null;
}

export function stageOf(status: Status, signoffs: Pick<Signoff, 'status' | 'role'>[]): Stage {
  if (status !== 'approval') return status;
  const next = signoffs.find((signoff) => signoff.status === 'pending');
  return next?.role === 'director' ? 'director' : 'manager';
}

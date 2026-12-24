/** An error whose message can be shown to the person as it is. */
export class UserError extends Error {}

export function reject(message: string): never {
  throw new UserError(message);
}

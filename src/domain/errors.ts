/** A command rejected by the domain rules (invalid input, completed session, unknown box). */
export class DomainError extends Error {
  override readonly name = 'DomainError';
}

/**
 * Runs a command for which a domain rejection is an expected outcome rather than a bug
 * (e.g. a drag that ends after the session was completed). Other errors still propagate.
 */
export function tryCommand<T>(command: () => T): T | undefined {
  try {
    return command();
  } catch (error) {
    if (error instanceof DomainError) {
      return undefined;
    }
    throw error;
  }
}

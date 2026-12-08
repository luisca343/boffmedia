import { setTimeout as delay } from 'node:timers/promises';

function mysqlErrorCode(error: unknown): string | undefined {
  const failure = error as {
    code?: string;
    cause?: { code?: string };
  } | null;
  return failure?.cause?.code ?? failure?.code;
}

/**
 * Runs `operation` again when MySQL aborts it as a deadlock victim or a lock
 * wait timeout (ER_LOCK_DEADLOCK / ER_LOCK_WAIT_TIMEOUT): up to 3 attempts,
 * waiting 25ms times the attempt number between them. Any other error is
 * rethrown at once. `operation` may therefore run more than once, so it must
 * return its result instead of accumulating it in a closure.
 */
export async function retryDeadlocks<T>(
  operation: () => Promise<T>,
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      const code = mysqlErrorCode(error);
      if (
        attempt === 3 ||
        (code !== 'ER_LOCK_DEADLOCK' && code !== 'ER_LOCK_WAIT_TIMEOUT')
      ) {
        throw error;
      }
      await delay(attempt * 25);
    }
  }
}

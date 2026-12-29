import { AsyncLocalStorage } from 'node:async_hooks';

// A single read associated with the current request. Never share results
// across requests or issue writes from a prefetch callback.
interface PendingRead {
  owner: object;
  key: number;
  start: (id: number) => Promise<unknown>;
  userId?: number;
  result?: Promise<unknown>;
}
const scope = new AsyncLocalStorage<PendingRead>();

// Called by Passport only after signature, expiration and token type checks.
// This does not authorize anything. The guard still awaits the live session
// version, and only the authorized handler can consume the read.
export function beginSignedRead(userId: number) {
  const item = scope.getStore();
  if (
    !item ||
    item.userId !== undefined ||
    !Number.isSafeInteger(userId) ||
    userId <= 0
  )
    return;
  item.userId = userId;
  item.result = scope.exit(() =>
    Promise.resolve().then(() => item.start(userId)),
  );
  // A revoked session, invalid DTO or closed request may have no consumer.
  // Keep the original rejection for the authorized handler.
  void item.result.catch(() => undefined);
}

export class RequestRead<T> {
  run<R>(key: number, start: (id: number) => Promise<T>, next: () => R): R {
    return scope.run({ owner: this, key, start }, next);
  }

  take(userId: number, key: number): Promise<T> | undefined {
    const item = scope.getStore();
    if (
      !item ||
      item.owner !== this ||
      item.userId !== userId ||
      item.key !== key ||
      !item.result
    )
      return undefined;
    const value = item.result;
    item.result = undefined;
    return value as Promise<T>;
  }
}

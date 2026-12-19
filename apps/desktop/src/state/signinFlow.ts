// The cancellable half of the Minecraft sign-in. Kept free of React and Tauri so
// the race can be tested on its own: a cancel must win over the work, and a
// second cancel (double click) must change nothing.

export interface CancelToken {
  /** Resolves once `cancel()` has been called. Never rejects. */
  readonly cancelled: Promise<void>;
  cancel(): void;
  isCancelled(): boolean;
}

export function createCancelToken(): CancelToken {
  let done = false;
  let resolve: () => void = () => {};
  const cancelled = new Promise<void>((r) => {
    resolve = r;
  });
  return {
    cancelled,
    cancel() {
      if (done) return;
      done = true;
      resolve();
    },
    isCancelled: () => done,
  };
}

export type RaceResult<T> = { cancelled: true } | { cancelled: false; value: T };

/** Resolves with the work's value, or `{ cancelled: true }` when the token is
 *  cancelled first. A rejection of the work still rejects, unless the token was
 *  cancelled by then — the caller no longer cares about that outcome. */
export async function raceCancel<T>(
  work: Promise<T>,
  token: CancelToken,
): Promise<RaceResult<T>> {
  // The work keeps running after a cancel; its late rejection must not surface
  // as an unhandled one.
  work.catch(() => {});
  const winner = await Promise.race([
    work.then((value) => ({ cancelled: false as const, value })),
    token.cancelled.then(() => ({ cancelled: true as const })),
  ]);
  if (winner.cancelled || token.isCancelled()) return { cancelled: true };
  return winner;
}

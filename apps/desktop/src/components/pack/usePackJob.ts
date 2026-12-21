import { useCallback, useEffect, useState } from "react";
import {
  cancelPackJob,
  onPackJobProgress,
  type PackJobKind,
  type PackJobProgressEvent,
} from "../../runtime";

export type PackJobState = {
  job: PackJobKind;
  done: number;
  total: number;
  file: string;
};

/** What the Rust side rejects with when the player pressed Cancel. Matched on
 *  the message because that is the only channel an error has; the strings are
 *  fixed in `pack_job.rs`, not translated. */
const CANCELLED = new Set(["Exportación cancelada.", "Copia cancelada."]);

export function isPackJobCancelled(err: unknown): boolean {
  const message = (err as { message?: string } | null)?.message;
  return message !== undefined && CANCELLED.has(message);
}

/** Folds a progress event into the running job. Events for another pack or
 *  another kind of job (a stale tick after the job ended) change nothing. */
export function applyPackJobProgress(
  state: PackJobState | null,
  slug: string,
  e: PackJobProgressEvent,
): PackJobState | null {
  if (!state || e.slug !== slug || e.job !== state.job) return state;
  return { job: state.job, done: e.done, total: e.total, file: e.file };
}

/** The one long pack job (export, server pack, duplicate) a pack page or a
 *  library card is running for `slug`. The pack-job event is subscribed once
 *  per hook; Rust refuses a second job for the same slug, so one state slot is
 *  enough. */
export function usePackJob(slug: string) {
  const [state, setState] = useState<PackJobState | null>(null);

  useEffect(
    () => onPackJobProgress((e) => setState((s) => applyPackJobProgress(s, slug, e))),
    [slug],
  );

  const start = useCallback(
    async <T,>(kind: PackJobKind, fn: () => Promise<T>): Promise<T> => {
      setState({ job: kind, done: 0, total: 0, file: "" });
      try {
        return await fn();
      } finally {
        setState(null);
      }
    },
    [],
  );

  const cancel = useCallback(() => {
    void cancelPackJob(slug).catch(() => {});
  }, [slug]);

  return { job: state, start, cancel };
}

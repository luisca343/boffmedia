"use client";
import { useEffect, useRef } from "react";

export const UNDO_MS = 5000;

export interface UndoJob {
  /** Runs when the window closes without an undo (or when flushed). May return a promise. */
  commit: () => void | Promise<unknown>;
  /** Puts the UI back: runs on cancel, and when commit fails. */
  revert: () => void;
  /** Window length in ms (default 5 s). */
  ms?: number;
}

/**
 * Delayed commit with an undo window (delete, leave, remove member).
 * The caller applies the change optimistically, schedules the real call here, and shows
 * a Flash with Deshacer -> cancel(key). Plain class so it is testable without a DOM.
 */
export function createUndoQueue() {
  const jobs = new Map<string, { job: UndoJob; timer: ReturnType<typeof setTimeout> }>();

  const run = (key: string) => {
    const entry = jobs.get(key);
    if (!entry) return;
    clearTimeout(entry.timer);
    jobs.delete(key);
    try {
      const out = entry.job.commit();
      if (out && typeof (out as Promise<unknown>).catch === "function") {
        (out as Promise<unknown>).catch(() => entry.job.revert());
      }
    } catch {
      entry.job.revert();
    }
  };

  return {
    /** Scheduling the same key again commits the earlier job first. */
    schedule(key: string, job: UndoJob) {
      run(key);
      jobs.set(key, { job, timer: setTimeout(() => run(key), job.ms ?? UNDO_MS) });
    },
    /** Undo: drops the pending commit and reverts. Returns false if nothing was pending. */
    cancel(key: string): boolean {
      const entry = jobs.get(key);
      if (!entry) return false;
      clearTimeout(entry.timer);
      jobs.delete(key);
      entry.job.revert();
      return true;
    },
    has: (key: string) => jobs.has(key),
    /** Commits every pending job now (pagehide, unmount). */
    flush() {
      for (const key of [...jobs.keys()]) run(key);
    },
  };
}

export type UndoQueue = ReturnType<typeof createUndoQueue>;

export function useUndo(): Pick<UndoQueue, "schedule" | "cancel" | "has" | "flush"> {
  const ref = useRef<UndoQueue | null>(null);
  if (!ref.current) ref.current = createUndoQueue();
  const q = ref.current;

  useEffect(() => {
    const onHide = () => q.flush();
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      q.flush();
    };
  }, [q]);

  return q;
}

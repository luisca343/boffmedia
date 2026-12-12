"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DocumentsService } from "@/services/api/smartrotom/documentsService";
import type { Document, NoteTurn } from "@boffmedia/shared";

// One editor at a time (RF-35). The server hands out a 90 s turn; this hook is the client half:
// take it when the writer focuses the page, keep it alive while they write, give it back when they
// leave, and read the other holder's state while the page is read-only. The server does not require
// the turn to save, so the page enforces read-only for turn losers and viewers itself.

/** Well under the server's 90 s expiry. */
export const HEARTBEAT_MS = 30_000;
/** How often a page that is not being written polls the note's turn, revision and body. */
export const POLL_MS = 15_000;
/** No typing for this long and the turn is handed back instead of kept alive. */
export const IDLE_MS = 120_000;

/** Why the open note stopped being readable. */
export type TurnProblem = "denied" | "session" | null;

export function useTurn(noteId: number, loaded: Document | undefined) {
  const [doc, setDoc] = useState<Document | undefined>(loaded);
  const [turn, setTurn] = useState<NoteTurn | null>(loaded?.turn ?? null);
  const [conflict, setConflict] = useState(false);
  const [requested, setRequested] = useState(false);
  const [problem, setProblem] = useState<TurnProblem>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const revision = useRef<number | undefined>(loaded?.revision);
  const turnRef = useRef<NoteTurn | null>(loaded?.turn ?? null);
  const lastTouch = useRef(Date.now());
  const acquiring = useRef<Promise<boolean> | null>(null);

  const role = doc?.role ?? "viewer";
  const mine = !!turn?.mine;
  const blockedBy = turn && !turn.mine ? turn : null;
  const canEdit = role !== "viewer" && !blockedBy;

  const applyTurn = useCallback((t: NoteTurn | null) => {
    turnRef.current = t;
    setTurn(t);
  }, []);

  // A freshly loaded copy (first load, retry) replaces the local one.
  useEffect(() => {
    if (!loaded) return;
    setDoc(loaded);
    revision.current = loaded.revision;
    applyTurn(loaded.turn ?? null);
  }, [loaded, applyTurn]);

  const touch = useCallback(() => {
    lastTouch.current = Date.now();
  }, []);

  const release = useCallback(() => {
    if (!turnRef.current?.mine) return;
    applyTurn(null);
    void DocumentsService.releaseTurn(noteId).catch(() => undefined);
  }, [applyTurn, noteId]);

  /**
   * Take the turn (focus / first edit). Resolves false when someone else holds it: the page then
   * goes read-only. A network failure resolves true: writing offline must keep working.
   */
  const acquire = useCallback((): Promise<boolean> => {
    if (role === "viewer") return Promise.resolve(false);
    touch();
    if (turnRef.current?.mine) return Promise.resolve(true);
    if (acquiring.current) return acquiring.current;
    const p = (async () => {
      try {
        const res = await DocumentsService.takeTurn(noteId);
        if (res.success && res.data) {
          applyTurn(res.data.turn ?? null);
          return res.data.taken;
        }
        if (res.statusCode === 403 || res.statusCode === 404) setProblem("denied");
        return true;
      } catch {
        return true;
      } finally {
        acquiring.current = null;
      }
    })();
    acquiring.current = p;
    return p;
  }, [applyTurn, noteId, role, touch]);

  // Heartbeat while the writer holds the turn; hand it back after a long pause.
  useEffect(() => {
    if (!mine) return;
    const id = window.setInterval(async () => {
      if (Date.now() - lastTouch.current > IDLE_MS) return release();
      try {
        const res = await DocumentsService.heartbeatTurn(noteId);
        if (res.success && res.data) applyTurn(res.data.turn ?? null);
      } catch {
        /* offline: the next beat tries again */
      }
    }, HEARTBEAT_MS);
    return () => window.clearInterval(id);
  }, [mine, noteId, applyTurn, release]);

  // Give the turn back when the page is left: unmount (note switch / leaving Notas) and tab close.
  useEffect(() => {
    const onHide = () => {
      if (turnRef.current?.mine) void DocumentsService.releaseTurn(noteId).catch(() => undefined);
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      if (turnRef.current?.mine) void DocumentsService.releaseTurn(noteId).catch(() => undefined);
    };
  }, [noteId]);

  /** One quiet read of the note: who holds the turn, and a newer body when there is one. */
  const poll = useCallback(async () => {
    try {
      const res = await DocumentsService.getDocument(noteId);
      if (!res.success || !res.data) {
        if (res.statusCode === 403 || res.statusCode === 404) setProblem("denied");
        else if (res.statusCode === 401) setProblem("session");
        return;
      }
      setProblem(null);
      applyTurn(res.data.turn ?? null);
      if (res.data.revision !== revision.current && !turnRef.current?.mine) {
        revision.current = res.data.revision;
        setDoc(res.data);
      } else {
        // Same text, but the owner may have changed what this person can do.
        const fresh = res.data;
        setDoc((prev) => (prev && prev.role !== fresh.role ? { ...prev, role: fresh.role } : prev));
      }
    } catch {
      /* offline: keep what is on screen */
    }
  }, [applyTurn, noteId]);

  // A page that is not being written (viewer, editor waiting for the turn, anyone who sees another
  // holder) follows the note every 15 s so the banner clears and new text arrives.
  const following = !mine && (role !== "owner" || !!blockedBy);
  useEffect(() => {
    if (!following) return;
    const id = window.setInterval(() => {
      if (!document.hidden) void poll();
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [following, poll]);

  /** «Pedir el turno»: rings the holder's bell. */
  const request = useCallback(async (): Promise<boolean> => {
    try {
      const res = await DocumentsService.requestTurn(noteId);
      if (!res.success) return false;
      setRequested(true);
      // `requested:false` means the turn was already free or lapsed: look again right away.
      if (!res.data?.requested) void poll();
      return true;
    } catch {
      return false;
    }
  }, [noteId, poll]);

  // The request is answered once the holder lets go.
  useEffect(() => {
    if (!blockedBy) setRequested(false);
  }, [blockedBy]);

  /** A save went through: remember the revision it produced. */
  const noteSaved = useCallback((rev: number | undefined) => {
    if (rev != null) revision.current = rev;
  }, []);

  /** The current `baseRevision` for the next save. */
  const baseRevision = useCallback(() => revision.current, []);

  /** After a 409: take the server's revision but keep the local text (to save it on top). */
  const refreshRevision = useCallback(async (): Promise<boolean> => {
    try {
      const res = await DocumentsService.getDocument(noteId);
      if (!res.success || !res.data) return false;
      revision.current = res.data.revision;
      applyTurn(res.data.turn ?? null);
      setConflict(false);
      return true;
    } catch {
      return false;
    }
  }, [applyTurn, noteId]);

  /** After a 409: drop the local text and show the server's. */
  const reload = useCallback(async (): Promise<boolean> => {
    try {
      const res = await DocumentsService.getDocument(noteId);
      if (!res.success || !res.data) return false;
      revision.current = res.data.revision;
      setDoc(res.data);
      applyTurn(res.data.turn ?? null);
      setConflict(false);
      setReloadKey((k) => k + 1);
      return true;
    } catch {
      return false;
    }
  }, [applyTurn, noteId]);

  return {
    /** The latest copy of the note (first load, or a newer one the poll brought in). */
    doc,
    role,
    turn,
    mine,
    /** The other person writing now, or null. */
    blockedBy,
    canEdit,
    conflict,
    setConflict,
    requested,
    problem,
    /** Changes when the editor must be rebuilt from `doc` (the writer chose to reload). */
    reloadKey,
    acquire,
    touch,
    release,
    request,
    noteSaved,
    baseRevision,
    refreshRevision,
    reload,
  };
}

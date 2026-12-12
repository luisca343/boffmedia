"use client";

import { useCallback, useEffect, useState } from "react";

const KEY = "nt-recents";
export const RECENTS_MAX = 20;

interface State {
  ids: number[]; // most recent first
  cursor: number; // index in ids of the note being viewed; -1 = none yet
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<State>;
      const ids = Array.isArray(p.ids) ? p.ids.filter((n) => Number.isInteger(n)).slice(0, RECENTS_MAX) : [];
      const cursor = typeof p.cursor === "number" && p.cursor >= 0 && p.cursor < ids.length ? p.cursor : ids.length ? 0 : -1;
      return { ids, cursor };
    }
  } catch {
    /* ignore */
  }
  return { ids: [], cursor: -1 };
}

/**
 * Recent notes per device (max 20) with a back/forward cursor for Alt Left / Alt Right.
 * `visit(id)` moves the note to the front and resets the cursor, like a browser opening
 * a new page; `back()`/`forward()` return the id to open (and move the cursor) or null.
 */
export function useRecents() {
  const [state, setState] = useState<State>({ ids: [], cursor: -1 });

  useEffect(() => {
    setState(load());
  }, []);

  const commit = useCallback((next: State) => {
    setState(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const visit = useCallback(
    (id: number) => {
      // Re-selecting the note the cursor is already on is not a new visit.
      if (state.ids[state.cursor] === id) return;
      commit({ ids: [id, ...state.ids.filter((n) => n !== id)].slice(0, RECENTS_MAX), cursor: 0 });
    },
    [state, commit],
  );

  const back = useCallback((): number | null => {
    const next = state.cursor + 1;
    if (next >= state.ids.length) return null;
    commit({ ...state, cursor: next });
    return state.ids[next];
  }, [state, commit]);

  const forward = useCallback((): number | null => {
    const next = state.cursor - 1;
    if (next < 0 || state.cursor < 0) return null;
    commit({ ...state, cursor: next });
    return state.ids[next];
  }, [state, commit]);

  const forget = useCallback(
    (id: number) => {
      if (!state.ids.includes(id)) return;
      const ids = state.ids.filter((n) => n !== id);
      commit({ ids, cursor: Math.min(Math.max(state.cursor, 0), ids.length - 1) });
    },
    [state, commit],
  );

  return {
    recents: state.ids,
    canBack: state.cursor + 1 < state.ids.length,
    canForward: state.cursor > 0,
    visit,
    back,
    forward,
    forget,
  };
}

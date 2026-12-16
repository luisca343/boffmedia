import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createUndoQueue } from "./useUndo";

describe("undo queue", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const job = () => ({ commit: vi.fn(), revert: vi.fn() });

  it("commits after 5 s and not before", () => {
    const q = createUndoQueue();
    const j = job();
    q.schedule("a", j);
    vi.advanceTimersByTime(4999);
    expect(j.commit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(j.commit).toHaveBeenCalledTimes(1);
    expect(j.revert).not.toHaveBeenCalled();
    expect(q.has("a")).toBe(false);
  });

  it("cancel reverts and never commits", () => {
    const q = createUndoQueue();
    const j = job();
    q.schedule("a", j);
    expect(q.cancel("a")).toBe(true);
    vi.advanceTimersByTime(10000);
    expect(j.commit).not.toHaveBeenCalled();
    expect(j.revert).toHaveBeenCalledTimes(1);
    expect(q.cancel("a")).toBe(false);
  });

  it("flush commits every pending job at once", () => {
    const q = createUndoQueue();
    const a = job();
    const b = job();
    q.schedule("a", a);
    q.schedule("b", b);
    q.flush();
    expect(a.commit).toHaveBeenCalledTimes(1);
    expect(b.commit).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10000);
    expect(a.commit).toHaveBeenCalledTimes(1);
  });

  it("scheduling the same key commits the earlier job first", () => {
    const q = createUndoQueue();
    const a = job();
    const b = job();
    q.schedule("k", a);
    q.schedule("k", b);
    expect(a.commit).toHaveBeenCalledTimes(1);
    expect(b.commit).not.toHaveBeenCalled();
  });

  it("reverts when the commit rejects or throws", async () => {
    const q = createUndoQueue();
    const rejected = { commit: vi.fn(() => Promise.reject(new Error("x"))), revert: vi.fn() };
    q.schedule("r", rejected);
    vi.advanceTimersByTime(5000);
    await Promise.resolve();
    await Promise.resolve();
    expect(rejected.revert).toHaveBeenCalledTimes(1);

    const thrown = { commit: vi.fn(() => { throw new Error("y"); }), revert: vi.fn() };
    q.schedule("t", thrown);
    vi.advanceTimersByTime(5000);
    expect(thrown.revert).toHaveBeenCalledTimes(1);
  });

  it("honours a custom window", () => {
    const q = createUndoQueue();
    const j = { ...job(), ms: 1000 };
    q.schedule("a", j);
    vi.advanceTimersByTime(1000);
    expect(j.commit).toHaveBeenCalled();
  });
});

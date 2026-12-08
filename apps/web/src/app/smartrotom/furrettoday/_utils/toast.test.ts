import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { dismissToast, toast } from "@/components/smartrotom/behavior/toast";

import { FT_TOAST_MS, ftToast } from "./toast";

/**
 * The bus exposes its queue only through a React hook, so these tests observe
 * it through the one thing a caller can see: how long before a toast is gone.
 * `dismissToast` is spied to catch the id and the moment of removal.
 */
describe("toast durations", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** Runs `fire`, then returns after how many ms the toast's timer dismissed it. */
  function lifetimeOf(fire: () => void, limit = 20_000): number {
    const dismissed: number[] = [];
    const realSetTimeout = globalThis.setTimeout;
    const spy = vi
      .spyOn(globalThis, "setTimeout")
      .mockImplementation(((fn: () => void, ms?: number) => {
        dismissed.push(ms ?? 0);
        return realSetTimeout(fn, ms);
      }) as typeof setTimeout);
    fire();
    spy.mockRestore();
    vi.advanceTimersByTime(limit);
    return dismissed[0];
  }

  it("keeps the shared default of 2600 ms when called without options", () => {
    expect(lifetimeOf(() => toast("hola"))).toBe(2600);
  });

  it("keeps an explicit duration on the shared toast", () => {
    expect(lifetimeOf(() => toast("hola", "info", 1200))).toBe(1200);
  });

  it("stays 9000 ms when the Furret toast carries an action", () => {
    const onAction = vi.fn();
    expect(
      lifetimeOf(() => ftToast("Hecho", { action: { label: "Deshacer", onAction } })),
    ).toBe(FT_TOAST_MS.action);
    expect(FT_TOAST_MS.action).toBe(9000);
    expect(onAction).not.toHaveBeenCalled();
  });

  it("stays 4600 ms without an action", () => {
    expect(lifetimeOf(() => ftToast("Hecho"))).toBe(4600);
  });

  it("dismissToast on an unknown id is harmless", () => {
    expect(() => dismissToast("nope")).not.toThrow();
  });
});

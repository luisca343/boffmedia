import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLongPress } from "./useLongPress";

describe("createLongPress", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("fires once after the delay", () => {
    const fire = vi.fn();
    const lp = createLongPress(fire);
    lp.start(10, 10);
    vi.advanceTimersByTime(449);
    expect(fire).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fire).toHaveBeenCalledTimes(1);
  });

  it("is cancelled by release before the delay", () => {
    const fire = vi.fn();
    const lp = createLongPress(fire);
    lp.start(0, 0);
    vi.advanceTimersByTime(300);
    lp.cancel();
    vi.advanceTimersByTime(500);
    expect(fire).not.toHaveBeenCalled();
    expect(lp.consumeClick()).toBe(false);
  });

  it("tolerates a small drift and cancels past 10 px", () => {
    const fire = vi.fn();
    const lp = createLongPress(fire);
    lp.start(0, 0);
    lp.move(6, 6);
    vi.advanceTimersByTime(450);
    expect(fire).toHaveBeenCalledTimes(1);

    lp.start(0, 0);
    lp.move(0, 11);
    vi.advanceTimersByTime(600);
    expect(fire).toHaveBeenCalledTimes(1);
  });

  it("swallows exactly the click after it fired", () => {
    const lp = createLongPress(() => {});
    lp.start(0, 0);
    vi.advanceTimersByTime(450);
    expect(lp.consumeClick()).toBe(true);
    expect(lp.consumeClick()).toBe(false);
  });

  it("a new press clears an unconsumed fire", () => {
    const lp = createLongPress(() => {});
    lp.start(0, 0);
    vi.advanceTimersByTime(450);
    lp.start(0, 0);
    lp.cancel();
    expect(lp.consumeClick()).toBe(false);
  });
});

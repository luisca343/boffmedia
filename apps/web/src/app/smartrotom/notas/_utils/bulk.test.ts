import { describe, expect, it } from "vitest";
import { BULK_CAP, runBulk } from "./bulk";

describe("runBulk", () => {
  it("runs sequentially, never two at once", async () => {
    let active = 0;
    let peak = 0;
    const r = await runBulk([1, 2, 3, 4], async () => {
      active++;
      peak = Math.max(peak, active);
      await Promise.resolve();
      active--;
      return true;
    });
    expect(peak).toBe(1);
    expect(r.done).toEqual([1, 2, 3, 4]);
    expect(r.total).toBe(4);
  });

  it("collects failures from false and from throws, and keeps going", async () => {
    const r = await runBulk([1, 2, 3], async (n) => {
      if (n === 1) return false;
      if (n === 2) throw new Error("x");
      return true;
    });
    expect(r.done).toEqual([3]);
    expect(r.failed).toEqual([1, 2]);
  });

  it("caps at 50 and reports the rest as skipped", async () => {
    const items = Array.from({ length: 60 }, (_, i) => i);
    const r = await runBulk(items, async () => true);
    expect(BULK_CAP).toBe(50);
    expect(r.total).toBe(50);
    expect(r.done).toHaveLength(50);
    expect(r.skipped).toHaveLength(10);
  });

  it("treats a void result as success", async () => {
    const r = await runBulk([1], async () => {});
    expect(r.done).toEqual([1]);
  });
});

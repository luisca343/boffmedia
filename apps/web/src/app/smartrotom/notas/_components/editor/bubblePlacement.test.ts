import { describe, expect, it } from "vitest";
import { overlaps, place, type Rect, type Size } from "./bubblePlacement";

const bubble: Size = { w: 280, h: 40 };
const game: Size = { w: 854, h: 480 };
const phone: Size = { w: 390, h: 844 };

const sel = (left: number, top: number, w: number, h = 20): Rect => ({
  left,
  top,
  right: left + w,
  bottom: top + h,
});

describe("place", () => {
  it("goes above the selection when there is room", () => {
    const s = sel(300, 200, 100);
    const p = place(s, game, bubble, { topInset: 44 });
    expect(p.side).toBe("above");
    expect(p.y + bubble.h).toBeLessThanOrEqual(s.top);
    expect(overlaps(p, bubble, s)).toBe(false);
  });

  it("goes below when the selection is at the top", () => {
    const s = sel(300, 50, 100);
    const p = place(s, game, bubble, { topInset: 44 });
    expect(p.side).toBe("below");
    expect(p.y).toBeGreaterThanOrEqual(s.bottom);
    expect(overlaps(p, bubble, s)).toBe(false);
  });

  it("clamps x inside the viewport at both edges", () => {
    const left = place(sel(2, 200, 30), game, bubble);
    expect(left.x).toBe(8);
    const right = place(sel(game.w - 30, 200, 28), game, bubble);
    expect(right.x).toBe(game.w - bubble.w - 8);
  });

  it("never overlaps the selection at 854x480", () => {
    for (let top = 40; top <= 440; top += 20) {
      const s = sel(420, top, 120, 18);
      const p = place(s, game, bubble, { topInset: 44 });
      expect(overlaps(p, bubble, s)).toBe(false);
      expect(p.y).toBeGreaterThanOrEqual(44);
      expect(p.y + bubble.h).toBeLessThanOrEqual(game.h - 8);
    }
  });

  it("never overlaps the selection at 390 and stays on screen", () => {
    for (const left of [0, 100, 300, 380]) {
      for (let top = 30; top <= 800; top += 40) {
        const s = sel(left, top, 90, 20);
        const p = place(s, phone, { w: 260, h: 44 }, { topInset: 50 });
        expect(overlaps(p, { w: 260, h: 44 }, s)).toBe(false);
        expect(p.x).toBeGreaterThanOrEqual(8);
        expect(p.x + 260).toBeLessThanOrEqual(phone.w - 8);
      }
    }
  });
});

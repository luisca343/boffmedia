import { describe, expect, it } from "vitest";
import { modeFor } from "./useLayoutMode";

describe("modeFor", () => {
  it("desktop sizes are wide", () => {
    expect(modeFor(1440, 900)).toBe("m-wide");
    expect(modeFor(1260, 700)).toBe("m-wide");
  });

  it("1024x720 is narrow", () => {
    expect(modeFor(1024, 720)).toBe("m-narrow");
    expect(modeFor(1259, 800)).toBe("m-narrow");
  });

  it("the 854x480 game window is compact", () => {
    expect(modeFor(854, 480)).toBe("m-compact");
    expect(modeFor(1440, 500)).toBe("m-compact");
  });

  it("390 is phone", () => {
    expect(modeFor(390, 844)).toBe("m-phone");
    expect(modeFor(639, 900)).toBe("m-phone");
    expect(modeFor(640, 900)).toBe("m-compact");
  });
});

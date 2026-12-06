import { describe, expect, it } from "vitest";

import { tyColor } from "../../lib/bx-helpers";
import { tbTypeInk } from "../tb-kit";

const TYPES = [
  "Normal", "Fire", "Water", "Electric", "Grass", "Ice", "Fighting", "Poison", "Ground",
  "Flying", "Psychic", "Bug", "Rock", "Ghost", "Dragon", "Dark", "Steel", "Fairy", "Stellar",
];

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("tbTypeInk", () => {
  it.each(TYPES)("%s tag label reaches 4.5:1 on its own fill", (type) => {
    const fill = tyColor(type);
    expect(contrast(fill, tbTypeInk(fill))).toBeGreaterThanOrEqual(4.5);
  });
});

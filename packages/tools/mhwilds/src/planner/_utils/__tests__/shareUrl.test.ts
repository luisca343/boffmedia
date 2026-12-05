import { afterEach, describe, expect, it, vi } from "vitest";
import { configureToolHost, type ToolHost } from "@boffmedia/tool-kit";
import { generateShareableLink } from "../buildUtils";

// The payload is the contract with every link already in the wild: the `?b=`
// value below was produced by the codec before the share URL became public.
const EXPECTED_B =
  "eyJuIjoiTWkgQnVpbGQiLCJ3IjoidzEiLCJzIjpudWxsLCJoIjoiaDEiLCJjIjpudWxsLCJhIjpudWxsLCJ2IjpudWxsLCJsIjpudWxsLCJtIjoibTEiLCJkIjpbeyJlIjoiaCIsImkiOjAsImQiOiJkZWMxIn1dfQ";

const build = {
  name: "Mi Build",
  weaponId: "w1",
  secondaryWeaponId: null,
  headId: "h1",
  chestId: null,
  armsId: null,
  waistId: null,
  legsId: null,
  charmId: "m1",
  decorations: [{ equipmentType: "head", slotIndex: 0, slotSize: 1, decorationId: "dec1" }],
} as never;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("planner share link", () => {
  it("keeps the ?b= payload byte-identical", () => {
    vi.stubGlobal("window", { location: { origin: "https://boffmedia.es", pathname: "/" } });
    expect(generateShareableLink(build)).toBe(`https://boffmedia.es/mhwilds/builds/planner?b=${EXPECTED_B}`);
  });

  it("never points at the desktop webview origin", () => {
    vi.stubGlobal("window", { location: { origin: "http://tauri.localhost", pathname: "/" } });
    configureToolHost({
      siteUrl: (path: string) => `https://boffmedia.es${path}`,
    } as unknown as ToolHost);
    const url = generateShareableLink(build);
    expect(url).toBe(`https://boffmedia.es/mhwilds/builds/planner?b=${EXPECTED_B}`);
    expect(url).not.toContain("tauri");
    expect(url).not.toContain("localhost");
  });
});

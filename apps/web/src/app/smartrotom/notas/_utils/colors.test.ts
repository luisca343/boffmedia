import { describe, expect, it } from "vitest";
import {
  MARKER_KEYS,
  MARKERS,
  markerOfType,
  rgbOf,
  toMarkerKey,
  typeOfMarker,
  COLOR_KEYS,
} from "./colors";

describe("markers", () => {
  it("covers m1 to m6", () => {
    expect(MARKER_KEYS).toEqual(["m1", "m2", "m3", "m4", "m5", "m6"]);
    for (const k of MARKER_KEYS) expect(MARKERS[k].rgb).toMatch(/^\d+ \d+ \d+$/);
  });

  it("maps note type 0..6 to markers and back", () => {
    expect(markerOfType(0)).toBeNull();
    expect(markerOfType(1)).toBe("m1");
    expect(markerOfType(6)).toBe("m6");
    expect(markerOfType(7)).toBeNull();
    expect(markerOfType(null)).toBeNull();
    expect(typeOfMarker(null)).toBe(0);
    for (let t = 1; t <= 6; t++) expect(typeOfMarker(markerOfType(t))).toBe(t);
  });
});

describe("legacy colour keys", () => {
  it("maps every legacy key to a marker on read", () => {
    for (const k of COLOR_KEYS) expect(toMarkerKey(k)).not.toBeNull();
    expect(toMarkerKey("primary")).toBe("m1");
    expect(toMarkerKey("info")).toBe("m2");
  });

  it("passes marker keys through and rejects unknown ones", () => {
    expect(toMarkerKey("m4")).toBe("m4");
    expect(toMarkerKey("nope")).toBeNull();
    expect(toMarkerKey(null)).toBeNull();
  });

  it("resolves rgb for both vocabularies", () => {
    expect(rgbOf("m3")).toBe(MARKERS.m3.rgb);
    expect(rgbOf("accent")).toBe(MARKERS.m3.rgb);
  });
});

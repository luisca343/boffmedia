import { describe, expect, it } from "vitest";
import { buildMeet, countParts, dayOffset, dayOptions, myAnswer, nextAnswer, parseMeet, startsAtIso, withAnswer } from "./meet";

const place = { name: "Faro", x: 10, y: 64, z: -20, dimension: "minecraft:overworld" };
const body = { title: "Subida al faro", startsAt: "2026-12-16T20:30:00.000Z", place };

describe("parseMeet", () => {
  it("reads a complete body and defaults the dimension", () => {
    expect(parseMeet(JSON.stringify(body))).toEqual(body);
    expect(parseMeet(JSON.stringify({ ...body, place: { name: "A", x: 1, y: 2, z: 3 } }))?.place.dimension).toBe("minecraft:overworld");
  });
  it("rejects junk, blanks and bad dates", () => {
    expect(parseMeet("nope")).toBeNull();
    expect(parseMeet("null")).toBeNull();
    expect(parseMeet(JSON.stringify({ ...body, title: " " }))).toBeNull();
    expect(parseMeet(JSON.stringify({ ...body, startsAt: "ayer" }))).toBeNull();
    expect(parseMeet(JSON.stringify({ ...body, place: { name: "A", x: "1", y: 2, z: 3 } }))).toBeNull();
  });
});

describe("dates", () => {
  it("lists today and the next days in local dates", () => {
    expect(dayOptions(new Date(2026, 11, 30, 23, 0), 4)).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });
  it("turns local inputs into an ISO instant", () => {
    expect(startsAtIso("2026-12-16", "21:30")).toBe(new Date(2026, 11, 16, 21, 30).toISOString());
    expect(startsAtIso("", "21:30")).toBeNull();
    expect(startsAtIso("2026-12-16", "")).toBeNull();
  });
  it("counts calendar days", () => {
    const now = new Date(2026, 11, 16, 23, 59);
    expect(dayOffset(new Date(2026, 11, 16, 0, 1), now)).toBe(0);
    expect(dayOffset(new Date(2026, 11, 17, 0, 1), now)).toBe(1);
    expect(dayOffset(new Date(2026, 11, 15, 12, 0), now)).toBe(-1);
  });
});

describe("buildMeet", () => {
  const draft = { title: "  Faro  ", date: "2026-12-16", time: "21:30", place };
  it("builds the meet message", () => {
    const out = buildMeet(draft)!;
    expect(out).toMatchObject({ type: "meet" });
    expect(JSON.parse(out.message)).toEqual({ title: "Faro", startsAt: new Date(2026, 11, 16, 21, 30).toISOString(), place });
    expect(out.content).toBe(out.message);
  });
  it("waits for plan, moment and place, and caps the length", () => {
    expect(buildMeet({ ...draft, title: " " })).toBeNull();
    expect(buildMeet({ ...draft, title: "x".repeat(81) })).toBeNull();
    expect(buildMeet({ ...draft, place: null })).toBeNull();
    expect(buildMeet({ ...draft, time: "" })).toBeNull();
    expect(JSON.parse(buildMeet({ ...draft, place: { ...place, name: "y".repeat(120) } })!.message).place.name).toHaveLength(80);
  });
});

describe("answers", () => {
  const a = { yes: ["p", "q"], no: ["r"] };
  it("reads mine", () => {
    expect(myAnswer(a, "q")).toBe("yes");
    expect(myAnswer(a, "r")).toBe("no");
    expect(myAnswer(a, "z")).toBeNull();
    expect(myAnswer(undefined, "z")).toBeNull();
  });
  it("toggles: same answer clears, the other switches", () => {
    expect(nextAnswer(null, "yes")).toBe("yes");
    expect(nextAnswer("yes", "yes")).toBeNull();
    expect(nextAnswer("yes", "no")).toBe("no");
    expect(nextAnswer("no", "no")).toBeNull();
  });
  it("moves a uuid between lists without touching the others", () => {
    expect(withAnswer(a, "q", "no")).toEqual({ yes: ["p"], no: ["r", "q"] });
    expect(withAnswer(a, "r", null)).toEqual({ yes: ["p", "q"], no: [] });
    expect(withAnswer(undefined, "z", "yes")).toEqual({ yes: ["z"], no: [] });
  });
  it("counts both sides", () => {
    expect(countParts(a)).toEqual({ yes: 2, no: 1 });
    expect(countParts(undefined)).toEqual({ yes: 0, no: 0 });
  });
});

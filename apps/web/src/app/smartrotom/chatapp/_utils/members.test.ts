import { describe, expect, it } from "vitest";
import { addCandidates, isAdminOf, mustNameAdminFirst } from "./members";

const m = (uuid: string, role?: "admin" | "member") => ({ uuid, role }) as never;
const group = (members: ReturnType<typeof m>[]) => ({ type: 3, members });

describe("isAdminOf", () => {
  it("reads the role, and only in groups", () => {
    const g = group([m("a", "admin"), m("b", "member"), m("c")]);
    expect(isAdminOf(g, "a")).toBe(true);
    expect(isAdminOf(g, "b")).toBe(false);
    expect(isAdminOf(g, "c")).toBe(false);
    expect(isAdminOf(g, "zzz")).toBe(false);
    expect(isAdminOf({ type: 2, members: [m("a", "admin")] }, "a")).toBe(false);
  });
});

describe("mustNameAdminFirst", () => {
  it("is true only for the sole admin of a group with others left", () => {
    expect(mustNameAdminFirst(group([m("a", "admin"), m("b", "member")]), "a")).toBe(true);
    expect(mustNameAdminFirst(group([m("a", "admin"), m("b", "admin")]), "a")).toBe(false);
    expect(mustNameAdminFirst(group([m("a", "admin")]), "a")).toBe(false);
    expect(mustNameAdminFirst(group([m("a", "admin"), m("b", "member")]), "b")).toBe(false);
  });
});

describe("addCandidates", () => {
  const people = ["a", "b", "c", "d", "e", "f", "g", "h"].map((uuid) => ({ uuid }));
  it("drops members and blocked players and stops at five", () => {
    const out = addCandidates(people, ["a"], new Set(["b"]));
    expect(out.map((p) => p.uuid)).toEqual(["c", "d", "e", "f", "g"]);
  });
  it("returns fewer when few remain", () => {
    expect(addCandidates(people, ["a", "b", "c", "d", "e", "f"], new Set(["g"]))).toEqual([{ uuid: "h" }]);
  });
});

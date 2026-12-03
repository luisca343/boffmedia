import { lazy } from "react";
import { beforeAll, describe, expect, it } from "vitest";
import { listTools, registerTools, type ToolManifest } from "../registry";

const component = lazy(() => Promise.resolve({ default: () => null }));

function manifest(id: string, extra: Partial<ToolManifest> = {}): ToolManifest {
  return {
    id,
    domain: id.split(".")[0] as ToolManifest["domain"],
    titleKey: "t",
    descriptionKey: "d",
    icon: "x",
    component,
    ...extra,
  };
}

const ids = (list: ToolManifest[]) => list.map((t) => t.id);

describe("listTools access filtering", () => {
  beforeAll(() => {
    registerTools([
      manifest("pokemon.tcgpocket"),
      manifest("misc.keys", { requiredRoles: ["BOFF_ADMIN"] }),
    ]);
  });

  it("with no access map matches the pre-access output", () => {
    expect(ids(listTools())).toEqual(["pokemon.tcgpocket"]);
    expect(ids(listTools({ roles: ["BOFF_ADMIN"] }))).toEqual(["misc.keys", "pokemon.tcgpocket"]);
    expect(ids(listTools({ access: null }))).toEqual(["pokemon.tcgpocket"]);
  });

  it("hides a disabled tool", () => {
    expect(ids(listTools({ access: { "pokemon.tcgpocket": "disabled" } }))).toEqual([]);
  });

  it("hides a staff tool without BOFF_ADMIN and shows it with", () => {
    const access = { "pokemon.tcgpocket": "staff" } as const;
    expect(ids(listTools({ access }))).toEqual([]);
    expect(ids(listTools({ access, roles: ["USER"] }))).toEqual([]);
    expect(ids(listTools({ access, roles: ["BOFF_ADMIN"] }))).toEqual(["misc.keys", "pokemon.tcgpocket"]);
  });

  it("keeps requiredRoles hiding when access is enabled", () => {
    expect(ids(listTools({ access: { "misc.keys": "enabled" }, roles: ["USER"] }))).toEqual(["pokemon.tcgpocket"]);
  });

  it("disabled hides even from admins", () => {
    const access = { "misc.keys": "disabled" } as const;
    expect(ids(listTools({ access, roles: ["BOFF_ADMIN"] }))).toEqual(["pokemon.tcgpocket"]);
  });
});

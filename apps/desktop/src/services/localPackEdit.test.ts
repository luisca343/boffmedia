import { describe, expect, it } from "vitest";
import { envFromSides } from "./localPackEdit";

describe("envFromSides", () => {
  it("carries Modrinth's sides over to the manifest env", () => {
    expect(envFromSides("required", "unsupported")).toEqual({ client: "required", server: "unsupported" });
    // Client `optional` would make it a player toggle; only option groups do that.
    expect(envFromSides("optional", "optional")).toEqual({ client: "required", server: "optional" });
    expect(envFromSides("unsupported", "required")).toEqual({ client: "unsupported", server: "required" });
  });

  it("falls back to required for unknown or missing sides", () => {
    expect(envFromSides("unknown", "unknown")).toEqual({ client: "required", server: "required" });
    expect(envFromSides(undefined, null)).toEqual({ client: "required", server: "required" });
    expect(envFromSides("nonsense", "optional")).toEqual({ client: "required", server: "optional" });
  });
});

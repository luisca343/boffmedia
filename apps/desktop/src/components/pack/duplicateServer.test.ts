import { describe, expect, it } from "vitest";
import { formatServerAddress, parseServerAddress } from "./duplicateServer";

describe("parseServerAddress", () => {
  it("treats empty as no server", () => {
    expect(parseServerAddress("  ")).toEqual({ ok: true, server: null });
  });
  it("accepts a bare host and host:port", () => {
    expect(parseServerAddress("play.example.com")).toEqual({
      ok: true,
      server: { host: "play.example.com" },
    });
    expect(parseServerAddress(" play.example.com:25565 ")).toEqual({
      ok: true,
      server: { host: "play.example.com", port: 25565 },
    });
  });
  it("rejects bad ports, slashes and extra colons", () => {
    for (const bad of [
      "a.com:0",
      "a.com:65536",
      "a.com:abc",
      "a.com:",
      ":25565",
      "https://a.com",
      "a.com/x",
      "::1",
      "a b.com",
    ]) {
      expect(parseServerAddress(bad)).toEqual({ ok: false });
    }
  });
});

describe("formatServerAddress", () => {
  it("round-trips", () => {
    expect(formatServerAddress(undefined)).toBe("");
    expect(formatServerAddress({ host: "a.com" })).toBe("a.com");
    expect(formatServerAddress({ host: "a.com", port: 1 })).toBe("a.com:1");
  });
});

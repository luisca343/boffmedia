import { describe, expect, it } from "vitest";
import {
  buildShareSuffix,
  composeShareUrl,
  decodeSharePayload,
  encodeSharePayload,
  readSharePayload,
} from "../share-url";

describe("share payload codec", () => {
  it("round-trips non-ASCII text", () => {
    const raw = JSON.stringify({ name: "Pokémon ñandú 🐉", n: [1, 2, 3] });
    expect(decodeSharePayload(encodeSharePayload(raw))).toBe(raw);
  });

  it("emits URL-safe characters only", () => {
    const encoded = encodeSharePayload("???>>>~~~");
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("rejects input that is not base64url", () => {
    expect(decodeSharePayload("not valid!")).toBeNull();
    expect(decodeSharePayload("%%%")).toBeNull();
  });

  it("rejects bytes that are not UTF-8", () => {
    // 0xff is never valid UTF-8.
    expect(decodeSharePayload("_w")).toBeNull();
  });
});

describe("share location", () => {
  it("writes and reads the fragment", () => {
    const suffix = buildShareSuffix("hash", "abc");
    expect(suffix.startsWith("#s=")).toBe(true);
    expect(readSharePayload("hash", { search: "", hash: suffix })).toBe("abc");
  });

  it("writes and reads the query", () => {
    const suffix = buildShareSuffix("query", "abc", "build");
    expect(suffix.startsWith("?build=")).toBe(true);
    expect(readSharePayload("query", { search: suffix, hash: "" }, "build")).toBe("abc");
  });

  it("ignores the other channel", () => {
    expect(readSharePayload("hash", { search: buildShareSuffix("query", "x"), hash: "" })).toBeNull();
  });

  it("returns null when absent", () => {
    expect(readSharePayload("hash", { search: "", hash: "" })).toBeNull();
    expect(readSharePayload("query", { search: "?other=1", hash: "" })).toBeNull();
  });

  it("replaces an existing fragment or query when composing", () => {
    expect(composeShareUrl("https://x.test/tool?old=1#zzz", "hash", "p")).toBe(
      `https://x.test/tool#s=${encodeSharePayload("p")}`,
    );
  });
});

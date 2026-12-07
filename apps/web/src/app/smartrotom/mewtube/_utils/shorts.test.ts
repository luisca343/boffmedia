import { describe, expect, it } from "vitest";
import {
  SHORTS_CAP,
  indexOfCorto,
  isShortDuration,
  keyDelta,
  mergeShorts,
  parseSource,
  recentFollowIds,
  serverShorts,
  stepIndex,
  upNext,
  wheelAllowed,
  type Corto,
} from "./shorts";

const rail = (videoId: string, durationSec: number, publishedAt: string) => ({
  videoId,
  title: videoId,
  channelId: "UCaaaaaaaaaaaaaaaaaaaaaa",
  channelTitle: "Canal",
  publishedAt,
  thumbnailUrl: null,
  durationSec,
});

const corto = (id: string, publishedAt: string, server = false): Corto => ({
  id,
  title: id,
  channelId: "c",
  channelTitle: "C",
  publishedAt,
  durationSec: 30,
  server,
});

describe("isShortDuration", () => {
  it("accepts 1 to 60 seconds and nothing else", () => {
    expect(isShortDuration(60)).toBe(true);
    expect(isShortDuration(1)).toBe(true);
    expect(isShortDuration(61)).toBe(false);
    expect(isShortDuration(0)).toBe(false);
    expect(isShortDuration(undefined)).toBe(false);
  });
});

describe("serverShorts", () => {
  it("keeps the items of 60 s or less once each, newest first", () => {
    const featured = rail("a", 45, "2026-12-01T00:00:00Z");
    const rails = {
      featured,
      replays: [
        rail("b", 3600, "2026-12-05T00:00:00Z"),
        rail("c", 20, "2026-12-03T00:00:00Z"),
      ],
      guides: [rail("a", 45, "2026-12-01T00:00:00Z")],
      creators: [
        rail("d", 60, "2026-12-04T00:00:00Z"),
        rail("e", 0, "2026-12-06T00:00:00Z"),
      ],
    };
    expect(serverShorts(rails).map((c) => c.id)).toEqual(["d", "c", "a"]);
    expect(serverShorts(rails).every((c) => c.server)).toBe(true);
  });
});

describe("mergeShorts", () => {
  it("merges newest first and counts a repeat once, as the server's", () => {
    const merged = mergeShorts(
      [
        corto("x", "2026-12-01T00:00:00Z", true),
        corto("y", "2026-12-03T00:00:00Z", true),
      ],
      [corto("z", "2026-12-04T00:00:00Z"), corto("x", "2026-12-01T00:00:00Z")],
    );
    expect(merged.map((c) => c.id)).toEqual(["z", "y", "x"]);
    expect(merged.find((c) => c.id === "x")?.server).toBe(true);
  });

  it("caps the feed", () => {
    const many = Array.from({ length: SHORTS_CAP + 10 }, (_, i) =>
      corto(`v${i}`, new Date(2026, 0, 1 + i).toISOString()),
    );
    expect(mergeShorts(many)).toHaveLength(SHORTS_CAP);
  });
});

describe("recentFollowIds", () => {
  it("takes the 10 most recently followed, once each", () => {
    const follows = Array.from({ length: 14 }, (_, i) => ({
      channelId: `c${i}`,
      createdAt: new Date(2026, 0, 1 + i).toISOString(),
    }));
    const ids = recentFollowIds([
      ...follows,
      { channelId: "c13", createdAt: "2026-01-01T00:00:00Z" },
    ]);
    expect(ids).toHaveLength(10);
    expect(ids[0]).toBe("c13");
    expect(ids[9]).toBe("c4");
  });
});

describe("stepping", () => {
  const list = ["a", "b", "c"].map((id) => corto(id, "2026-12-01T00:00:00Z"));

  it("stops at both ends", () => {
    expect(stepIndex(0, -1, 3)).toBe(0);
    expect(stepIndex(2, 1, 3)).toBe(2);
    expect(stepIndex(0, 1, 3)).toBe(1);
    expect(stepIndex(0, 1, 0)).toBe(0);
  });

  it("finds the open corto and falls back to the first", () => {
    expect(indexOfCorto(list, "c")).toBe(2);
    expect(indexOfCorto(list, "zzz")).toBe(0);
    expect(indexOfCorto(list, null)).toBe(0);
  });

  it("lists the next four", () => {
    const long = Array.from({ length: 8 }, (_, i) =>
      corto(`v${i}`, "2026-12-01T00:00:00Z"),
    );
    expect(upNext(long, 1).map((c) => c.id)).toEqual(["v2", "v3", "v4", "v5"]);
    expect(upNext(long, 7)).toEqual([]);
  });

  it("maps keys and throttles the wheel", () => {
    expect(keyDelta("ArrowDown")).toBe(1);
    expect(keyDelta("PageUp")).toBe(-1);
    expect(keyDelta("a")).toBe(0);
    expect(wheelAllowed(null, 100)).toBe(true);
    expect(wheelAllowed(1000, 1399)).toBe(false);
    expect(wheelAllowed(1000, 1400)).toBe(true);
  });

  it("reads src with all as the default", () => {
    expect(parseSource("server")).toBe("server");
    expect(parseSource("following")).toBe("following");
    expect(parseSource("nope")).toBe("all");
    expect(parseSource(null)).toBe("all");
  });
});

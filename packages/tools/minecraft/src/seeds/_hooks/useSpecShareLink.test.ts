import { afterEach, describe, expect, it, vi } from "vitest";
import { configureToolHost, type ToolHost } from "@boffmedia/tool-kit";
import { buildShareUrl } from "./useSpecShareLink";

afterEach(() => vi.unstubAllGlobals());

describe("buildShareUrl", () => {
  it("keeps the spec payload byte-identical", () => {
    vi.stubGlobal("window", { location: { origin: "https://boffmedia.es", href: "https://boffmedia.es/x" } });
    const payload = "eJxrYJ-_Ab+CdEY=";
    expect(new URL(buildShareUrl(payload)).searchParams.get("spec")).toBe(payload);
  });

  it("uses the configured public origin, never the webview address", () => {
    vi.stubGlobal("window", { location: { origin: "http://tauri.localhost", href: "http://localhost:1420/app" } });
    configureToolHost({ siteUrl: (p: string) => `https://boffmedia.es${p}` } as unknown as ToolHost);
    const url = buildShareUrl("abc");
    expect(url).toBe("https://boffmedia.es/minecraft/seeds?spec=abc");
    expect(url).not.toMatch(/tauri|localhost:1420/);
  });
});

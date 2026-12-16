import { describe, expect, it } from "vitest";
import type { ChatVM } from "../_types/view";
import { isGovernmentSpeaker, isMegafonia, parseAnnouncement } from "./megafonia";

describe("isMegafonia", () => {
  it("needs type 0 and the megafonia key", () => {
    expect(isMegafonia({ type: 0, description: "megafonia" } as ChatVM)).toBe(true);
    expect(isMegafonia({ type: 0, description: "" } as ChatVM)).toBe(false);
    expect(isMegafonia({ type: 3, description: "megafonia" } as ChatVM)).toBe(false);
    expect(isMegafonia(null)).toBe(false);
  });
});

describe("parseAnnouncement", () => {
  it("reads speaker and text", () => {
    expect(parseAnnouncement(JSON.stringify({ speaker: "Gobierno de Teras", text: "  Mañana hay evento " }))).toEqual({ speaker: "Gobierno de Teras", text: "Mañana hay evento" });
  });
  it("falls back safely", () => {
    expect(parseAnnouncement("{not json")).toEqual({ speaker: "", text: "" });
    expect(parseAnnouncement("Aviso suelto")).toEqual({ speaker: "", text: "Aviso suelto" });
    expect(parseAnnouncement(JSON.stringify({ speaker: 4 }))).toEqual({ speaker: "", text: "" });
    expect(parseAnnouncement("null")).toEqual({ speaker: "", text: "" });
  });
});

describe("isGovernmentSpeaker", () => {
  it("treats Gobierno and empty as the default heading", () => {
    expect(isGovernmentSpeaker("")).toBe(true);
    expect(isGovernmentSpeaker("Gobierno de Teras")).toBe(true);
    expect(isGovernmentSpeaker("Alcalde Pepe")).toBe(false);
  });
});

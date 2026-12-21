import { describe, expect, it } from "vitest";
import { applyPackJobProgress, isPackJobCancelled } from "./usePackJob";

const running = { job: "mrpack" as const, done: 0, total: 0, file: "" };

describe("applyPackJobProgress", () => {
  it("takes the counters of its own pack and job", () => {
    const next = applyPackJobProgress(running, "a", {
      slug: "a", job: "mrpack", done: 3, total: 10, file: "mods/x.jar",
    });
    expect(next).toEqual({ job: "mrpack", done: 3, total: 10, file: "mods/x.jar" });
  });

  it("ignores another pack, another job kind, and ticks after the job ended", () => {
    const e = { slug: "a", job: "mrpack" as const, done: 3, total: 10, file: "f" };
    expect(applyPackJobProgress(running, "b", e)).toBe(running);
    expect(applyPackJobProgress(running, "a", { ...e, job: "duplicate" })).toBe(running);
    expect(applyPackJobProgress(null, "a", e)).toBeNull();
  });
});

describe("isPackJobCancelled", () => {
  it("recognises both cancel messages and nothing else", () => {
    expect(isPackJobCancelled({ message: "Exportación cancelada." })).toBe(true);
    expect(isPackJobCancelled({ message: "Copia cancelada." })).toBe(true);
    expect(isPackJobCancelled({ message: "No se pudo exportar" })).toBe(false);
    expect(isPackJobCancelled(null)).toBe(false);
  });
});

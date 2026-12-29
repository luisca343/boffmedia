// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useLimitlessUsage } from "./useLimitlessUsage";
import { useLimitlessTournaments } from "./useLimitlessTournaments";
import { VgcMetaService } from "../../service";

vi.mock("../../service", () => ({
  VgcMetaService: { getLimitlessUsage: vi.fn(), getLimitlessTournaments: vi.fn() },
}));
afterEach(cleanup);

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { resolve, promise };
}

it("keeps the selected tournament when an older response arrives last", async () => {
  const first = deferred<any>(), second = deferred<any>();
  vi.mocked(VgcMetaService.getLimitlessUsage).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
  const hook = renderHook((id: number) => useLimitlessUsage(id, "A"), { initialProps: 1 });
  hook.rerender(2);
  await act(async () => second.resolve({ data: [{ speciesId: "second" }] }));
  await act(async () => first.resolve({ data: [{ speciesId: "first" }] }));
  expect([...hook.result.current.entriesMap.keys()]).toEqual(["second"]);
});

it("clears the tournament list before selecting the next regulation", async () => {
  const first = deferred<any>(), second = deferred<any>();
  vi.mocked(VgcMetaService.getLimitlessTournaments).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
  const hook = renderHook((id: string) => useLimitlessTournaments(id), { initialProps: "A" });
  await act(async () => first.resolve({ data: [{ id: 11 }] }));
  expect(hook.result.current.tournaments).toHaveLength(1);
  hook.rerender("B");
  expect(hook.result.current.tournaments).toEqual([]);
  await act(async () => second.resolve({ data: [{ id: 22 }] }));
  expect(hook.result.current.tournaments[0].id).toBe(22);
});

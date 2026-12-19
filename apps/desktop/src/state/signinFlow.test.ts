import { createCancelToken, raceCancel } from "./signinFlow";

describe("raceCancel", () => {
  it("resolves with the value when the token is not cancelled", async () => {
    const token = createCancelToken();
    const out = await raceCancel(Promise.resolve(42), token);
    expect(out).toEqual({ cancelled: false, value: 42 });
  });

  it("resolves cancelled when the cancel fires before the work finishes", async () => {
    const token = createCancelToken();
    const work = new Promise<number>(() => {});
    const raced = raceCancel(work, token);
    token.cancel();
    expect(await raced).toEqual({ cancelled: true });
  });

  it("treats a second cancel as a no-op", async () => {
    const token = createCancelToken();
    token.cancel();
    expect(() => token.cancel()).not.toThrow();
    expect(token.isCancelled()).toBe(true);
    expect(await raceCancel(new Promise<number>(() => {}), token)).toEqual({
      cancelled: true,
    });
  });

  it("still rejects when the work fails and nobody cancelled", async () => {
    const token = createCancelToken();
    await expect(raceCancel(Promise.reject(new Error("boom")), token)).rejects.toThrow("boom");
  });
});

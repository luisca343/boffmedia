/**
 * Small in-memory cache: fixed TTL per call, at most `maxKeys` entries (oldest
 * inserted goes first), concurrent loads of one key share a single promise, and
 * when the loader fails an expired value is still served for `staleMs`.
 */
export class TtlCache<T> {
  private readonly entries = new Map<string, { value: T; storedAt: number }>();
  private readonly inflight = new Map<string, Promise<T>>();

  constructor(
    private readonly maxKeys: number,
    private readonly staleMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  get size(): number {
    return this.entries.size;
  }

  /** Fresh value or undefined. */
  peek(key: string, ttlMs: number): T | undefined {
    const hit = this.entries.get(key);
    return hit && this.now() - hit.storedAt < ttlMs ? hit.value : undefined;
  }

  async getOrLoad(
    key: string,
    ttlMs: number,
    load: () => Promise<T>,
  ): Promise<T> {
    const fresh = this.peek(key, ttlMs);
    if (fresh !== undefined) return fresh;
    const running = this.inflight.get(key);
    if (running) return running;

    const promise = (async () => {
      try {
        const value = await load();
        this.set(key, value);
        return value;
      } catch (error) {
        const stale = this.entries.get(key);
        if (stale && this.now() - stale.storedAt < ttlMs + this.staleMs) {
          return stale.value;
        }
        throw error;
      } finally {
        this.inflight.delete(key);
      }
    })();
    this.inflight.set(key, promise);
    return promise;
  }

  set(key: string, value: T): void {
    this.entries.delete(key);
    this.entries.set(key, { value, storedAt: this.now() });
    while (this.entries.size > this.maxKeys) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }

  delete(key: string): void {
    this.entries.delete(key);
  }

  clear(): void {
    this.entries.clear();
  }
}

// Keep the number of SQL operations bounded even when requests arrive too
// far apart to coalesce. A slot transfers directly to the oldest waiter.
export class WorkSlots {
  private readonly waiting: (() => void)[] = [];
  constructor(private free: number) {}
  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.free > 0) this.free--;
    else await new Promise<void>((resume) => this.waiting.push(resume));
    try {
      return await task();
    } finally {
      const resume = this.waiting.shift();
      if (resume) resume();
      else this.free++;
    }
  }
}

// Only leaf queries use these slots. No batch waits on a nested batch.
const batchSlots = new WorkSlots(12);

// Group overlapping calls only. Detach the queue BEFORE issuing SQL so a
// request arriving after a mutation can never reuse an old in-flight read.
export class RequestBatch<K, V> {
  private pending: {
    key: K;
    resolve: (v: V) => void;
    reject: (e: unknown) => void;
  }[] = [];
  private timer?: ReturnType<typeof setTimeout>;
  constructor(
    private readonly query: (keys: K[]) => Promise<V[]>,
    private readonly capacity = 64,
    private readonly slots = batchSlots,
    private readonly burstWindowMs = 0,
  ) {}
  get(key: K): Promise<V> {
    return new Promise((resolve, reject) => {
      this.pending.push({ key, resolve, reject });
      if (this.pending.length === 1)
        this.timer = setTimeout(() => void this.flush(), 10);
      // A sustained wave can span multiple event-loop turns. Extend the
      // initial window once, only when eight calls have already overlapped.
      // Full batches still leave immediately, including during the extension.
      if (this.pending.length === this.capacity) void this.flush();
      else if (this.burstWindowMs && this.pending.length === 8) {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => void this.flush(), this.burstWindowMs);
      }
    });
  }
  private async flush() {
    clearTimeout(this.timer);
    const items = this.pending;
    this.pending = [];
    try {
      const values = await this.slots.run(() =>
        this.query(items.map((i) => i.key)),
      );
      if (values.length !== items.length)
        throw new Error('Incomplete read batch');
      items.forEach((item, i) => item.resolve(values[i]));
    } catch (error) {
      items.forEach((item) => item.reject(error));
    }
  }
}

export { RequestBatch as ReadBatch };

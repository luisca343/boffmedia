import { WorkSlots } from '@api/_utils/read-batch';

const entrySlots = new WorkSlots(4);
// One in-flight write per tournament and operation. Concurrent arrivals
// can join until the tournament lock is acquired. Freeze before validation
// so later submissions cannot change the inputs of an in-progress write.
const capacity = 512;
export class EntryBatch<Input, Output> {
  private readonly wake = new Map<number, () => void>();
  private readonly queues = new Map<
    number,
    {
      input: Input;
      resolve: (value: Output) => void;
      reject: (error: unknown) => void;
    }[]
  >();
  constructor(
    private readonly apply: (
      id: number,
      items: Input[],
      collect: () => void,
    ) => Promise<(Output | Error)[]>,
    private readonly burstWindow = 0,
  ) {}

  submit(id: number, input: Input): Promise<Output> {
    return new Promise((resolve, reject) => {
      const queue = this.queues.get(id);
      const item = { input, resolve, reject };
      if (queue) {
        queue.push(item);
        if (queue.length === capacity / 4) this.wake.get(id)?.();
        return;
      }
      this.queues.set(id, [item]);
      void this.drain(id);
    });
  }

  private async drain(id: number) {
    const queue = this.queues.get(id)!;
    // Give a dense burst a bounded head start before opening a transaction.
    // No DB slot or row lock is held during this window.
    if (this.burstWindow) {
      await new Promise((resolve) => setTimeout(resolve, 8));
      if (queue.length >= 8 && queue.length < capacity / 4) {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, this.burstWindow);
          this.wake.set(id, () => {
            clearTimeout(timer);
            resolve();
          });
        });
        this.wake.delete(id);
      }
    }
    while (queue.length) {
      const batch = queue.splice(0, capacity);
      const inputs = batch.map((item) => item.input);
      let frozen = false;
      const collect = () => {
        if (frozen) return;
        frozen = true;
        const arrivals = queue.splice(0, capacity - batch.length);
        batch.push(...arrivals);
        inputs.push(...arrivals.map((item) => item.input));
      };
      try {
        const results = await entrySlots.run(() =>
          this.apply(id, inputs, collect),
        );
        if (results.length !== batch.length)
          throw new Error('Missing tournament write result');
        results.forEach((value, i) =>
          value instanceof Error
            ? batch[i].reject(value)
            : batch[i].resolve(value),
        );
      } catch (error) {
        batch.forEach((item) => item.reject(error));
      }
    }
    this.queues.delete(id);
  }
}

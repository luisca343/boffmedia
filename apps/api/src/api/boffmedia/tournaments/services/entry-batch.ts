import { WorkSlots } from '@api/_utils/read-batch';

const entrySlots = new WorkSlots(4);
// One in-flight write per tournament and operation. Concurrent arrivals
// form the next batch; the database row lock still coordinates all instances.
export class EntryBatch<Input, Output> {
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
    ) => Promise<(Output | Error)[]>,
  ) {}

  submit(id: number, input: Input): Promise<Output> {
    return new Promise((resolve, reject) => {
      const queue = this.queues.get(id);
      const item = { input, resolve, reject };
      if (queue) {
        queue.push(item);
        return;
      }
      this.queues.set(id, [item]);
      void this.drain(id);
    });
  }

  private async drain(id: number) {
    const queue = this.queues.get(id)!;
    while (queue.length) {
      const batch = queue.splice(0, 128);
      try {
        const results = await entrySlots.run(() =>
          this.apply(
            id,
            batch.map((item) => item.input),
          ),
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

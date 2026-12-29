import { EntryBatch } from './entry-batch';

it('isolates tournaments and recovers after a failed transaction', async () => {
  const write = jest.fn(async (id: number, items: number[]) => {
    if (items[0] === 0) throw new Error('rollback');
    return items.map((value) => id * 100 + value);
  });
  const queue = new EntryBatch<number, number>(write);
  const failed = queue.submit(1, 0);
  const ok = Promise.all([
    queue.submit(1, 1),
    queue.submit(1, 2),
    queue.submit(2, 1),
  ]);
  await expect(failed).rejects.toThrow('rollback');
  await expect(ok).resolves.toEqual([101, 102, 201]);
  expect(write).toHaveBeenCalledWith(1, [1, 2], expect.any(Function));
});

it('collects up to 512 before validation, freezes once and preserves order', async () => {
  const batches: number[][] = [];
  const queue = new EntryBatch<number, number>(async (id, items, collect) => {
    await Promise.resolve();
    collect();
    batches.push([...items]);
    await Promise.resolve();
    collect();
    return items;
  });
  const ids = Array.from({ length: 530 }, (_, i) => i);
  const responses = ids.map((i) => queue.submit(7, i));
  await Promise.resolve();
  responses.push(queue.submit(7, 530));
  await expect(Promise.all(responses)).resolves.toEqual([...ids, 530]);
  expect(batches.map((b) => b.length)).toEqual([512, 19]);
});

it('does not absorb a late arrival once the transaction has read its inputs', async () => {
  const queue = new EntryBatch<number, number>(async (_, items, collect) => {
    collect();
    await Promise.resolve();
    collect();
    return items.map(() => items.length);
  });
  await expect(
    Promise.all([queue.submit(1, 1), queue.submit(1, 2)]),
  ).resolves.toEqual([1, 1]);
});

it('starts acquiring a lock halfway through a burst without borrowing the next player', async () => {
  jest.useFakeTimers();
  try {
    const apply = jest.fn(async (_id: number, inputs: number[]) => inputs);
    const queue = new EntryBatch<number, number>(apply, 140);
    const submit = (i: number) => queue.submit(7, i);
    const promises = Array.from({ length: 8 }, (_, i) => submit(i));
    await jest.advanceTimersByTimeAsync(8);
    expect(apply).not.toHaveBeenCalled();
    for (let i = 8; i < 513; i++) promises.push(submit(i));
    await jest.advanceTimersByTimeAsync(0);
    expect(apply.mock.calls.map(([, values]) => values.length)).toEqual([
      512, 1,
    ]);
    expect(await Promise.all(promises)).toEqual(
      Array.from({ length: 513 }, (_, i) => i),
    );
    expect(jest.getTimerCount()).toBe(0);
  } finally {
    jest.useRealTimers();
  }
});

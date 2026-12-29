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
  expect(write).toHaveBeenCalledWith(1, [1, 2]);
});

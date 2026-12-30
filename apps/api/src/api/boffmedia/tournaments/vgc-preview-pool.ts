import { Worker } from 'node:worker_threads';
import { availableParallelism } from 'node:os';

type Reviews = (string[] | null)[];
// One bounded pool per API process. No team data is cached. When saturated
// or unavailable, callers retain their normal inline review after COMMIT.
const workers = new Set<Worker>();
const idle = new Set<Worker>();
const size = Math.min(4, Math.max(1, availableParallelism() - 1));
let expiry: NodeJS.Timeout | undefined;

export function stopPreviews() {
  clearTimeout(expiry);
  for (const worker of workers) void worker.terminate();
  workers.clear();
  idle.clear();
}

export function preparePreviews() {
  clearTimeout(expiry);
  expiry = setTimeout(stopPreviews, 180000).unref();
  while (workers.size < size) {
    try {
      const worker = new Worker(require.resolve('./vgc-preview.worker'));
      workers.add(worker);
      idle.add(worker);
      const remove = () => {
        workers.delete(worker);
        idle.delete(worker);
      };
      worker.once('error', remove);
      worker.once('exit', remove);
      worker.unref();
    } catch {
      break;
    }
  }
}

export function reviewBatch(
  format: string,
  sheets: (string | null)[],
): Promise<Reviews | null> | undefined {
  if (sheets.length < 32) return;
  preparePreviews();
  const free = [...idle];
  if (!free.length) return;
  const jobs = free.map((worker, i) => {
    idle.delete(worker);
    const start = Math.floor((sheets.length * i) / free.length);
    const end = Math.floor((sheets.length * (i + 1)) / free.length);
    return new Promise<Reviews | null>((resolve) => {
      const fail = () => {
        worker.off('message', done);
        clearTimeout(timer);
        void worker.terminate();
        resolve(null);
      };
      const done = (results: Reviews) => {
        clearTimeout(timer);
        worker.off('exit', fail);
        if (workers.has(worker)) idle.add(worker);
        resolve(results.length === end - start ? results : null);
      };
      const timer = setTimeout(fail, 5000).unref();
      worker.once('exit', fail);
      worker.once('message', done);
      try {
        worker.postMessage({ format, sheets: sheets.slice(start, end) });
      } catch {
        fail();
      }
    });
  });
  return Promise.all(jobs).then((parts) =>
    parts.includes(null) ? null : parts.flat(),
  );
}

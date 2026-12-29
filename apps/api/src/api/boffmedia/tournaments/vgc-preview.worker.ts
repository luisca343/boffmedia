import { parentPort } from 'node:worker_threads';
import { previewVgc } from './teamsheet-validation';

parentPort!.on(
  'message',
  ({ format, sheets }: { format: string; sheets: (string | null)[] }) => {
    parentPort!.postMessage(
      sheets.map((sheet) => {
        if (!sheet) return null;
        try {
          return previewVgc(format, JSON.parse(sheet)).problems;
        } catch {
          return null;
        }
      }),
    );
  },
);

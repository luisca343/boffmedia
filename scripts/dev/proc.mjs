// Process and port helpers for the dev launcher.
import { execFile, spawnSync } from 'node:child_process';
import net from 'node:net';

const isWin = process.platform === 'win32';

/** Resolves true when something accepts connections on host:port. */
export function canConnect(port, host = '127.0.0.1', timeoutMs = 1000) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const done = (ok) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}

/** True if a fresh server can bind the port (on every interface, like Next and Nest do). */
export function isPortFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => server.close(() => resolve(true)));
    server.listen(port);
  });
}

/** `{ pid, name }` of the process listening on a port, or null. */
export function portOwner(port) {
  try {
    if (isWin) {
      const out = spawnSync('netstat', ['-ano', '-p', 'TCP'], { encoding: 'utf8' }).stdout ?? '';
      const row = out
        .split(/\r?\n/)
        .map((l) => l.trim().split(/\s+/))
        .find((cols) => cols[3] === 'LISTENING' && cols[1]?.endsWith(`:${port}`));
      if (!row) return null;
      const pid = Number(row[4]);
      const task = spawnSync('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], {
        encoding: 'utf8',
      }).stdout;
      const name = task?.split(',')[0]?.replace(/"/g, '').trim() || 'unknown';
      return { pid, name };
    }
    const pid = Number(
      spawnSync('lsof', ['-ti', `tcp:${port}`, '-sTCP:LISTEN'], { encoding: 'utf8' }).stdout.split('\n')[0],
    );
    if (!pid) return null;
    const name = spawnSync('ps', ['-o', 'comm=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trim();
    return { pid, name };
  } catch {
    return null;
  }
}

/**
 * Kills a process and everything it spawned. Next's dev server runs its
 * server in a child process, so killing only the top PID leaves the port held
 * by an orphan — the classic "port 3000 already in use" on the next start.
 */
export function killTree(pid) {
  return new Promise((resolve) => {
    if (!pid) return resolve();
    if (isWin) {
      execFile('taskkill', ['/PID', String(pid), '/T', '/F'], () => resolve());
    } else {
      try {
        process.kill(-pid, 'SIGTERM');
      } catch {
        try {
          process.kill(pid, 'SIGTERM');
        } catch {
          /* already gone */
        }
      }
      resolve();
    }
  });
}

/** Splits a stream into lines, keeping a partial last line until it completes. */
export function onLines(stream, cb) {
  let buf = '';
  stream.setEncoding('utf8');
  stream.on('data', (chunk) => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      cb(buf.slice(0, i).replace(/\r$/, ''));
      buf = buf.slice(i + 1);
    }
  });
  stream.on('end', () => {
    if (buf) cb(buf);
    buf = '';
  });
}

/** `{ branch, sha, dirty }` of the checkout, or nulls outside git. */
export function gitInfo(cwd) {
  const git = (...args) => {
    const r = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
    return r.status === 0 ? r.stdout.trim() : null;
  };
  const sha = git('rev-parse', 'HEAD');
  return {
    branch: git('rev-parse', '--abbrev-ref', 'HEAD'),
    sha,
    short: sha?.slice(0, 7) ?? null,
    dirty: Boolean(git('status', '--porcelain', '--untracked-files=no')),
  };
}

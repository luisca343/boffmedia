import { spawn } from 'node:child_process';
import { createServer } from 'node:net';

// Development only. Connect to loopback inside the selected container, even after a restart.
export async function startWingullTunnel(env, signal) {
  const id = env.DEV_WINGULL_CONTAINER;
  const host = env.DEV_DB_SSH_HOST;
  if (!id) return;
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) ||
      !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(host ?? '') ||
      env.WINGULL_API !== 'http://127.0.0.1:14370' || !env.WINGULL_API_TOKEN ||
      env.DB_NAME !== 'bofftest') throw new Error('Invalid Wingull development tunnel configuration');
  signal.throwIfAborted();
  const sockets = new Set();
  const server = createServer(socket => {
    sockets.add(socket);
    socket.setTimeout(30000, () => socket.destroy());
    const command = "docker exec -i " + id +
      " bash -c 'exec 3<>/dev/tcp/127.0.0.1/34370 || exit 1; exec 4<&0; cat <&4 >&3 & writer=$!; cat <&3; kill $writer 2>/dev/null || true'";
    const child = spawn('ssh', ['-T', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes',
      '-o', 'ConnectTimeout=5', host, command], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    const close = () => socket.destroy();
    child.on('error', close);
    child.stdin.on('error', close);
    child.stdout.on('error', close);
    socket.on('error', close);
    socket.once('close', () => {
      sockets.delete(socket);
      child.kill();
    });
    socket.pipe(child.stdin);
    child.stdout.pipe(socket);
  });
  server.maxConnections = 12;
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(14370, '127.0.0.1', resolve);
  });
  const stop = () => {
    server.close();
    for (const socket of sockets) socket.destroy();
  };
  if (signal.aborted) stop();
  else signal.addEventListener('abort', stop, { once: true });
}

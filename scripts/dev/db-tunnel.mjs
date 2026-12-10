import { spawn } from 'node:child_process';
import net from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { canConnect, onLines, portOwner } from './proc.mjs';

const loopback = '127.0.0.1';

function receivesMariaDbGreeting(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: loopback, port });
    let head = Buffer.alloc(0);
    function done(ready) {
      socket.destroy();
      resolve(ready);
    }
    socket.setTimeout(800, () => done(false));
    socket.once('error', () => done(false));
    socket.once('close', () => done(false));
    socket.on('data', (data) => {
      head = Buffer.concat([head, data.subarray(0, 5 - head.length)]);
      // MySQL packet header, sequence zero, then the server protocol version.
      if (head.length === 5) done(head[3] === 0 && head[4] === 10);
    });
  });
}

export async function startMariaDbTunnel({ sshHost, host, port, signal, onDisconnect }) {
  if (host !== loopback || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DEV_DB_SSH_HOST requires DB_HOST=127.0.0.1 and a valid DB_PORT');
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(sshHost)) {
    throw new Error('DEV_DB_SSH_HOST must be an SSH host alias');
  }
  signal.throwIfAborted();

  if (await canConnect(port, loopback, 800)) {
    const owner = portOwner(port);
    if (/^ssh(?:\.exe)?$/i.test(owner?.name ?? '') && await receivesMariaDbGreeting(port)) {
      return 'reused';
    }
    throw new Error('Database tunnel port ' + port + ' is already in use');
  }
  signal.throwIfAborted();

  const ssh = spawn('ssh', [
    '-NT',
    '-o', 'BatchMode=yes',
    '-o', 'StrictHostKeyChecking=yes',
    '-o', 'UpdateHostKeys=no',
    '-o', 'ExitOnForwardFailure=yes',
    '-o', 'ConnectTimeout=8',
    '-o', 'ServerAliveInterval=30',
    '-o', 'ServerAliveCountMax=3',
    '-L', loopback + ':' + port + ':' + loopback + ':3306',
    sshHost,
  ], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });

  const stop = () => ssh.kill();
  signal.addEventListener('abort', stop, { once: true });
  let ready = false;
  let failure;
  let lastMessage;
  onLines(ssh.stderr, (line) => { if (line.trim()) lastMessage = line.trim(); });
  ssh.once('error', (err) => { failure = err.code ?? 'could not start ssh'; });
  ssh.once('exit', (code, exitSignal) => {
    failure = 'ssh exited (' + (code ?? exitSignal) + ')';
    if (ready && !signal.aborted) onDisconnect();
  });
  ssh.once('close', () => signal.removeEventListener('abort', stop));

  const deadline = Date.now() + 12000;
  while (!failure && !signal.aborted && Date.now() < deadline) {
    if (await receivesMariaDbGreeting(port) && !failure && !signal.aborted) {
      // The port can change owners between probing it and starting SSH.
      if (portOwner(port)?.pid === ssh.pid) {
        ready = true;
        return 'started';
      }
    }
    await delay(150);
  }
  stop();
  signal.throwIfAborted();
  throw new Error(lastMessage ?? failure ?? 'MariaDB did not respond through the SSH tunnel');
}

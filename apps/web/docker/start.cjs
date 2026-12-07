// Entry point of the production web image: a boot report around Next's
// standalone server (apps/web/server.js), which says only "Ready" and nothing
// about which build is running.
//
// Plain text, like the rest of this container's output (Next does not log
// JSON). The framed summary appears only on a real terminal (`docker run -it`);
// detached containers get one start line and one ready line.
'use strict';

const net = require('net');

const port = Number(process.env.PORT) || 3000;
const commit = (process.env.BOFFMEDIA_COMMIT || 'unknown').slice(0, 12);
const image = process.env.BOFFMEDIA_IMAGE_TAG || 'local';
const started = Date.now();

const info = `commit ${commit} · image ${image} · node ${process.versions.node} · pid ${process.pid}`;
console.log(`[boot] boffmedia-web starting · ${info}`);

function ready() {
  const ms = Date.now() - started;
  const rss = Math.round(process.memoryUsage().rss / 1e6);
  console.log(`[boot] boffmedia-web ready in ${(ms / 1000).toFixed(1)}s · :${port} · ${rss} MB rss`);
  if (process.stdout.isTTY) {
    const rows = [
      `BOFFMEDIA WEB  ·  ${commit}  ·  ${image}`,
      '',
      `ready in   ${(ms / 1000).toFixed(1)}s`,
      `listening  :${port}`,
      `runtime    node ${process.versions.node}  ·  pid ${process.pid}  ·  ${rss} MB rss`,
    ];
    const width = Math.max(...rows.map((r) => r.length));
    process.stdout.write(
      `\n╭${'─'.repeat(width + 2)}╮\n` +
        rows.map((r) => `│ ${r.padEnd(width)} │`).join('\n') +
        `\n╰${'─'.repeat(width + 2)}╯\n\n`,
    );
  }
}

// Readiness by port: the server binds when it can answer, whatever it logs.
const poll = setInterval(() => {
  const socket = net.connect(port, '127.0.0.1');
  socket.once('connect', () => {
    socket.destroy();
    clearInterval(poll);
    ready();
  });
  socket.once('error', () => socket.destroy());
}, 200);
poll.unref();

require('../server.js');

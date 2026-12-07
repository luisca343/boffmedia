// A managed child process for the launchers (dev.mjs, prod-local.mjs). Tracks
// boot time, ready state and crashes; knows nothing about how its command line
// is built — `start()` returns a spec, or null after reporting why it cannot.
//
// spec: { command?, args, cwd?, env?, onLine(line), onStop?() }
//   command defaults to this Node binary. onStop runs after the process tree is
//   killed (prod-local uses it to `docker stop` the container, which killing
//   the `docker run` client does not do).
import { spawn } from 'node:child_process';
import { c, seconds } from './ui.mjs';
import { canConnect, killTree, onLines } from './proc.mjs';

export class App {
  /**
   * @param {object} o
   * @param {string} o.name        tag used for output ('api' | 'web')
   * @param {number} o.port        readiness is proven by this port accepting connections
   * @param {RegExp} o.readyPattern  or by a line matching this, whichever comes first
   * @param {() => Promise<object|null>} o.start
   * @param {(name: string, line: string) => void} o.out
   * @param {() => void} o.onReady
   * @param {string} o.restartKey  shown in hints
   * @param {boolean} [o.autoRestart=true]  restart after a crash that follows a healthy boot
   * @param {string} [o.silentBootHint]  shown while booting with no output yet
   */
  constructor(o) {
    Object.assign(this, { autoRestart: true, ...o });
    this.child = null;
    this.spec = null;
    this.state = 'stopped'; // stopped | booting | ready | crashed
    this.stopping = false;
    this.crashes = [];
    this.lastLine = '';
  }

  async run(reason) {
    await this.stop();
    const spec = await this.start();
    if (!spec) return;
    this.spec = spec;
    this.stopping = false;
    this.state = 'booting';
    this.bootedAt = Date.now();
    this.lastLine = '';
    if (reason) this.out(this.name, c.dim(reason));
    const child = spawn(spec.command ?? process.execPath, spec.args, {
      cwd: spec.cwd,
      env: { ...process.env, FORCE_COLOR: '1', ...spec.env },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    this.child = child;
    const handle = (line) => {
      if (this.child !== child) return;
      if (this.state === 'booting' && this.readyPattern.test(line)) this.markReady();
      spec.onLine(line);
    };
    onLines(child.stdout, handle);
    onLines(child.stderr, handle);
    child.on('error', (err) => this.out(this.name, c.red(`could not start: ${err.message}`)));
    child.on('exit', (code, signal) => {
      if (this.child !== child) return;
      this.child = null;
      if (this.stopping) return;
      this.onCrash(code ?? signal);
    });
    this.watchBoot(child);
  }

  markReady() {
    if (this.state !== 'booting') return;
    this.state = 'ready';
    this.readyMs = Date.now() - this.bootedAt;
    this.out(this.name, `${c.green('●')} ${c.bold('ready')} in ${c.bold(seconds(this.readyMs))}  ${c.cyan(`http://localhost:${this.port}`)}`);
    this.onReady();
  }

  // Readiness by port as well as by log line: a log line can be reworded or
  // swallowed by a transport, a listening port cannot.
  async watchBoot(child) {
    let warnedAt = 0;
    while (this.child === child && this.state === 'booting') {
      await new Promise((r) => setTimeout(r, 400));
      if (this.child !== child || this.state !== 'booting') return;
      if (await canConnect(this.port, '127.0.0.1', 300)) {
        this.markReady();
        return;
      }
      const elapsed = Date.now() - this.bootedAt;
      if (elapsed - warnedAt >= 30_000) {
        warnedAt = elapsed;
        const last = this.lastLine
          ? `last output: ${c.italic(this.lastLine.slice(0, 90))}`
          : (this.silentBootHint ?? 'no output yet');
        this.out(this.name, c.yellow(`… still booting after ${seconds(elapsed)} — ${last}`));
        if (elapsed >= 180_000) this.out(this.name, c.yellow(`  looks stalled. Press ${c.bold(this.restartKey)} to restart it.`));
      }
    }
  }

  onCrash(code) {
    const wasReady = this.state === 'ready';
    this.state = 'crashed';
    const now = Date.now();
    this.crashes = this.crashes.filter((t) => now - t < 60_000);
    this.crashes.push(now);
    this.out(this.name, c.red(`✖ exited (${code})${wasReady ? '' : ' before it was ready'}`));
    // A crash after a healthy boot is usually transient → restart it. A crash
    // DURING boot is usually config or code → restarting only loops the same
    // error; wait for a fix or a key instead.
    if (this.autoRestart && wasReady && this.crashes.length <= 3) {
      this.out(this.name, c.dim('restarting in 1s…'));
      setTimeout(() => this.state === 'crashed' && this.run(), 1000);
    } else {
      this.out(this.name, c.yellow(`not restarting automatically — fix the error above, then press ${c.bold(this.restartKey)}`));
    }
  }

  async stop() {
    const spec = this.spec;
    const pid = this.child?.pid;
    if (!pid && !spec?.onStop) return;
    this.stopping = true;
    this.child = null;
    this.state = 'stopped';
    if (pid) await killTree(pid);
    await spec?.onStop?.();
  }
}

import { spawn } from 'node:child_process';
import { Duplex } from 'node:stream';
import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { drizzle, MySql2Database } from 'drizzle-orm/mysql2';
import { sql, SQL } from 'drizzle-orm';
import { createPool, Pool } from 'mysql2/promise';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { instrumentPool } from '@/_utils/metrics/db-metrics';

// Only the local monorepo launcher with its bofftest tunnel. Never start a
// subprocess for production, a direct database or a user-supplied request.
export function inboxAlias(env: NodeJS.ProcessEnv) {
  const alias = env.DEV_DB_SSH_HOST;
  return env.NODE_ENV === 'development' &&
    env.DEV_API_DIR &&
    env.DB_NAME === 'bofftest' &&
    env.DB_HOST === '127.0.0.1' &&
    alias &&
    /^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(alias)
    ? alias
    : undefined;
}

// A separate TCP transport per bulk reader prevents large result sets
// from holding up session checks and settlements on the main SSH socket.
// -W uses stdio only, with the same remote endpoint as scripts/dev/db-tunnel.
function channel(alias: string) {
  const ssh = spawn(
    'ssh',
    [
      '-T',
      '-o',
      'BatchMode=yes',
      '-o',
      'StrictHostKeyChecking=yes',
      '-o',
      'UpdateHostKeys=no',
      '-o',
      'ConnectTimeout=5',
      '-o',
      'ControlMaster=no',
      '-o',
      'ControlPath=none',
      '-o',
      'ServerAliveInterval=30',
      '-o',
      'ServerAliveCountMax=3',
      '-W',
      '127.0.0.1:3306',
      alias,
    ],
    { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] },
  );
  const stream = Duplex.from({ readable: ssh.stdout, writable: ssh.stdin });
  ssh.once('error', (err) => stream.destroy(err));
  stream.once('close', () => ssh.kill());
  return stream;
}

@Injectable()
export class DevInboxReader implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DevInboxReader.name);
  private pool?: Pool;
  private reader?: MySql2Database;
  constructor(@Inject(DRIZZLE) private readonly primary: MySql2Database) {}

  async onModuleInit() {
    const alias = inboxAlias(process.env);
    if (!alias) return;
    const pool = createPool({
      host: '127.0.0.1',
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: 'bofftest',
      stream: () => channel(alias),
      connectionLimit: 4,
      queueLimit: 4,
      connectTimeout: 8000,
    });
    this.pool = pool;
    try {
      // Warm the four slots before accepting HTTP traffic and check that the
      // developer's existing forward points at the same database.
      const identity = sql`select database() as db, @@server_id as sid, @@hostname as host`;
      const reader = drizzle(pool);
      const [[expected], ...checks] = await Promise.all([
        this.primary.execute(identity),
        ...Array.from({ length: 4 }, () => reader.execute(identity)),
      ]);
      if (
        checks.some(
          ([rows]) => JSON.stringify(rows) !== JSON.stringify(expected),
        )
      )
        throw new Error('Inbox tunnel mismatch');
      instrumentPool(pool, {
        slowQueryMs: Number(process.env.SLOW_QUERY_MS ?? 500),
      });
      this.reader = reader;
      this.logger.log('Isolated dev inbox connections ready');
    } catch {
      this.logger.warn('Dev inbox connections unavailable, using primary pool');
      await this.onModuleDestroy();
    }
  }

  async read(query: SQL) {
    if (!this.reader) return this.primary.execute(query);
    try {
      return await this.reader.execute(query);
    } catch (error) {
      // Retry only this read-only inbox SELECT on a broken transport.
      const failure = (error as { cause?: unknown })?.cause ?? error;
      if (!(failure as { fatal?: boolean })?.fatal) throw error;
      this.logger.warn('Dev inbox connection lost, switching to primary pool');
      await this.onModuleDestroy();
      return this.primary.execute(query);
    }
  }

  async onModuleDestroy() {
    const pool = this.pool;
    this.reader = undefined;
    this.pool = undefined;
    await pool?.end();
  }
}

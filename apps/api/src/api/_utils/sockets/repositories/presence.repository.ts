import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { rotomUsers } from '@/_db/schema/SmartRotom';

@Injectable()
export class PresenceRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  /** Stamps `rotom_users.last_seen_at`; one UPDATE per last-socket close. */
  async touchLastSeen(uuid: string, at: Date = new Date()): Promise<void> {
    await this.db
      .update(rotomUsers)
      .set({ lastSeenAt: at })
      .where(eq(rotomUsers.uuid, uuid));
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  boffMediaToolAccess,
  type BoffMediaToolAccess,
  type ToolAccessState,
} from '@/_db/schema/BoffMedia';

/**
 * Override-only storage: a row exists only while a tool differs from its
 * catalog default. No business logic lives here.
 */
@Injectable()
export class ToolAccessRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  findAll(): Promise<BoffMediaToolAccess[]> {
    return this.db.select().from(boffMediaToolAccess);
  }

  async findOne(toolId: string): Promise<BoffMediaToolAccess | undefined> {
    const rows = await this.db
      .select()
      .from(boffMediaToolAccess)
      .where(eq(boffMediaToolAccess.toolId, toolId))
      .limit(1);
    return rows[0];
  }

  async upsert(
    toolId: string,
    state: ToolAccessState,
    userId: number | null,
  ): Promise<void> {
    await this.db
      .insert(boffMediaToolAccess)
      .values({ toolId, state, updatedByUserId: userId })
      .onDuplicateKeyUpdate({ set: { state, updatedByUserId: userId } });
  }

  async remove(toolId: string): Promise<void> {
    await this.db
      .delete(boffMediaToolAccess)
      .where(eq(boffMediaToolAccess.toolId, toolId));
  }
}

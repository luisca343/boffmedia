import { Inject, Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  rotomMediaSettings,
  type MediaSettings,
} from '@/_db/schema/SmartRotomMedia';

export type MediaSettingsPatch = Partial<Pick<MediaSettings, 'historyPaused'>>;

/** Storage for rotom_media_settings. A missing row means defaults. */
@Injectable()
export class MediaSettingsRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  async get(uuid: string): Promise<MediaSettings | undefined> {
    const rows = await this.db
      .select()
      .from(rotomMediaSettings)
      .where(eq(rotomMediaSettings.uuid, uuid))
      .limit(1);
    return rows[0];
  }

  /** Creates the row on first write; only the given fields change. */
  async upsert(uuid: string, patch: MediaSettingsPatch): Promise<void> {
    const set: MediaSettingsPatch | { uuid: ReturnType<typeof sql> } =
      Object.keys(patch).length > 0
        ? patch
        : { uuid: sql`${rotomMediaSettings.uuid}` };
    await this.db
      .insert(rotomMediaSettings)
      .values({ uuid, ...patch })
      .onDuplicateKeyUpdate({ set });
  }
}

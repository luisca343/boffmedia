import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  rotomMediaSources,
  type MediaSource,
  type NewMediaSource,
} from '@/_db/schema/SmartRotomMedia';

/** Storage for rotom_media_sources. No business logic. */
@Injectable()
export class MediaSourcesRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  list(): Promise<MediaSource[]> {
    return this.db
      .select()
      .from(rotomMediaSources)
      .orderBy(asc(rotomMediaSources.id));
  }

  listByProvider(provider: MediaSource['provider']): Promise<MediaSource[]> {
    return this.db
      .select()
      .from(rotomMediaSources)
      .where(eq(rotomMediaSources.provider, provider))
      .orderBy(asc(rotomMediaSources.id));
  }

  async findByExternal(
    provider: MediaSource['provider'],
    sourceType: MediaSource['sourceType'],
    externalId: string,
  ): Promise<MediaSource | undefined> {
    const rows = await this.db
      .select()
      .from(rotomMediaSources)
      .where(
        and(
          eq(rotomMediaSources.provider, provider),
          eq(rotomMediaSources.sourceType, sourceType),
          eq(rotomMediaSources.externalId, externalId),
        ),
      )
      .limit(1);
    return rows[0];
  }

  async insert(values: NewMediaSource): Promise<MediaSource> {
    const [header] = await this.db.insert(rotomMediaSources).values(values);
    const rows = await this.db
      .select()
      .from(rotomMediaSources)
      .where(eq(rotomMediaSources.id, header.insertId))
      .limit(1);
    return rows[0];
  }

  /** False when no row had that id. */
  async deleteById(id: number): Promise<boolean> {
    const [res] = await this.db
      .delete(rotomMediaSources)
      .where(eq(rotomMediaSources.id, id));
    return res.affectedRows > 0;
  }
}

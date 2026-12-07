import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, sql } from 'drizzle-orm';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  rotomMediaFollows,
  rotomMediaSavedVideos,
  type MediaFollow,
  type MediaSavedVideo,
} from '@/_db/schema/SmartRotomMedia';

type Provider = MediaFollow['provider'];
type SavedKind = MediaSavedVideo['kind'];

/** Storage for follows and saved videos. Every method is scoped to a uuid. */
@Injectable()
export class MediaLibraryRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  // ── follows ──────────────────────────────────────────────────────────────

  listFollows(uuid: string, provider?: Provider): Promise<MediaFollow[]> {
    return this.db
      .select()
      .from(rotomMediaFollows)
      .where(
        provider
          ? and(
              eq(rotomMediaFollows.uuid, uuid),
              eq(rotomMediaFollows.provider, provider),
            )
          : eq(rotomMediaFollows.uuid, uuid),
      )
      .orderBy(desc(rotomMediaFollows.createdAt), desc(rotomMediaFollows.id));
  }

  async findFollow(
    uuid: string,
    provider: Provider,
    channelId: string,
  ): Promise<MediaFollow | undefined> {
    const rows = await this.db
      .select()
      .from(rotomMediaFollows)
      .where(
        and(
          eq(rotomMediaFollows.uuid, uuid),
          eq(rotomMediaFollows.provider, provider),
          eq(rotomMediaFollows.channelId, channelId),
        ),
      )
      .limit(1);
    return rows[0];
  }

  async countFollows(uuid: string): Promise<number> {
    const [row] = await this.db
      .select({ n: count() })
      .from(rotomMediaFollows)
      .where(eq(rotomMediaFollows.uuid, uuid));
    return row?.n ?? 0;
  }

  /** Idempotent on rmf_owner_channel_uq. */
  async upsertFollow(
    uuid: string,
    provider: Provider,
    channelId: string,
  ): Promise<void> {
    await this.db
      .insert(rotomMediaFollows)
      .values({ uuid, provider, channelId })
      .onDuplicateKeyUpdate({
        set: { channelId: sql`${rotomMediaFollows.channelId}` },
      });
  }

  async deleteFollow(
    uuid: string,
    provider: Provider,
    channelId: string,
  ): Promise<void> {
    await this.db
      .delete(rotomMediaFollows)
      .where(
        and(
          eq(rotomMediaFollows.uuid, uuid),
          eq(rotomMediaFollows.provider, provider),
          eq(rotomMediaFollows.channelId, channelId),
        ),
      );
  }

  // ── saved videos ─────────────────────────────────────────────────────────

  /** One row more than `limit` is read so the caller can tell hasMore. */
  listSaved(
    uuid: string,
    kind: SavedKind,
    offset: number,
    limit: number,
  ): Promise<MediaSavedVideo[]> {
    return this.db
      .select()
      .from(rotomMediaSavedVideos)
      .where(
        and(
          eq(rotomMediaSavedVideos.uuid, uuid),
          eq(rotomMediaSavedVideos.kind, kind),
        ),
      )
      .orderBy(
        desc(rotomMediaSavedVideos.createdAt),
        desc(rotomMediaSavedVideos.id),
      )
      .limit(limit + 1)
      .offset(offset);
  }

  async findSaved(
    uuid: string,
    kind: SavedKind,
    videoId: string,
  ): Promise<MediaSavedVideo | undefined> {
    const rows = await this.db
      .select()
      .from(rotomMediaSavedVideos)
      .where(
        and(
          eq(rotomMediaSavedVideos.uuid, uuid),
          eq(rotomMediaSavedVideos.kind, kind),
          eq(rotomMediaSavedVideos.videoId, videoId),
        ),
      )
      .limit(1);
    return rows[0];
  }

  /** Kinds in which the caller has saved this video. */
  async savedKinds(uuid: string, videoId: string): Promise<SavedKind[]> {
    const rows = await this.db
      .select({ kind: rotomMediaSavedVideos.kind })
      .from(rotomMediaSavedVideos)
      .where(
        and(
          eq(rotomMediaSavedVideos.uuid, uuid),
          eq(rotomMediaSavedVideos.videoId, videoId),
        ),
      );
    return rows.map((r) => r.kind);
  }

  async countSaved(uuid: string, kind: SavedKind): Promise<number> {
    const [row] = await this.db
      .select({ n: count() })
      .from(rotomMediaSavedVideos)
      .where(
        and(
          eq(rotomMediaSavedVideos.uuid, uuid),
          eq(rotomMediaSavedVideos.kind, kind),
        ),
      );
    return row?.n ?? 0;
  }

  /** Idempotent on rmsv_owner_kind_video_uq; a repeat keeps the first date. */
  async upsertSaved(
    uuid: string,
    kind: SavedKind,
    videoId: string,
  ): Promise<void> {
    await this.db
      .insert(rotomMediaSavedVideos)
      .values({ uuid, kind, videoId })
      .onDuplicateKeyUpdate({
        set: { videoId: sql`${rotomMediaSavedVideos.videoId}` },
      });
  }

  async deleteSaved(
    uuid: string,
    kind: SavedKind,
    videoId: string,
  ): Promise<void> {
    await this.db
      .delete(rotomMediaSavedVideos)
      .where(
        and(
          eq(rotomMediaSavedVideos.uuid, uuid),
          eq(rotomMediaSavedVideos.kind, kind),
          eq(rotomMediaSavedVideos.videoId, videoId),
        ),
      );
  }
}

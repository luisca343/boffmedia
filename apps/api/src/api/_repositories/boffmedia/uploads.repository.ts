import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Inject,
  PayloadTooLargeException,
} from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { eq, and, isNull, sql } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import {
  boffMediaUploads,
  BoffMediaUpload,
} from '@/_db/schema/BoffMediaUploads';
import { packBlobUploadUsage } from '@/_db/schema/Packs';
import { boffMediaUsers } from '@/_db/schema/BoffMedia';
import { env } from '@/config/env';

type UploadReader = Pick<MySql2Database<Record<string, never>>, 'select'>;

/**
 * Track which Boffmedia user uploaded which file. Files written before this table
 * exists have no row and are treated as legacy — admin-only access per the schema
 * comment.
 *
 * The service validates both parts of the location. The unique index on
 * (subdir, filename) enforces that a re-upload to the same location will
 * conflict at the DB level rather than silently inheriting the old owner.
 */
@Injectable()
export class UploadsRepository {
  constructor(
    @Inject(DRIZZLE) private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  /**
   * Reserve the location and quota before publishing. A failed publication
   * rolls back the row while the unique index serializes competing destinations.
   */
  async registerUpload(
    ownerUserId: number,
    subdir: string,
    filename: string,
    mimetype: string,
    size: number,
    publish: () => Promise<void>,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      await this.lockAndCheckQuota(tx, ownerUserId, size);

      try {
        await tx.insert(boffMediaUploads).values({
          ownerUserId,
          subdir,
          filename,
          mimetype,
          size,
        });
      } catch (error) {
        const e = error as NodeJS.ErrnoException & {
          cause?: NodeJS.ErrnoException;
        };
        if (e.code === 'ER_DUP_ENTRY' || e.cause?.code === 'ER_DUP_ENTRY') {
          throw new ConflictException(
            'An upload already exists at this location',
          );
        }
        throw error;
      }
      await publish();
    });
  }

  /** Bill each received blob against the same budget as ordinary uploads. */
  async registerBlobUpload(
    ownerUserId: number,
    size: number,
    publish: () => Promise<void>,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const day = await this.lockAndCheckQuota(tx, ownerUserId, size);
      await tx
        .insert(packBlobUploadUsage)
        .values({ userId: ownerUserId, day, size })
        .onDuplicateKeyUpdate({
          set: { size: sql`${packBlobUploadUsage.size} + ${size}` },
        });
      await publish();
    });
  }

  private async lockAndCheckQuota(
    tx: UploadReader,
    ownerUserId: number,
    size: number,
  ): Promise<string> {
    const [owner] = await tx
      .select({ id: boffMediaUsers.id })
      .from(boffMediaUsers)
      .where(eq(boffMediaUsers.id, ownerUserId))
      .for('update');
    if (!owner) throw new ForbiddenException('Upload owner does not exist');

    const day = new Date().toISOString().slice(0, 10);
    const quota = env.UPLOAD_DAILY_QUOTA_MB * 1024 * 1024;
    if (
      quota > 0 &&
      (await this.getDailyUploadSizeBytes(ownerUserId, tx, day)) + size > quota
    ) {
      throw new PayloadTooLargeException({
        message: 'Daily upload quota exceeded',
        userMessage:
          'Has alcanzado el límite de subidas diarias. Inténtalo mañana.',
      });
    }
    return day;
  }

  /**
   * Look up an upload by its location.
   *
   * Returns `null` when the file exists on disk but has no row (legacy file
   * pre-dating this table), so the service can apply the legacy policy: admin-only.
   */
  async findByLocation(
    subdir: string,
    filename: string,
  ): Promise<BoffMediaUpload | null> {
    const result = await this.db
      .select()
      .from(boffMediaUploads)
      .where(
        and(
          eq(boffMediaUploads.subdir, subdir),
          eq(boffMediaUploads.filename, filename),
          isNull(boffMediaUploads.deletedAt),
        ),
      )
      .limit(1);

    return result.length > 0 ? result[0] : null;
  }

  /**
   * Mark an upload as deleted. The row outlives the bytes so a later re-upload
   * cannot silently inherit the old owner, and an orphan sweep can distinguish
   * "deleted on purpose" from "never registered".
   */
  async markDeleted(id: number): Promise<void> {
    await this.db
      .update(boffMediaUploads)
      .set({ deletedAt: new Date() })
      .where(eq(boffMediaUploads.id, id));
  }

  /**
   * Count bytes uploaded during the UTC day, including files since deleted.
   */
  async getDailyUploadSizeBytes(
    ownerUserId: number,
    db: UploadReader = this.db,
    day = new Date().toISOString().slice(0, 10),
  ): Promise<number> {
    const startSeconds = Date.parse(day) / 1000;
    const endSeconds = startSeconds + 86400;

    const [result] = await db
      .select({
        totalSize: sql<number>`COALESCE(SUM(${boffMediaUploads.size}), 0)`,
      })
      .from(boffMediaUploads)
      .where(
        and(
          eq(boffMediaUploads.ownerUserId, ownerUserId),
          sql`UNIX_TIMESTAMP(${boffMediaUploads.createdAt}) >= ${startSeconds}`,
          sql`UNIX_TIMESTAMP(${boffMediaUploads.createdAt}) < ${endSeconds}`,
        ),
      );

    const [blobs] = await db
      .select({ size: packBlobUploadUsage.size })
      .from(packBlobUploadUsage)
      .where(
        and(
          eq(packBlobUploadUsage.userId, ownerUserId),
          eq(packBlobUploadUsage.day, day),
        ),
      );

    return Number(result?.totalSize ?? 0) + (blobs?.size ?? 0);
  }
}

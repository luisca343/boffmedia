import { PayloadTooLargeException } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { boffMediaUsers } from '@/_db/schema/BoffMedia';
import { boffMediaUploads } from '@/_db/schema/BoffMediaUploads';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import {
  describeIntegration,
  getIntegrationDatabase,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';
import { env } from '@/config/env';
import { UploadsRepository } from './uploads.repository';

describeIntegration('UploadsRepository quota (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let repository: UploadsRepository;
  let ownerUserId: number;
  let previousQuota: number;

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    repository = new UploadsRepository(db);
    const uuid = 'd4002141-b315-4b87-9950-3306df192845';
    await db.insert(rotomUsers).values({ uuid, username: 'upload-quota' });
    [{ id: ownerUserId }] = await db
      .insert(boffMediaUsers)
      .values({ uuid, username: 'upload-quota', email: 'quota@example.test' })
      .$returningId();
    previousQuota = env.UPLOAD_DAILY_QUOTA_MB;
    env.UPLOAD_DAILY_QUOTA_MB = 1;
  });

  afterAll(async () => {
    if (previousQuota !== undefined) env.UPLOAD_DAILY_QUOTA_MB = previousQuota;
    await teardownIntegration();
  });

  it('rolls back a failed write and serializes direct and blob uploads for the same user', async () => {
    const failure = new Error('publication interrupted');
    await expect(
      repository.registerBlobUpload(ownerUserId, 1024 * 1024, async () => {
        throw failure;
      }),
    ).rejects.toBe(failure);
    await expect(repository.getDailyUploadSizeBytes(ownerUserId)).resolves.toBe(
      0,
    );

    const publish = jest.fn().mockResolvedValue(undefined);
    const size = 640 * 1024;
    const results = await Promise.allSettled([
      repository.registerUpload(
        ownerUserId,
        '',
        'test.bin',
        'application/octet-stream',
        size,
        publish,
      ),
      repository.registerBlobUpload(ownerUserId, size, publish),
    ]);
    const outcomes = results.map((result) => result.status).sort();
    expect(outcomes).toEqual(['fulfilled', 'rejected']);
    expect(
      results.find((result) => result.status === 'rejected')?.reason,
    ).toBeInstanceOf(PayloadTooLargeException);
    expect(publish).toHaveBeenCalledTimes(1);

    await repository.registerBlobUpload(ownerUserId, 16, publish);
    await repository.registerBlobUpload(ownerUserId, 32, publish);
    await expect(repository.getDailyUploadSizeBytes(ownerUserId)).resolves.toBe(
      size + 48,
    );

    const day = new Date().toISOString().slice(0, 10);
    const startSeconds = Date.parse(day) / 1000;
    await db.insert(boffMediaUploads).values({
      ownerUserId,
      subdir: '',
      filename: 'previous-day.bin',
      mimetype: 'application/octet-stream',
      size: 512,
      createdAt: sql`FROM_UNIXTIME(${startSeconds - 1})`,
    });
    await expect(repository.getDailyUploadSizeBytes(ownerUserId)).resolves.toBe(
      size + 48,
    );
  });
});

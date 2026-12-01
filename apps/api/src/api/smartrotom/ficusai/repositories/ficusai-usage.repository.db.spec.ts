import { eq } from 'drizzle-orm';
import { ficusAiUsage } from '@/_db/schema/FicusAI';
import { rotomUsers } from '@/_db/schema/SmartRotom';
import {
  describeIntegration,
  getIntegrationDatabase,
  runMigrations,
  setupIntegration,
  teardownIntegration,
} from '@/_testing/integration-harness';
import { FicusAiUsageRepository } from './ficusai-usage.repository';

describeIntegration('FicusAiUsageRepository (MySQL)', () => {
  let db: ReturnType<typeof getIntegrationDatabase>;
  let repository: FicusAiUsageRepository;
  const uuid = '6191dc53-81b9-4fdd-8bc8-1e2229d72fc7';
  const day = '2026-11-27';

  beforeAll(async () => {
    await setupIntegration();
    await runMigrations();
    db = getIntegrationDatabase();
    repository = new FicusAiUsageRepository(db);
    await db
      .insert(rotomUsers)
      .values({ uuid, username: 'Ficus budget fixture' });
  });

  afterAll(teardownIntegration);

  it('reserves a daily budget across transactions and returns unused capacity', async () => {
    const reservations = await Promise.all([
      repository.reserve(uuid, day, 40, 20, 100),
      repository.reserve(uuid, day, 40, 20, 100),
    ]);
    expect(reservations.sort()).toEqual([false, true]);
    await repository.settle(uuid, day, -30, -15);
    await expect(repository.reserve(uuid, day, 40, 20, 100)).resolves.toBe(
      true,
    );
    const [usage] = await db
      .select()
      .from(ficusAiUsage)
      .where(eq(ficusAiUsage.uuid, uuid));
    expect(usage).toMatchObject({
      inputTokens: 50,
      outputTokens: 25,
      totalTokens: 75,
    });
  });
});

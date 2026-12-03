import { Inject, Injectable } from '@nestjs/common';
import { and, eq, lte, sql } from 'drizzle-orm';
import { MySql2Database } from 'drizzle-orm/mysql2';

import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { ficusAiUsage } from '@/_db/schema/FicusAI';

/** Per-user daily token balances, including outstanding provider requests. */
@Injectable()
export class FicusAiUsageRepository {
  constructor(
    @Inject(DRIZZLE)
    private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  async reserve(
    uuid: string,
    day: string,
    inputTokens: number,
    outputTokens: number,
    dailyLimit: number,
  ): Promise<boolean> {
    const totalTokens = inputTokens + outputTokens;
    if (dailyLimit > 0 && totalTokens > dailyLimit) return false;

    return this.db.transaction(async (tx) => {
      await tx
        .insert(ficusAiUsage)
        .values({ uuid, date: day })
        .onDuplicateKeyUpdate({
          set: { uuid: sql`${ficusAiUsage.uuid}` },
        });

      const [result] = await tx
        .update(ficusAiUsage)
        .set({
          inputTokens: sql`${ficusAiUsage.inputTokens} + ${inputTokens}`,
          outputTokens: sql`${ficusAiUsage.outputTokens} + ${outputTokens}`,
          totalTokens: sql`${ficusAiUsage.totalTokens} + ${totalTokens}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(ficusAiUsage.uuid, uuid),
            eq(ficusAiUsage.date, day),
            dailyLimit > 0
              ? lte(ficusAiUsage.totalTokens, dailyLimit - totalTokens)
              : undefined,
          ),
        );
      return result.affectedRows === 1;
    });
  }

  async settle(
    uuid: string,
    day: string,
    inputDelta: number,
    outputDelta: number,
  ): Promise<void> {
    await this.db
      .update(ficusAiUsage)
      .set({
        inputTokens: sql`${ficusAiUsage.inputTokens} + ${inputDelta}`,
        outputTokens: sql`${ficusAiUsage.outputTokens} + ${outputDelta}`,
        totalTokens: sql`${ficusAiUsage.totalTokens} + ${inputDelta + outputDelta}`,
        updatedAt: new Date(),
      })
      .where(and(eq(ficusAiUsage.uuid, uuid), eq(ficusAiUsage.date, day)));
  }
}

import { Injectable } from '@nestjs/common';
import type { GenerateContentResponse } from '@google/genai';
import { Logger } from 'nestjs-pino';
import { ValidationError } from '@/common/errors/domain-error';
import { env } from '@/config/env';
import { FicusAiUsageRepository } from '../repositories/ficusai-usage.repository';

@Injectable()
export class UsageBudgetService {
  private readonly activeUsers = new Set<string>();

  constructor(
    private readonly logger: Logger,
    private readonly usage: FicusAiUsageRepository,
  ) {}

  async withBudget(
    uuid: string,
    inputEstimate: number,
    outputLimit: number,
    generate: () => Promise<GenerateContentResponse>,
  ): Promise<GenerateContentResponse> {
    if (inputEstimate > 16_384) {
      throw new ValidationError(
        'FICUSAI_INPUT_TOO_LARGE',
        'FicusAI input exceeds its limit',
      );
    }
    if (this.activeUsers.has(uuid) || this.activeUsers.size >= 16) {
      throw new ValidationError(
        'FICUSAI_REQUEST_BUSY',
        'FicusAI generation slots are busy',
      );
    }

    // Bind a DATE string so mysql2 cannot translate midnight to a local DATETIME.
    const day = new Date().toISOString().slice(0, 10);
    this.activeUsers.add(uuid);
    try {
      if (
        !(await this.usage.reserve(
          uuid,
          day,
          inputEstimate,
          outputLimit,
          env.FICUSAI_DAILY_TOKEN_BUDGET,
        ))
      ) {
        throw new ValidationError(
          'FICUSAI_DAILY_BUDGET_SPENT',
          'Daily token budget exhausted',
        );
      }

      const start = performance.now();
      // A timeout or failed response may still have consumed provider tokens.
      // In that case the original reservation remains charged for this day.
      const response = await generate();
      const input = response.usageMetadata?.promptTokenCount;
      const total = response.usageMetadata?.totalTokenCount;
      if (
        typeof input === 'number' &&
        typeof total === 'number' &&
        Number.isSafeInteger(input) &&
        Number.isSafeInteger(total) &&
        input >= 0 &&
        total >= input
      ) {
        try {
          await this.usage.settle(
            uuid,
            day,
            input - inputEstimate,
            total - input - outputLimit,
          );
        } catch {
          this.logger.error('FicusAI could not reconcile a token reservation');
        }
        this.logger.debug(
          {
            inputTokens: input,
            outputTokens: total - input,
            durationMs: Math.round(performance.now() - start),
          },
          'FicusAI provider usage',
        );
      } else {
        this.logger.warn('FicusAI response omitted usable token counts');
      }
      return response;
    } finally {
      this.activeUsers.delete(uuid);
    }
  }
}

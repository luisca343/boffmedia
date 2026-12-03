import { GenerateContentResponse } from '@google/genai';
import type { Logger } from 'nestjs-pino';
import type { FicusAiUsageRepository } from '../repositories/ficusai-usage.repository';
import { UsageBudgetService } from './usage-budget.service';

describe('UsageBudgetService', () => {
  const repo: jest.Mocked<Pick<FicusAiUsageRepository, 'reserve' | 'settle'>> =
    {
      reserve: jest.fn(),
      settle: jest.fn(),
    };
  const logger = { debug: jest.fn(), warn: jest.fn(), error: jest.fn() };
  let service: UsageBudgetService;

  beforeEach(() => {
    jest.resetAllMocks();
    repo.reserve.mockResolvedValue(true);
    service = new UsageBudgetService(
      logger as unknown as Logger,
      repo as unknown as FicusAiUsageRepository,
    );
  });

  it('reserves before generation and charges provider totals including thinking tokens', async () => {
    const response = new GenerateContentResponse();
    response.usageMetadata = {
      promptTokenCount: 25,
      candidatesTokenCount: 12,
      totalTokenCount: 45,
    };
    const generate = jest.fn(async () => {
      expect(repo.reserve).toHaveBeenCalledWith(
        'player',
        expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        100,
        50,
        expect.any(Number),
      );
      return response;
    });

    await expect(service.withBudget('player', 100, 50, generate)).resolves.toBe(
      response,
    );
    const day = repo.reserve.mock.calls[0][1];
    expect(repo.settle).toHaveBeenCalledWith('player', day, -75, -30);
  });

  it('never calls the provider when the durable budget rejects the reservation', async () => {
    repo.reserve.mockResolvedValueOnce(false);
    const generate = jest.fn();
    await expect(
      service.withBudget('player', 100, 50, generate),
    ).rejects.toMatchObject({
      code: 'FICUSAI_DAILY_BUDGET_SPENT',
    });
    expect(generate).not.toHaveBeenCalled();
    expect(repo.settle).not.toHaveBeenCalled();
  });

  it('rejects a parallel generation for the same player before reserving again', async () => {
    const generate = jest.fn().mockResolvedValue(new GenerateContentResponse());
    const first = service.withBudget('player', 100, 50, generate);
    await expect(
      service.withBudget('player', 100, 50, generate),
    ).rejects.toMatchObject({
      code: 'FICUSAI_REQUEST_BUSY',
    });
    await first;
    expect(repo.reserve).toHaveBeenCalledTimes(1);
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it('keeps the reservation after a provider timeout and releases the concurrency slot', async () => {
    const generate = jest
      .fn()
      .mockRejectedValueOnce(new Error('timed out'))
      .mockResolvedValueOnce(new GenerateContentResponse());
    await expect(
      service.withBudget('player', 100, 50, generate),
    ).rejects.toThrow('timed out');
    await expect(
      service.withBudget('player', 100, 50, generate),
    ).resolves.toBeDefined();
    expect(repo.reserve).toHaveBeenCalledTimes(2);
    expect(repo.settle).not.toHaveBeenCalled();
  });

  it('fails closed before provider use when persistence is unavailable', async () => {
    repo.reserve.mockRejectedValueOnce(new Error('database unavailable'));
    const generate = jest.fn();
    await expect(
      service.withBudget('player', 100, 50, generate),
    ).rejects.toThrow('database unavailable');
    expect(generate).not.toHaveBeenCalled();
  });

  it('records higher than reserved usage when the provider reports it', async () => {
    const response = new GenerateContentResponse();
    response.usageMetadata = { promptTokenCount: 120, totalTokenCount: 180 };
    await service.withBudget('player', 100, 50, async () => response);
    expect(repo.settle).toHaveBeenCalledWith(
      'player',
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      20,
      10,
    );
  });

  it('bounds input before reserving or calling the provider', async () => {
    const generate = jest.fn();
    await expect(
      service.withBudget('player', 16_385, 50, generate),
    ).rejects.toMatchObject({
      code: 'FICUSAI_INPUT_TOO_LARGE',
    });
    expect(repo.reserve).not.toHaveBeenCalled();
    expect(generate).not.toHaveBeenCalled();
  });
});

import { NotFoundException } from '@nestjs/common';
import { DungeonsService } from './dungeons.service';
import { DungeonsRepository } from './repositories/dungeons.repository';
import { DungeonRecentRun } from './entities/dungeon-recent-run.entity';

const UUID = '67d9b543-5ac9-41e1-a8a5-20d7689e24a4';

const baseStats = {
  rank: 1,
  uuid: UUID,
  nombre: 'Ana',
  partidas: 12,
  completadas: 4,
  mejorEtapa: 5,
  mejorPisos: 9,
  mejorTiempoMs: 725000,
  muertes: 21,
  abandonos: 2,
  mejorPartida: null,
};

describe('DungeonsService.getPlayerStats — recentRuns', () => {
  it('adds the 5 newest runs, newest first, and leaves the other fields alone (B-68)', async () => {
    const newestFirst = Array.from({ length: 5 }, (_, i) => ({
      etapaFinal: 12 - i,
      pisosSuperados: 3,
      completada: true,
      duracionMs: 1000,
      muertes: 0,
      abandono: false,
      party: ['Ana'],
      fecha: new Date(2026, 0, 12 - i),
    })) as DungeonRecentRun[];
    const repository = {
      findPlayerStatsWithRank: jest.fn().mockResolvedValue(baseStats),
      findRecentRuns: jest.fn().mockResolvedValue(newestFirst),
    };
    const service = new DungeonsService(repository as never);

    const result = await service.getPlayerStats(UUID);

    expect(repository.findRecentRuns).toHaveBeenCalledWith(UUID, 5);
    expect(result.recentRuns).toHaveLength(5);
    expect(result.recentRuns.map((r) => r.etapaFinal)).toEqual([
      12, 11, 10, 9, 8,
    ]);
    expect(result).toMatchObject(baseStats);
  });

  it('answers an empty list when there are no runs (B-69)', async () => {
    const repository = {
      findPlayerStatsWithRank: jest.fn().mockResolvedValue(baseStats),
      findRecentRuns: jest.fn().mockResolvedValue([]),
    };
    const service = new DungeonsService(repository as never);

    await expect(service.getPlayerStats(UUID)).resolves.toMatchObject({
      recentRuns: [],
    });
  });

  it('still 404s for a player with no runs', async () => {
    const repository = {
      findPlayerStatsWithRank: jest.fn().mockResolvedValue(null),
      findRecentRuns: jest.fn(),
    };
    const service = new DungeonsService(repository as never);

    await expect(service.getPlayerStats(UUID)).rejects.toThrow(
      NotFoundException,
    );
    expect(repository.findRecentRuns).not.toHaveBeenCalled();
  });
});

describe('DungeonsRepository.findRecentRuns', () => {
  const makeDb = (runs: unknown[], members: unknown[]) => {
    const limit = jest.fn().mockResolvedValue(runs);
    const orderBy2 = jest.fn().mockResolvedValue(members);
    const select = jest
      .fn()
      .mockReturnValueOnce({
        from: () => ({
          innerJoin: () => ({
            where: () => ({ orderBy: () => ({ limit }) }),
          }),
        }),
      })
      .mockReturnValueOnce({
        from: () => ({ where: () => ({ orderBy: orderBy2 }) }),
      });
    return { db: { select }, limit };
  };

  it('limits to the asked count and attaches party names per run (B-68)', async () => {
    const runs = [
      {
        runId: 2,
        etapaFinal: 4,
        pisosSuperados: 3,
        completada: true,
        duracionMs: '725000',
        muertes: 1,
        abandono: false,
        fecha: new Date(),
      },
      {
        runId: 1,
        etapaFinal: 2,
        pisosSuperados: 1,
        completada: false,
        duracionMs: 5,
        muertes: 0,
        abandono: true,
        fecha: new Date(),
      },
    ];
    const members = [
      { runId: 1, nombre: 'Ana' },
      { runId: 2, nombre: 'Ana' },
      { runId: 2, nombre: 'Biel' },
    ];
    const { db, limit } = makeDb(runs, members);
    const repo = new DungeonsRepository(db as never);

    const result = await repo.findRecentRuns(UUID, 5);

    expect(limit).toHaveBeenCalledWith(5);
    expect(result.map((r) => r.party)).toEqual([['Ana', 'Biel'], ['Ana']]);
    expect(result[0].duracionMs).toBe(725000);
    expect(result[0]).not.toHaveProperty('runId');
  });

  it('returns [] without a second query when there are no runs (B-69)', async () => {
    const { db } = makeDb([], []);
    const repo = new DungeonsRepository(db as never);

    await expect(repo.findRecentRuns(UUID, 5)).resolves.toEqual([]);
    expect(db.select).toHaveBeenCalledTimes(1);
  });
});

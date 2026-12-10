import { MisionesEventsService } from './misiones-events.service';
import {
  IMisionesEventsRepository,
  MisionesEventRow,
  MisionesEventWrite,
  QuestEventClash,
} from './repositories/interfaces/misiones-events.repository.interface';
import { QuestCacheService } from '../services/quest.cache.service';

/**
 * In-memory repository with the same window and overlap semantics as the SQL one, so
 * the open-window read and the replace-the-quest-set rule are exercised as behaviour.
 */
class FakeRepository implements IMisionesEventsRepository {
  rows: MisionesEventRow[] = [];
  private next = 1;

  create(data: MisionesEventWrite, questIds: number[]): Promise<number> {
    const id = this.next++;
    this.rows.push({
      id,
      ...data,
      closed: false,
      questIds: [...questIds],
      createdAt: new Date(),
    });
    return Promise.resolve(id);
  }

  update(id: number, data: MisionesEventWrite, questIds: number[]) {
    const row = this.rows.find((r) => r.id === id);
    if (!row) return Promise.resolve(false);
    Object.assign(row, data, { questIds: [...questIds] });
    return Promise.resolve(true);
  }

  close(id: number) {
    const row = this.rows.find((r) => r.id === id);
    if (row) row.closed = true;
    return Promise.resolve(!!row);
  }

  findById(id: number) {
    return Promise.resolve(this.rows.find((r) => r.id === id) ?? null);
  }

  findOpen(now: Date) {
    return Promise.resolve(
      this.rows.filter(
        (r) => !r.closed && r.opensAt <= now && now < r.closesAt,
      ),
    );
  }

  findAll() {
    return Promise.resolve([...this.rows]);
  }

  findOverlappingQuests(
    questIds: number[],
    opensAt: Date,
    closesAt: Date,
    excludeEventId?: number,
  ): Promise<QuestEventClash[]> {
    const out: QuestEventClash[] = [];
    for (const r of this.rows) {
      if (r.closed || r.id === excludeEventId) continue;
      if (!(r.opensAt < closesAt && opensAt < r.closesAt)) continue;
      for (const q of r.questIds)
        if (questIds.includes(q))
          out.push({ questId: q, eventId: r.id, title: r.title });
    }
    return Promise.resolve(out);
  }
}

const OPENS = '2026-12-10T10:00:00.000Z';
const CLOSES = '2026-12-17T10:00:00.000Z';
const dto = (over: object = {}) => ({
  title: 'Cosecha',
  opensAt: OPENS,
  closesAt: CLOSES,
  questIds: [1, 2],
  ...over,
});

describe('MisionesEventsService', () => {
  let repo: FakeRepository;
  let service: MisionesEventsService;

  beforeEach(() => {
    repo = new FakeRepository();
    const cache = {
      getQuestSystemData: jest
        .fn()
        .mockResolvedValue({ quests: [1, 2, 3, 4].map((id) => ({ id })) }),
    } as unknown as QuestCacheService;
    service = new MisionesEventsService(repo, cache);
  });

  describe('open-window read (B-86, B-87)', () => {
    beforeEach(async () => {
      await service.create(dto(), 'u');
    });

    it('is empty before opensAt', async () => {
      expect(await service.listOpen(new Date('2026-12-10T09:59:59Z'))).toEqual(
        [],
      );
    });

    it('lists the event from opensAt (inclusive) until closesAt (exclusive)', async () => {
      expect(await service.listOpen(new Date(OPENS))).toHaveLength(1);
      expect(await service.listOpen(new Date('2026-12-14T00:00:00Z'))).toEqual([
        expect.objectContaining({ title: 'Cosecha', questIds: [1, 2] }),
      ]);
      expect(await service.listOpen(new Date(CLOSES))).toEqual([]);
    });

    it('is empty past closesAt', async () => {
      expect(await service.listOpen(new Date('2026-12-18T00:00:00Z'))).toEqual(
        [],
      );
    });

    it('is empty once staff close it early, though the dates still cover now', async () => {
      await service.close(1);
      expect(await service.listOpen(new Date('2026-12-14T00:00:00Z'))).toEqual(
        [],
      );
    });
  });

  describe('overlap', () => {
    beforeEach(async () => {
      await service.create(dto(), 'u');
    });

    it('rejects a quest in another open event with overlapping dates: 409 with its code, naming the quest ids', async () => {
      await expect(
        service.create(
          dto({
            opensAt: '2026-12-16T00:00:00Z',
            closesAt: '2026-12-20T00:00:00Z',
            questIds: [2, 3],
          }),
          'u',
        ),
      ).rejects.toMatchObject({
        statusCode: 409,
        code: 'MISIONES_EVENT_QUESTS_OVERLAP',
        message: expect.stringContaining('quests 2 '),
      });
      expect(repo.rows).toHaveLength(1);
    });

    it('allows the same quests in back-to-back windows, in a closed event, and on edit of itself', async () => {
      await service.create(
        dto({ opensAt: CLOSES, closesAt: '2026-12-20T00:00:00Z' }),
        'u',
      );
      await service.close(1);
      await service.create(dto(), 'u');
      await service.update(3, dto({ title: 'Renombrado' }));
      expect(repo.rows.map((r) => r.title)).toEqual([
        'Cosecha',
        'Cosecha',
        'Renombrado',
      ]);
    });
  });

  it('rejects unknown quest ids: 400 with its code, naming them, and saves nothing', async () => {
    await expect(
      service.create(dto({ questIds: [1, 77, 88] }), 'u'),
    ).rejects.toMatchObject({
      statusCode: 400,
      code: 'MISIONES_EVENT_QUESTS_UNKNOWN',
      message: expect.stringContaining('77, 88'),
    });
    expect(repo.rows).toHaveLength(0);
  });

  it('update replaces the quest set and the fields', async () => {
    await service.create(dto(), 'u');
    const updated = await service.update(
      1,
      dto({ title: 'Nuevo', questIds: [3, 4] }),
    );
    expect(updated.questIds).toEqual([3, 4]);
    expect(updated.title).toBe('Nuevo');
    expect(repo.rows[0].questIds).toEqual([3, 4]);
  });

  it('update and close of an unknown id are 404', async () => {
    const notFound = { statusCode: 404, code: 'MISIONES_EVENT_NOT_FOUND' };
    await expect(service.update(5, dto())).rejects.toMatchObject(notFound);
    await expect(service.close(5)).rejects.toMatchObject(notFound);
  });
});

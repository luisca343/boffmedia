import { Test, TestingModule } from '@nestjs/testing';
import { UserQuestService } from './user.quest.service';
import { QuestCacheService } from './quest.cache.service';
import { QUEST_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';

const mockRepo = {
  fetchUserQuestsFromAPI: jest.fn(),
};

const mockQuestCache = {
  getQuestSystemData: jest.fn(),
};

describe('UserQuestService', () => {
  let service: UserQuestService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserQuestService,
        { provide: QUEST_REPOSITORY_TOKEN, useValue: mockRepo },
        { provide: QuestCacheService, useValue: mockQuestCache },
      ],
    }).compile();

    service = module.get<UserQuestService>(UserQuestService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── getUserQuests ────────────────────────────────────────────────────────────

  describe('getUserQuests()', () => {
    it.each(['ACTIVE', 'AVAILABLE', 'COMPLETED'])(
      'PT-25 projects only visible content for %s',
      async (status) => {
        const system = {
          quests: [
            {
              id: 1,
              name: 'Main',
              category: 'A',
              nextQuest: 2,
              completeText: 'SECRET',
              requirements: { requiredQuests: [2] },
            },
            { id: 2, name: 'SECRET' },
            { id: 3, name: 'SECRET' },
          ],
          dialogs: [
            { id: 4, questId: 1, text: 'Hello' },
            { id: 5, questId: 2, text: 'SECRET' },
            { id: 6, questId: 1, text: 'SECRET' },
          ],
          categories: [[1, 2, 3]],
          npcs: [{ name: 'SECRET' }],
        };
        mockQuestCache.getQuestSystemData.mockResolvedValue(system);
        mockRepo.fetchUserQuestsFromAPI.mockResolvedValue({
          quests: {
            1: {
              id: 1,
              status,
              dialogId: 4,
              rewards: [{ item: 'SECRET' }],
              extra: 'SECRET',
            },
            2: { id: 2, status: 'LOCKED' },
          },
        });
        const result = await service.getUserQuests('player');
        expect(result.quests.map((q) => q.id)).toEqual([1]);
        expect(result.quests[0]).toMatchObject({
          status,
          nextQuest: -1,
          rewards: [],
        });
        expect(result.dialogs.map((d) => d.id)).toEqual([4]);
        expect(JSON.stringify(result)).not.toContain('SECRET');
        expect(system.quests[0].nextQuest).toBe(2);
      },
    );

    it('only projects verified delivery fields on completed missions', async () => {
      mockQuestCache.getQuestSystemData.mockResolvedValue({
        quests: [{ id: 10017 }],
        dialogs: [],
      });
      const reward = { app: 'pc', estado: 'concedido', internal: 'SECRET' };
      const cases = [
        ['ACTIVE', { estado: 'confirmada', lineas: [reward] }, undefined],
        [
          'COMPLETED',
          { estado: 'pendiente', motivo: 'SECRET', lineas: [reward] },
          { estado: 'pendiente' },
        ],
        [
          'COMPLETED',
          { estado: 'confirmada', lineas: [reward] },
          {
            estado: 'confirmada',
            lineas: [{ app: 'pc', estado: 'concedido' }],
          },
        ],
        [
          'COMPLETED',
          { estado: 'confirmada', lineas: [{ app: 'pc', estado: 'SECRET' }] },
          undefined,
        ],
        [
          'COMPLETED',
          { estado: 'confirmada', ref: 'a'.repeat(64), lineas: [] },
          { estado: 'confirmada', ref: 'a'.repeat(64), lineas: [] },
        ],
        [
          'COMPLETED',
          { estado: 'confirmada', ref: 'privado', lineas: [] },
          undefined,
        ],
        [
          'ACTIVE',
          { estado: 'confirmada', ref: 'a'.repeat(64), lineas: [] },
          undefined,
        ],
        ['COMPLETED', undefined, undefined],
      ];
      for (const [status, entrega, expected] of cases) {
        mockRepo.fetchUserQuestsFromAPI.mockResolvedValue({
          quests: { 10017: { id: 10017, status, entrega } },
        });
        const row = (await service.getUserQuests('player')).quests[0];
        expect(row.entrega).toEqual(expected);
        expect(JSON.stringify(row)).not.toContain('SECRET');
      }
    });

    it('keeps the houses and tower off the mobile until the last step is completed', async () => {
      for (const [first, last] of [
        [10160, 10162],
        [10300, 10303],
      ]) {
        const quests = [
          { id: first, name: 'SECRET' },
          { id: last, name: 'Final' },
        ];
        mockQuestCache.getQuestSystemData.mockResolvedValue({
          quests,
          dialogs: [],
        });
        for (const status of ['AVAILABLE', 'ACTIVE', 'COMPLETED']) {
          mockRepo.fetchUserQuestsFromAPI.mockResolvedValue({
            quests: {
              [first]: { id: first, status: 'COMPLETED' },
              [last]: { id: last, status },
            },
          });
          const result = await service.getUserQuests('player');
          expect(result.quests.map((q) => q.id)).toEqual(
            status === 'COMPLETED' ? [last] : [],
          );
          expect(JSON.stringify(result)).not.toContain('SECRET');
        }
      }
    });

    it('groups Nico before sending the player response', async () => {
      mockQuestCache.getQuestSystemData.mockResolvedValue({
        quests: [
          { id: 10010, name: 'Jaula' },
          { id: 10011, name: 'Semillas' },
        ],
        dialogs: [],
      });
      const past = { id: 10010, status: 'COMPLETED' };
      mockRepo.fetchUserQuestsFromAPI.mockResolvedValue({
        quests: { 10010: past, 10011: { id: 10011, status: 'ACTIVE' } },
      });
      const data = await service.getUserQuests('player');
      expect(data.quests).toHaveLength(1);
      expect(data.quests[0]).toMatchObject({
        id: 10011,
        storyHistory: ['Jaula'],
      });
      mockRepo.fetchUserQuestsFromAPI.mockResolvedValue({
        quests: { 10010: past },
      });
      const wait = await service.getUserQuests('player');
      expect(wait.quests[0]).toMatchObject({
        status: 'ACTIVE',
        storyTransition: true,
        storyHistory: [],
      });
      expect(JSON.stringify(wait)).not.toContain('Semillas');
    });

    it('only projects poster fields and distinguishes missing from empty', async () => {
      mockQuestCache.getQuestSystemData.mockResolvedValue({
        quests: [],
        dialogs: [],
      });
      for (const recuerdos of [
        undefined,
        [],
        [{ id: 'vista', titulo: 'Escena', choice: 'SECRET' }],
        [null],
      ]) {
        mockRepo.fetchUserQuestsFromAPI.mockResolvedValue({
          quests: {},
          recuerdos,
        });
        const result = await service.getUserQuests('player');
        expect(JSON.stringify(result)).not.toContain('SECRET');
        if (!recuerdos || recuerdos[0] === null)
          expect(result.recuerdos).toBeUndefined();
        else expect(result.recuerdos).toHaveLength(recuerdos.length);
      }
    });

    it('throws when uuid is empty', async () => {
      await expect(service.getUserQuests('')).rejects.toThrow(
        'UUID is required',
      );
    });

    it('throws when uuid is whitespace only', async () => {
      await expect(service.getUserQuests('   ')).rejects.toThrow(
        'UUID is required',
      );
    });
  });

  // ─── validateUserExists ───────────────────────────────────────────────────────

  describe('validateUserExists()', () => {
    it('returns true when user API call succeeds', async () => {
      mockRepo.fetchUserQuestsFromAPI.mockResolvedValue({ quests: {} });

      await expect(service.validateUserExists('player-uuid')).resolves.toBe(
        true,
      );
    });

    it('returns false when API call throws', async () => {
      mockRepo.fetchUserQuestsFromAPI.mockRejectedValue(new Error('Not found'));

      await expect(service.validateUserExists('unknown')).resolves.toBe(false);
    });
  });
});

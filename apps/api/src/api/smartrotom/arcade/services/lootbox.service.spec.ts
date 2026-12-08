import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { LootboxService } from './lootbox.service';
import { ARCADE_INVENTORY_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';

jest.mock('../_config/lootbox-config', () => ({
  getRarityFromWeight: jest.fn().mockReturnValue('common'),
  rarityRanges: { common: { min: 50, max: 100 } },
  lootboxConfig: {
    boxes: [
      {
        id: 'basic-box',
        name: 'Basic Box',
        image: 'box.png',
        description: 'A basic box',
        theme: 'basic',
        items: [
          { id: 'item-1', weight: 70, type: 'weapon' },
          { id: 'item-2', weight: 30, type: 'material' },
        ],
      },
    ],
  },
}));

const mockRepo = {
  openBox: jest.fn(),
  addItem: jest.fn(),
};

describe('LootboxService', () => {
  let service: LootboxService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LootboxService,
        { provide: ARCADE_INVENTORY_REPOSITORY_TOKEN, useValue: mockRepo },
      ],
    }).compile();

    service = module.get<LootboxService>(LootboxService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ─── openLootBox ──────────────────────────────────────────────────────────────

  describe('openLootBox()', () => {
    it('rolls before the transaction and opens through the repository', async () => {
      mockRepo.openBox.mockResolvedValue({ remaining: 2, item: { id: 10 } });

      const result = await service.openLootBox({
        uuid: 'player-uuid',
        boxId: 'basic-box',
      });

      expect(mockRepo.openBox).toHaveBeenCalledTimes(1);
      expect(mockRepo.openBox).toHaveBeenCalledWith(
        'player-uuid',
        'basic-box',
        expect.objectContaining({
          uuid: 'player-uuid',
          sourceType: 'arcade',
          used: 0,
          rarity: 'common',
          itemId: expect.stringMatching(/^item-[12]$/),
        }),
      );
      expect(result).not.toBeNull();
      expect(result!.item).toBeDefined();
      expect(result!.spinnerItems).toHaveLength(300);
      expect(result!.winningPosition).toBeGreaterThanOrEqual(0);
      expect(result!.spinnerItems![result!.winningPosition!]).toMatchObject({
        id: result!.item!.id,
        isWinningItem: true,
      });
    });

    it('returns null for an unknown box and never touches the repository', async () => {
      const result = await service.openLootBox({
        uuid: 'player-uuid',
        boxId: 'unknown-box',
      });

      expect(result).toBeNull();
      expect(mockRepo.openBox).not.toHaveBeenCalled();
    });

    it('propagates the repository 409 when the player owns none', async () => {
      const conflict = new ConflictException('No boxes available');
      mockRepo.openBox.mockRejectedValue(conflict);

      await expect(
        service.openLootBox({ uuid: 'player-uuid', boxId: 'basic-box' }),
      ).rejects.toBe(conflict);
    });

    it('propagates an insert failure (the repository rolled the box back)', async () => {
      const failure = new Error('insert failed');
      mockRepo.openBox.mockRejectedValue(failure);

      await expect(
        service.openLootBox({ uuid: 'player-uuid', boxId: 'basic-box' }),
      ).rejects.toBe(failure);
    });
  });

  // ─── giveLootbox ──────────────────────────────────────────────────────────────

  describe('giveLootbox()', () => {
    it('adds lootbox to user inventory and returns success', async () => {
      mockRepo.addItem.mockResolvedValue({ insertId: 5 });

      const result = await service.giveLootbox('player-uuid', 'basic-box', 2);

      expect(result.success).toBe(true);
      expect(result.message).toContain('basic-box');
      expect(mockRepo.addItem).toHaveBeenCalledWith(
        expect.objectContaining({
          uuid: 'player-uuid',
          itemId: 'basic-box',
          itemType: 'lootbox',
          amount: 2,
        }),
      );
    });

    it('throws when boxId does not exist in config', async () => {
      await expect(
        service.giveLootbox('player-uuid', 'mystery-box'),
      ).rejects.toThrow('Lootbox not found');
    });
  });

  // ─── getLootboxConfig ─────────────────────────────────────────────────────────

  describe('getLootboxConfig()', () => {
    it('returns config entity with rarityRanges and boxes', () => {
      const config = service.getLootboxConfig();

      expect(config.rarityRanges).toBeDefined();
      expect(config.lootboxConfig.boxes).toHaveLength(1);
      expect(config.lootboxConfig.boxes[0].id).toBe('basic-box');
    });
  });
});

import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ArcadeFacadeService } from './arcade.facade.service';
import { StreakService } from './services/streak.service';
import { InventoryService } from './services/inventory.service';
import { LootboxService } from './services/lootbox.service';
import { WingullFacadeService } from '../wingull/wingull.facade.service';
import { StarbankFacadeService } from '../starbank/starbank.facade.service';
import { Logger } from 'nestjs-pino';

const mockStreak = {
  uuid: 'test-uuid',
  currentStreak: 3,
  lastClaim: new Date(),
  maxStreak: 7,
};

const mockInventoryItem = {
  id: 'item-1',
  uuid: 'test-uuid',
  itemId: 'lootbox_basic',
  itemType: 'lootbox',
  amount: 1,
  rarity: 'common',
};

describe('ArcadeFacadeService', () => {
  let service: ArcadeFacadeService;
  let streakService: jest.Mocked<StreakService>;
  let inventoryService: jest.Mocked<InventoryService>;
  let lootboxService: jest.Mocked<LootboxService>;
  let _wingullFacadeService: jest.Mocked<WingullFacadeService>;
  let starbank: {
    resolveMintAccounts: jest.Mock;
    mintRewardInTransaction: jest.Mock;
    pushBalanceToGame: jest.Mock;
  };
  // Records every call made while the claim transaction is open.
  let events: string[];

  beforeEach(async () => {
    const mockStreakService = {
      getUserStreak: jest.fn(),
      canClaimReward: jest.fn(),
      claimInTransaction: jest.fn(),
      getRewardForStreak: jest.fn(),
      resetUserStreak: jest.fn(),
      getStreakStats: jest.fn(),
      updateLastBanner: jest.fn(),
    };
    const mockInventoryService = {
      getUserInventory: jest.fn(),
      getUserItem: jest.fn(),
      addItemToInventory: jest.fn(),
      consumeItem: jest.fn(),
      removeItem: jest.fn(),
      getInventoryStats: jest.fn(),
      getItemsByType: jest.fn(),
      getItemsByRarity: jest.fn(),
      markItemAsUsed: jest.fn(),
      getDeliveries: jest.fn(),
    };
    const mockLootboxService = {
      getLootboxConfig: jest.fn(),
      openLootBox: jest.fn(),
      giveLootbox: jest.fn(),
    };
    const mockWingullFacadeService = {
      givePokemon: jest.fn(),
      giveItems: jest.fn(),
    };
    const mockStarbank = {
      resolveMintAccounts: jest.fn(),
      mintRewardInTransaction: jest.fn(),
      pushBalanceToGame: jest.fn(),
    };
    const mockLogger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ArcadeFacadeService,
        { provide: StreakService, useValue: mockStreakService },
        { provide: InventoryService, useValue: mockInventoryService },
        { provide: LootboxService, useValue: mockLootboxService },
        { provide: WingullFacadeService, useValue: mockWingullFacadeService },
        { provide: StarbankFacadeService, useValue: mockStarbank },
        { provide: Logger, useValue: mockLogger },
      ],
    }).compile();

    service = module.get<ArcadeFacadeService>(ArcadeFacadeService);
    streakService = module.get(StreakService);
    inventoryService = module.get(InventoryService);
    lootboxService = module.get(LootboxService);
    _wingullFacadeService = module.get(WingullFacadeService);
    starbank = module.get(StarbankFacadeService);
    events = [];
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getUserStreak', () => {
    it('should return user streak', async () => {
      (streakService.getUserStreak as jest.Mock).mockResolvedValue(mockStreak);

      const result = await service.getUserStreak('test-uuid');

      expect(streakService.getUserStreak).toHaveBeenCalledWith('test-uuid');
      expect(result).toEqual(mockStreak);
    });

    it('should throw BadRequestException when uuid is empty', async () => {
      await expect(service.getUserStreak('')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('canClaimDailyReward', () => {
    it('should return canClaim status and streak', async () => {
      (streakService.canClaimReward as jest.Mock).mockResolvedValue({
        canClaim: true,
        streak: mockStreak,
      });

      const result = await service.canClaimDailyReward('test-uuid');

      expect(result.canClaim).toBe(true);
      expect(result.streak).toEqual(mockStreak);
    });

    it('should throw BadRequestException when uuid is empty', async () => {
      await expect(service.canClaimDailyReward('')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('claimDailyReward', () => {
    const TX = { marker: 'tx' };
    const ACCOUNTS = { toAccountId: 5, fromAccountId: 9 };
    const claimedStreak = { uuid: 'test-uuid', streak: 4 };

    // claimInTransaction stand-in: runs the grant like the repository would, on a fake tx.
    const claimWith = (reward: any, runs = 1) => {
      (streakService.claimInTransaction as jest.Mock).mockImplementation(
        async (_uuid: string, grant: any) => {
          events.push('tx:open');
          let result: any;
          for (let i = 0; i < runs; i += 1) {
            result = await grant(TX, {
              reward,
              claimDay: '2026-12-08',
              streak: claimedStreak,
            });
          }
          events.push('tx:commit');
          return result;
        },
      );
    };
    const predict = (reward: any) => {
      (streakService.getUserStreak as jest.Mock).mockResolvedValue({
        streak: 3,
      });
      (streakService.getRewardForStreak as jest.Mock).mockReturnValue(reward);
    };

    beforeEach(() => {
      starbank.resolveMintAccounts.mockResolvedValue(ACCOUNTS);
      starbank.pushBalanceToGame.mockImplementation(async () => {
        events.push('push');
      });
    });

    it('grants a box inside the transaction and returns the streak, reward and item', async () => {
      const reward = {
        day: 2,
        type: 'box',
        description: 'trainer_box',
        amount: 1,
      };
      predict(reward);
      claimWith(reward);
      (inventoryService.addItemToInventory as jest.Mock).mockResolvedValue({
        item: mockInventoryItem,
      });

      const result = await service.claimDailyReward('test-uuid');

      expect(inventoryService.addItemToInventory).toHaveBeenCalledWith(
        {
          uuid: 'test-uuid',
          itemId: 'trainer_box',
          itemData: undefined,
          itemType: 'box',
          amount: 1,
          sourceType: 'daily_reward',
        },
        TX,
      );
      expect(result.reward).toEqual(reward);
      expect(result.inventoryItems).toEqual([mockInventoryItem]);
      expect(starbank.mintRewardInTransaction).not.toHaveBeenCalled();
      expect(starbank.pushBalanceToGame).not.toHaveBeenCalled();
    });

    it('grants an item row with sourceType daily_reward', async () => {
      const reward = {
        day: 3,
        type: 'item',
        description: 'pixelmon:master_ball',
        amount: 2,
      };
      predict(reward);
      claimWith(reward);
      (inventoryService.addItemToInventory as jest.Mock).mockResolvedValue({
        item: mockInventoryItem,
      });

      await service.claimDailyReward('test-uuid');

      expect(inventoryService.addItemToInventory).toHaveBeenCalledWith(
        expect.objectContaining({
          itemId: 'pixelmon:master_ball',
          itemType: 'item',
          amount: 2,
          sourceType: 'daily_reward',
        }),
        TX,
      );
    });

    it('grants a pokemon row carrying its spec in itemData', async () => {
      const reward = {
        day: 1,
        type: 'pokemon',
        description: 'Vulpix form:alolan',
        amount: 1,
      };
      predict(reward);
      claimWith(reward);
      (inventoryService.addItemToInventory as jest.Mock).mockResolvedValue({
        item: mockInventoryItem,
      });

      await service.claimDailyReward('test-uuid');

      expect(inventoryService.addItemToInventory).toHaveBeenCalledWith(
        expect.objectContaining({
          itemId: 'Vulpix form:alolan',
          itemData: 'Vulpix form:alolan',
          itemType: 'pokemon',
          sourceType: 'daily_reward',
        }),
        TX,
      );
    });

    it('mints money as RECOMPENSA with the day key on the same tx, then pushes after commit', async () => {
      const reward = {
        day: 4,
        type: 'money',
        description: 'money',
        amount: 500,
      };
      predict(reward);
      claimWith(reward);
      starbank.mintRewardInTransaction.mockImplementation(async () => {
        events.push('mint');
        return { transactionId: 7, replayed: false };
      });

      const result = await service.claimDailyReward('test-uuid');

      expect(starbank.mintRewardInTransaction).toHaveBeenCalledWith(TX, {
        toAccountId: 5,
        fromAccountId: 9,
        amount: 500,
        reason: 'Racha Arcade día 4',
        idempotencyKey: 'streak:test-uuid:2026-12-08',
      });
      expect(events).toEqual(['tx:open', 'mint', 'tx:commit', 'push']);
      expect(result.inventoryItems).toBeUndefined();
      expect(inventoryService.addItemToInventory).not.toHaveBeenCalled();
    });

    it('makes no StarBank pool call while the transaction is open', async () => {
      const reward = {
        day: 4,
        type: 'money',
        description: 'money',
        amount: 500,
      };
      predict(reward);
      claimWith(reward);
      starbank.mintRewardInTransaction.mockResolvedValue({
        transactionId: 7,
        replayed: false,
      });
      starbank.resolveMintAccounts.mockImplementation(async () => {
        events.push('resolve');
        return ACCOUNTS;
      });

      await service.claimDailyReward('test-uuid');

      // The only pool read (account ids) happens before the transaction opens.
      expect(events.indexOf('resolve')).toBeLessThan(events.indexOf('tx:open'));
      expect(starbank.resolveMintAccounts).toHaveBeenCalledTimes(1);
    });

    it('does not push the balance when the mint throws', async () => {
      const reward = {
        day: 4,
        type: 'money',
        description: 'money',
        amount: 500,
      };
      predict(reward);
      claimWith(reward);
      starbank.mintRewardInTransaction.mockRejectedValue(new Error('ledger'));

      await expect(service.claimDailyReward('test-uuid')).rejects.toThrow(
        'ledger',
      );
      expect(starbank.pushBalanceToGame).not.toHaveBeenCalled();
    });

    it('a replayed mint key is a 409 with the code and no push', async () => {
      const reward = {
        day: 4,
        type: 'money',
        description: 'money',
        amount: 500,
      };
      predict(reward);
      claimWith(reward);
      starbank.mintRewardInTransaction.mockResolvedValue({
        transactionId: 7,
        replayed: true,
      });

      const failure = (await service
        .claimDailyReward('test-uuid')
        .catch((error: unknown) => error)) as ConflictException;

      expect(failure).toBeInstanceOf(ConflictException);
      expect(failure.getResponse()).toMatchObject({
        code: 'ARCADE_STREAK_ALREADY_CLAIMED',
      });
      expect(starbank.pushBalanceToGame).not.toHaveBeenCalled();
    });

    it('a missing MAIN account is a generic 409 before the lock is taken', async () => {
      const reward = {
        day: 4,
        type: 'money',
        description: 'money',
        amount: 500,
      };
      predict(reward);
      starbank.resolveMintAccounts.mockResolvedValue(null);

      const failure = (await service
        .claimDailyReward('test-uuid')
        .catch((error: unknown) => error)) as ConflictException;

      expect(failure).toBeInstanceOf(ConflictException);
      expect(failure.getResponse()).not.toHaveProperty('code');
      expect(streakService.claimInTransaction).not.toHaveBeenCalled();
    });

    it('a missing MAIN account does not block a non-money reward', async () => {
      const reward = {
        day: 2,
        type: 'box',
        description: 'trainer_box',
        amount: 1,
      };
      predict(reward);
      starbank.resolveMintAccounts.mockResolvedValue(null);
      claimWith(reward);
      (inventoryService.addItemToInventory as jest.Mock).mockResolvedValue({
        item: mockInventoryItem,
      });

      await expect(
        service.claimDailyReward('test-uuid'),
      ).resolves.toBeDefined();
    });

    it('rejects a retired reward type (coins) so the transaction rolls back', async () => {
      const reward = {
        day: 4,
        type: 'coins',
        description: 'coins',
        amount: 500,
      };
      predict(reward);
      claimWith(reward);

      await expect(service.claimDailyReward('test-uuid')).rejects.toThrow(
        'Unsupported daily reward type: coins',
      );
      expect(starbank.pushBalanceToGame).not.toHaveBeenCalled();
    });

    it('a grant run twice (deadlock retry) yields one inventory item', async () => {
      const reward = {
        day: 2,
        type: 'box',
        description: 'trainer_box',
        amount: 1,
      };
      predict(reward);
      claimWith(reward, 2);
      (inventoryService.addItemToInventory as jest.Mock).mockResolvedValue({
        item: mockInventoryItem,
      });

      const result = await service.claimDailyReward('test-uuid');

      expect(inventoryService.addItemToInventory).toHaveBeenCalledTimes(2);
      expect(result.inventoryItems).toHaveLength(1);
    });

    it('propagates the 409 from the claim gate without granting', async () => {
      predict({ day: 2, type: 'box', description: 'trainer_box', amount: 1 });
      (streakService.claimInTransaction as jest.Mock).mockRejectedValue(
        new ConflictException({ code: 'ARCADE_STREAK_ALREADY_CLAIMED' }),
      );

      await expect(
        service.claimDailyReward('test-uuid'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(inventoryService.addItemToInventory).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when uuid is empty', async () => {
      await expect(service.claimDailyReward('')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('resetUserStreak', () => {
    it('should reset user streak when reset succeeds', async () => {
      (streakService.resetUserStreak as jest.Mock).mockResolvedValue({
        success: true,
      });

      await service.resetUserStreak('test-uuid');

      expect(streakService.resetUserStreak).toHaveBeenCalledWith('test-uuid');
    });

    it('should throw NotFoundException when reset fails', async () => {
      (streakService.resetUserStreak as jest.Mock).mockResolvedValue({
        success: false,
      });

      await expect(service.resetUserStreak('test-uuid')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException when uuid is empty', async () => {
      await expect(service.resetUserStreak('')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('getStreakStats', () => {
    it('should return streak stats', async () => {
      (streakService.getStreakStats as jest.Mock).mockResolvedValue(mockStreak);

      const result = await service.getStreakStats('test-uuid');

      expect(streakService.getStreakStats).toHaveBeenCalledWith('test-uuid');
      expect(result).toEqual(mockStreak);
    });

    it('should throw BadRequestException when uuid is empty', async () => {
      await expect(service.getStreakStats('')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('updateLastBanner', () => {
    it('should update last banner', async () => {
      (streakService.updateLastBanner as jest.Mock).mockResolvedValue(
        mockStreak,
      );

      const result = await service.updateLastBanner(
        'test-uuid',
        'spring_banner',
      );

      expect(streakService.updateLastBanner).toHaveBeenCalledWith(
        'test-uuid',
        'spring_banner',
      );
      expect(result).toEqual(mockStreak);
    });

    it('should throw BadRequestException when uuid or banner is empty', async () => {
      await expect(service.updateLastBanner('', 'banner')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.updateLastBanner('uuid', '')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('getUserInventory', () => {
    it('should return user inventory', async () => {
      const inventory = { items: [mockInventoryItem], total: 1 };
      (inventoryService.getUserInventory as jest.Mock).mockResolvedValue(
        inventory,
      );

      const result = await service.getUserInventory('test-uuid');

      expect(inventoryService.getUserInventory).toHaveBeenCalledWith(
        'test-uuid',
      );
      expect(result).toEqual(inventory);
    });

    it('should throw BadRequestException when uuid is empty', async () => {
      await expect(service.getUserInventory('')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('getDeliveries', () => {
    it('passes uuid, page and limit through to the inventory service', async () => {
      const response = { items: [], total: 0, page: 2, limit: 20 };
      (inventoryService.getDeliveries as jest.Mock).mockResolvedValue(response);

      const result = await service.getDeliveries('uuid-1', 2, 20);

      expect(inventoryService.getDeliveries).toHaveBeenCalledWith(
        'uuid-1',
        2,
        20,
      );
      expect(result).toBe(response);
    });
  });

  describe('getUserItem', () => {
    it('should return specific inventory item', async () => {
      (inventoryService.getUserItem as jest.Mock).mockResolvedValue(
        mockInventoryItem,
      );

      const result = await service.getUserItem('test-uuid', 'lootbox_basic');

      expect(inventoryService.getUserItem).toHaveBeenCalledWith(
        'test-uuid',
        'lootbox_basic',
      );
      expect(result).toEqual(mockInventoryItem);
    });

    it('should return null when item not found', async () => {
      (inventoryService.getUserItem as jest.Mock).mockResolvedValue(null);

      const result = await service.getUserItem('test-uuid', 'unknown');

      expect(result).toBeNull();
    });

    it('should throw BadRequestException when uuid or itemId is empty', async () => {
      await expect(service.getUserItem('', 'item-1')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.getUserItem('uuid', '')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('addItemToInventory', () => {
    it('should add item and return the created item', async () => {
      (inventoryService.addItemToInventory as jest.Mock).mockResolvedValue({
        item: mockInventoryItem,
      });

      const result = await service.addItemToInventory({
        uuid: 'test-uuid',
        itemId: 'lootbox_basic',
        itemType: 'lootbox',
        amount: 1,
      });

      expect(inventoryService.addItemToInventory).toHaveBeenCalled();
      expect(result).toEqual(mockInventoryItem);
    });

    it('should throw BadRequestException when required fields missing', async () => {
      await expect(
        service.addItemToInventory({
          uuid: '',
          itemId: 'x',
          itemType: 'lootbox',
          amount: 1,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('consumeInventoryItem', () => {
    it('should consume item and return result', async () => {
      (inventoryService.consumeItem as jest.Mock).mockResolvedValue({
        success: true,
        item: mockInventoryItem,
        consumed: 1,
      });

      const result = await service.consumeInventoryItem(
        'test-uuid',
        'lootbox_basic',
        1,
      );

      expect(inventoryService.consumeItem).toHaveBeenCalledWith(
        'test-uuid',
        'lootbox_basic',
        1,
      );
      expect(result.consumed).toBe(1);
    });

    it('should throw BadRequestException when consume fails', async () => {
      (inventoryService.consumeItem as jest.Mock).mockResolvedValue({
        success: false,
        item: null,
        consumed: 0,
      });

      await expect(
        service.consumeInventoryItem('test-uuid', 'lootbox_basic', 1),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when amount < 1', async () => {
      await expect(
        service.consumeInventoryItem('test-uuid', 'item-1', 0),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('removeInventoryItem', () => {
    it('should remove item when successful', async () => {
      (inventoryService.removeItem as jest.Mock).mockResolvedValue({
        success: true,
      });

      await service.removeInventoryItem('test-uuid', 'lootbox_basic');

      expect(inventoryService.removeItem).toHaveBeenCalledWith(
        'test-uuid',
        'lootbox_basic',
      );
    });

    it('should throw BadRequestException when remove fails', async () => {
      (inventoryService.removeItem as jest.Mock).mockResolvedValue({
        success: false,
      });

      await expect(
        service.removeInventoryItem('test-uuid', 'lootbox_basic'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getLootboxConfig', () => {
    it('should return lootbox configuration', async () => {
      const config = { boxes: [{ id: 'basic' }] };
      (lootboxService.getLootboxConfig as jest.Mock).mockResolvedValue(config);

      const result = await service.getLootboxConfig();

      expect(lootboxService.getLootboxConfig).toHaveBeenCalledTimes(1);
      expect(result).toEqual(config);
    });
  });

  describe('openLootbox', () => {
    it('should open lootbox and return prize', async () => {
      (lootboxService.openLootBox as jest.Mock).mockResolvedValue({
        item: mockInventoryItem,
        spinnerItems: [mockInventoryItem],
        winningPosition: 3,
      });

      const result = await service.openLootbox('test-uuid', 'basic');

      expect(lootboxService.openLootBox).toHaveBeenCalledWith({
        uuid: 'test-uuid',
        boxId: 'basic',
      });
      expect(result.item).toEqual(mockInventoryItem);
    });

    it('should throw a 404 NotFoundException with no code when the box is unknown', async () => {
      (lootboxService.openLootBox as jest.Mock).mockResolvedValue(null);

      const error = await service
        .openLootbox('test-uuid', 'nope')
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(NotFoundException);
      expect((error as NotFoundException).getStatus()).toBe(404);
      expect(
        (error as NotFoundException).getResponse() as Record<string, unknown>,
      ).not.toHaveProperty('code');
    });

    it('should throw BadRequestException when uuid or lootboxType is empty', async () => {
      await expect(service.openLootbox('', 'basic')).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.openLootbox('uuid', '')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('giveLootbox', () => {
    it('should give lootbox to user', async () => {
      (lootboxService.giveLootbox as jest.Mock).mockResolvedValue({
        success: true,
      });

      await service.giveLootbox('test-uuid', 'basic', 1);

      expect(lootboxService.giveLootbox).toHaveBeenCalledWith(
        'test-uuid',
        'basic',
        1,
      );
    });

    it('should throw BadRequestException when give fails', async () => {
      (lootboxService.giveLootbox as jest.Mock).mockResolvedValue({
        success: false,
        message: 'Lootbox not available',
      });

      await expect(
        service.giveLootbox('test-uuid', 'basic', 1),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when amount < 1', async () => {
      await expect(
        service.giveLootbox('test-uuid', 'basic', 0),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getCompleteUserData', () => {
    it('should return streak, inventory and inventoryStats in parallel', async () => {
      const inventory = { items: [], total: 0 };
      const stats = { totalItems: 0, itemsByType: {}, itemsByRarity: {} };
      (streakService.getUserStreak as jest.Mock).mockResolvedValue(mockStreak);
      (inventoryService.getUserInventory as jest.Mock).mockResolvedValue(
        inventory,
      );
      (inventoryService.getInventoryStats as jest.Mock).mockResolvedValue(
        stats,
      );

      const result = await service.getCompleteUserData('test-uuid');

      expect(result.streak).toEqual(mockStreak);
      expect(result.inventory).toEqual(inventory);
      expect(result.inventoryStats).toEqual(stats);
    });

    it('should throw BadRequestException when uuid is empty', async () => {
      await expect(service.getCompleteUserData('')).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});

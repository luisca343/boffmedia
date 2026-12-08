import {
  Injectable,
  OnModuleInit,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ApiErrorCode } from '@/common/errors/error-codes.generated';
import { StreakService } from './services/streak.service';
import { InventoryService, ClaimItemData } from './services/inventory.service';
import { LootboxService } from './services/lootbox.service';
import { WingullFacadeService } from '../wingull/wingull.facade.service';
import { StarbankFacadeService } from '../starbank/starbank.facade.service';
import { ArcadeStreak } from './entities/arcade-streak.entity';
import {
  ArcadeInventoryItem,
  ItemRarity,
} from './entities/arcade-inventory.entity';
import { OpenLootBoxDto, OpenLootBoxResponseDto } from './dto/lottbox.dto';
import { loadRewardsConfig } from '../_main/_config/daily-rewards.config';
import { ArcadeInventoryResponse } from './entities/inventory-response.entity';
import { ArcadeDeliveriesResponse } from './entities/arcade-delivery.entity';
import { LootboxConfigEntity } from './entities/lootbox-config.entity';
import { DailyRewardsConfig } from './entities/daily-rewards.entity';
import { Logger } from 'nestjs-pino';

@Injectable()
export class ArcadeFacadeService implements OnModuleInit {
  constructor(
    private readonly logger: Logger,

    private readonly streakService: StreakService,
    private readonly inventoryService: InventoryService,
    private readonly lootboxService: LootboxService,
    private readonly wingullFacadeService: WingullFacadeService,
    private readonly starbankFacadeService: StarbankFacadeService,
  ) {}

  async onModuleInit() {
    // Initialize any required data or configurations
    this.logger.log('ArcadeFacadeService initialized');
  }

  // ==================== STREAK MANAGEMENT ====================
  async getRewardsBanner(): Promise<DailyRewardsConfig> {
    return loadRewardsConfig();
  }

  async getUserStreak(uuid: string): Promise<ArcadeStreak> {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }

    return this.streakService.getUserStreak(uuid);
  }

  async canClaimDailyReward(
    uuid: string,
  ): Promise<{ canClaim: boolean; streak: ArcadeStreak }> {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }

    return this.streakService.canClaimReward(uuid);
  }

  async claimDailyReward(uuid: string): Promise<{
    streak: ArcadeStreak;
    reward: any;
    inventoryItems?: ArcadeInventoryItem[];
  }> {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }

    // Everything that needs an ordinary pool read happens BEFORE the claim transaction takes
    // the streak row's lock: ensure the row exists, predict today's reward, and resolve the
    // StarBank accounts a money reward will mint into.
    const current = await this.streakService.getUserStreak(uuid);
    const predicted = this.streakService.getRewardForStreak(current.streak + 1);
    const accounts = await this.starbankFacadeService.resolveMintAccounts(uuid);
    if (predicted?.type === 'money' && !accounts) {
      throw new ConflictException(
        'The player has no StarBank main account to receive the reward',
      );
    }

    // The grant returns its own result: a deadlock retry runs it again, so nothing is
    // accumulated outside it. Inside, only statements on `tx` (no pool reads).
    const claimed = await this.streakService.claimInTransaction(
      uuid,
      async (tx, { reward, claimDay }) => {
        switch (reward.type) {
          case 'box':
          case 'item':
          case 'pokemon': {
            const { item } = await this.inventoryService.addItemToInventory(
              {
                uuid,
                itemId: reward.description,
                // A pokemon reward carries its spec ('Vulpix form:alolan') for the delivery.
                itemData:
                  reward.type === 'pokemon' ? reward.description : undefined,
                itemType: reward.type,
                amount: reward.amount,
                sourceType: 'daily_reward',
              },
              tx,
            );
            return { reward, inventoryItems: [item], mintedMoney: false };
          }
          case 'money': {
            if (!accounts) {
              throw new ConflictException(
                'The player has no StarBank main account to receive the reward',
              );
            }
            // The mint is the LAST statement: its ledger row and balances commit with the
            // streak increment, and a replayed key means this day was already paid.
            const minted =
              await this.starbankFacadeService.mintRewardInTransaction(tx, {
                ...accounts,
                amount: reward.amount,
                reason: `Racha Arcade día ${reward.day}`,
                idempotencyKey: `streak:${uuid}:${claimDay}`,
              });
            if (minted.replayed) {
              throw new ConflictException({
                message: 'Daily reward already claimed today',
                code: ApiErrorCode.ARCADE_STREAK_ALREADY_CLAIMED,
                userMessage: 'Ya has reclamado la recompensa de hoy.',
              });
            }
            return {
              reward,
              inventoryItems: [] as ArcadeInventoryItem[],
              mintedMoney: true,
            };
          }
          default:
            throw new Error(
              `Unsupported daily reward type: ${String(reward.type)}`,
            );
        }
      },
    );

    // After the commit: the game mirrors the new balance (never throws).
    if (claimed.mintedMoney) {
      await this.starbankFacadeService.pushBalanceToGame(uuid);
    }

    const streak = await this.streakService.getUserStreak(uuid);

    return {
      streak,
      reward: claimed.reward,
      inventoryItems:
        claimed.inventoryItems.length > 0 ? claimed.inventoryItems : undefined,
    };
  }

  async resetUserStreak(uuid: string): Promise<void> {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }

    const result = await this.streakService.resetUserStreak(uuid);

    if (!result.success) {
      throw new NotFoundException('Streak not found or could not be reset');
    }
  }

  async getStreakStats(uuid: string): Promise<ArcadeStreak> {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }

    return this.streakService.getStreakStats(uuid);
  }

  async updateLastBanner(uuid: string, banner: string): Promise<ArcadeStreak> {
    if (!uuid || !banner) {
      throw new BadRequestException('UUID and banner are required');
    }

    return this.streakService.updateLastBanner(uuid, banner);
  }

  // ==================== INVENTORY MANAGEMENT ====================

  async getUserInventory(uuid: string): Promise<ArcadeInventoryResponse> {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }

    return this.inventoryService.getUserInventory(uuid);
  }

  async getDeliveries(
    uuid: string,
    page: number,
    limit: number,
  ): Promise<ArcadeDeliveriesResponse> {
    return this.inventoryService.getDeliveries(uuid, page, limit);
  }

  async getUserItem(
    uuid: string,
    itemId: string,
  ): Promise<ArcadeInventoryItem | null> {
    if (!uuid || !itemId) {
      throw new BadRequestException('UUID and item ID are required');
    }

    return this.inventoryService.getUserItem(uuid, itemId);
  }

  async addItemToInventory(itemData: {
    uuid: string;
    itemId: string;
    itemType: string;
    amount: number;
    rarity?: ItemRarity;
    sourceType?: string;
  }): Promise<ArcadeInventoryItem> {
    if (!itemData.uuid || !itemData.itemId || !itemData.itemType) {
      throw new BadRequestException(
        'UUID, item ID, and item type are required',
      );
    }

    const claimData: ClaimItemData = {
      uuid: itemData.uuid,
      itemId: itemData.itemId,
      itemType: itemData.itemType,
      amount: itemData.amount || 1,
      rarity: itemData.rarity || 'common',
      sourceType: itemData.sourceType || 'manual',
    };

    const result = await this.inventoryService.addItemToInventory(claimData);
    return result.item;
  }

  async consumeInventoryItem(
    uuid: string,
    itemId: string,
    amount: number = 1,
  ): Promise<{
    item: ArcadeInventoryItem | null;
    consumed: number;
  }> {
    if (!uuid || !itemId) {
      throw new BadRequestException('UUID and item ID are required');
    }

    if (amount < 1) {
      throw new BadRequestException('Amount must be greater than 0');
    }

    const result = await this.inventoryService.consumeItem(
      uuid,
      itemId,
      amount,
    );

    if (!result.success) {
      throw new BadRequestException('Failed to consume item');
    }

    return {
      item: result.item,
      consumed: result.consumed,
    };
  }

  async removeInventoryItem(uuid: string, itemId: string): Promise<void> {
    if (!uuid || !itemId) {
      throw new BadRequestException('UUID and item ID are required');
    }

    const result = await this.inventoryService.removeItem(uuid, itemId);

    if (!result.success) {
      throw new BadRequestException('Failed to remove item');
    }
  }

  async getInventoryStats(uuid: string): Promise<{
    totalItems: number;
    itemsByType: Record<string, number>;
    itemsByRarity: Record<string, number>;
  }> {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }

    return this.inventoryService.getInventoryStats(uuid);
  }

  async getInventoryItemsByType(
    uuid: string,
    itemType: string,
  ): Promise<ArcadeInventoryItem[]> {
    if (!uuid || !itemType) {
      throw new BadRequestException('UUID and item type are required');
    }

    return this.inventoryService.getItemsByType(uuid, itemType);
  }

  async getInventoryItemsByRarity(
    uuid: string,
    rarity: string,
  ): Promise<ArcadeInventoryItem[]> {
    if (!uuid || !rarity) {
      throw new BadRequestException('UUID and rarity are required');
    }

    return this.inventoryService.getItemsByRarity(uuid, rarity);
  }

  async markItemAsUsed(
    uuid: string,
    itemId: string,
  ): Promise<ArcadeInventoryItem> {
    if (!uuid || !itemId) {
      throw new BadRequestException('UUID and item ID are required');
    }

    return this.inventoryService.markItemAsUsed(uuid, itemId);
  }

  // ==================== LOOTBOX MANAGEMENT ====================

  async getLootboxConfig(): Promise<LootboxConfigEntity> {
    return this.lootboxService.getLootboxConfig();
  }

  async openLootbox(
    uuid: string,
    lootboxType: string,
  ): Promise<OpenLootBoxResponseDto> {
    if (!uuid || !lootboxType) {
      throw new BadRequestException('UUID and lootbox type are required');
    }

    const openLootBoxDto: OpenLootBoxDto = {
      uuid,
      boxId: lootboxType,
    };

    const lootboxResult = await this.lootboxService.openLootBox(openLootBoxDto);
    if (!lootboxResult) {
      throw new NotFoundException('Lootbox not found');
    }

    return {
      item: lootboxResult.item,
      spinnerItems: lootboxResult.spinnerItems || [],
      winningPosition: lootboxResult.winningPosition || 0,
    };
  }

  async giveLootbox(
    uuid: string,
    lootboxType: string,
    amount: number = 1,
  ): Promise<void> {
    if (!uuid || !lootboxType) {
      throw new BadRequestException('UUID and lootbox type are required');
    }

    if (amount < 1) {
      throw new BadRequestException('Amount must be greater than 0');
    }

    const result = await this.lootboxService.giveLootbox(
      uuid,
      lootboxType,
      amount,
    );

    if (!result.success) {
      throw new BadRequestException(result.message || 'Failed to give lootbox');
    }
  }

  // ==================== PRIVATE HELPER METHODS ====================

  /**
   * Gets display name for an item (can be enhanced with item registry)
   */
  private getItemDisplayName(itemId: string): string {
    // Format item ID to a readable display name
    return itemId
      .replace(/[_-]/g, ' ')
      .replace(/\b\w/g, (l) => l.toUpperCase());
  }

  /**
   * Gets lore for an item (can be enhanced with item registry)
   */
  private getItemLore(itemId: string): string[] {
    return ['§7Claimed from Arcade System', '§8Item ID: ' + itemId];
  }

  async claimMultipleItems(
    uuid: string,
    items: ClaimItemData[],
  ): Promise<ArcadeInventoryItem[]> {
    if (!uuid || !items || items.length === 0) {
      throw new BadRequestException('UUID and items array are required');
    }

    const claimedItems: ArcadeInventoryItem[] = [];

    for (const itemData of items) {
      const claimData: ClaimItemData = {
        ...itemData,
        uuid, // Ensure UUID is set
      };

      const result = await this.inventoryService.addItemToInventory(claimData);
      claimedItems.push(result.item);
    }

    return claimedItems;
  }

  async getCompleteUserData(uuid: string): Promise<{
    streak: ArcadeStreak;
    inventory: ArcadeInventoryResponse;
    inventoryStats: {
      totalItems: number;
      itemsByType: Record<string, number>;
      itemsByRarity: Record<string, number>;
    };
  }> {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }

    const [streak, inventory, inventoryStats] = await Promise.all([
      this.streakService.getUserStreak(uuid),
      this.inventoryService.getUserInventory(uuid),
      this.inventoryService.getInventoryStats(uuid),
    ]);

    return {
      streak,
      inventory,
      inventoryStats,
    };
  }
}

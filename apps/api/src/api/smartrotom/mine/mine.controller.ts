import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  HttpStatus,
} from '@nestjs/common';
import { Public } from '@api/_utils/decorators/public.decorator';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBody,
  ApiOkResponse,
  getSchemaPath,
  ApiExtraModels,
} from '@nestjs/swagger';
import { MineFacadeService } from './mine.facade.service';
import { PlayGameDto } from './dto/play-game.dto';
import { ClaimRewardsDto } from './dto/claim-rewards.dto';
import { HistoryQueryDto } from './dto/history-query.dto';
import { MineReward } from './entities/mine-reward.entity';
import { EndGameDto } from './dto/game-reward.dto';
import { EnergyStatus } from './entities/energy-status.entity';
import { GameStartResponse } from './entities/game-start-response.entity';
import { GameEndResponse } from './entities/game-end-response.entity';
import { RewardsByType } from './entities/rewards-by-type.entity';
import { DropRateEntry, DropRates } from './entities/drop-rates.entity';
import { PlayerHistory } from './entities/history-entry.entity';
import { RankingEntry } from './entities/ranking-entry.entity';
import { UnclaimedItem } from './entities/unclaimed-item.entity';
import { ClaimResponse } from './entities/claim-response.entity';
import { PlayerStatistics } from './entities/player-statistics.entity';
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { RequireSession } from '@api/_utils/decorators/require-session.decorator';

@ApiTags('SmartRotom | Mine')
// Leaderboards and reward tables are public; playing, ending a run and claiming
// rewards move a player's energy and money, so they run on the session's uuid.
@Public()
@Controller('smartrotom/mine')
export class MineController {
  constructor(private readonly mineFacadeService: MineFacadeService) {}
  // ownership-ok: OWNER DECISION 2026-09-05 -- a player's energy, haul history and
  // pending unclaimed rewards are NOT visible to other players. The class-level
  // @Public() on this controller covers the leaderboards and reward tables its own
  // comment names; these three are per-player state and were never in that set.
  // The path uuid is discarded and the service is called with @CurrentMcUuid().
  @RequireSession()
  @Get('energy/:uuid')
  @ApiOperation({ summary: 'Get energy status for a player' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Energy status retrieved successfully.',
    type: EnergyStatus,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Player not found.',
  })
  @ApiParam({ name: 'uuid', description: 'Player UUID' })
  async getEnergy(
    @Param('uuid') _pathUuid: string,
    @CurrentMcUuid() uuid: string,
  ) {
    return await this.mineFacadeService.getPlayerEnergy(uuid);
  }

  // ==================== GAME ENDPOINTS ====================

  @RequireSession()
  @Post('play')
  @ApiOperation({ summary: 'Start a new mining game' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Game started successfully.',
    type: GameStartResponse,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Insufficient energy or invalid request.',
  })
  @ApiBody({ type: PlayGameDto })
  async play(@Body() body: PlayGameDto, @CurrentMcUuid() uuid: string) {
    // The player is the session, not `body.uuid`: this spends energy and, at
    // endgame, pays out.
    return await this.mineFacadeService.playGame({ ...body, uuid });
  }

  @RequireSession()
  @Post('endgame')
  @ApiOperation({ summary: 'End a mining game and submit rewards' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Game ended and rewards processed successfully.',
    type: GameEndResponse,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid game data or rewards.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: "This round's haul is already saved.",
  })
  @ApiBody({ type: EndGameDto })
  async endGame(@Body() body: EndGameDto, @CurrentMcUuid() uuid: string) {
    return await this.mineFacadeService.endGame({ ...body, uuid });
  }

  // ==================== REWARD ENDPOINTS ====================

  @Get('rewards')
  @ApiOperation({ summary: 'Get all available rewards' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Rewards retrieved successfully.',
    type: [MineReward],
  })
  async getRewards() {
    return await this.mineFacadeService.getAllRewards();
  }

  @Get('rewardsbytype')
  @ApiOperation({ summary: 'Get rewards grouped by type' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Rewards by type retrieved successfully.',
    type: RewardsByType,
  })
  async getRewardsByType() {
    return await this.mineFacadeService.getRewardsByType();
  }

  @Get('rewards/droprates')
  @ApiOperation({ summary: 'Get reward drop rates' })
  @ApiExtraModels(DropRateEntry)
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Drop rates retrieved successfully.',
    type: DropRates,
  })
  async getRewardDropRates() {
    return await this.mineFacadeService.getRewardDropRates();
  }
  // ownership-ok: OWNER DECISION 2026-09-05 -- a player's energy, haul history and
  // pending unclaimed rewards are NOT visible to other players. The class-level
  // @Public() on this controller covers the leaderboards and reward tables its own
  // comment names; these three are per-player state and were never in that set.
  // The path uuid is discarded and the service is called with @CurrentMcUuid().
  @RequireSession()
  @Get('history/:uuid')
  @ApiOperation({ summary: 'Get game history for a player' })
  @ApiExtraModels(PlayerHistory)
  @ApiOkResponse({
    description: 'Player history retrieved successfully.',
    schema: {
      type: 'object',
      example: {
        '1': [
          {
            id: 1,
            itemId: 'teras:gema_verde',
            itemName: 'Gema Verde',
            value: 10000,
            claimed: 0,
            date: '2025-06-29T09:40:58.000Z',
          },
        ],
        '2': [
          {
            id: 2,
            itemId: 'teras:gema_blanca',
            itemName: 'Gema Blanca',
            value: 7500,
            claimed: 0,
            date: '2025-06-29T09:41:36.000Z',
          },
          {
            id: 2,
            itemId: 'teras:gema_prisma',
            itemName: 'Gema Prisma',
            value: 7500,
            claimed: 0,
            date: '2025-06-29T09:41:36.000Z',
          },
        ],
      },
      additionalProperties: {
        type: 'array',
        items: { $ref: getSchemaPath(PlayerHistory) },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Player not found.',
  })
  @ApiParam({ name: 'uuid', description: 'Player UUID' })
  @ApiQuery({
    name: 'limit',
    required: false,
    description:
      'Rounds per page (1-50). Omit both params for the whole history.',
  })
  @ApiQuery({
    name: 'before',
    required: false,
    description: 'Only rounds with an id lower than this one',
  })
  async getHistory(
    @Param('uuid') _pathUuid: string,
    @CurrentMcUuid() uuid: string,
    @Query() query: HistoryQueryDto,
  ) {
    const { limit, before } = query;
    const page =
      limit === undefined && before === undefined
        ? undefined
        : { limit: limit ?? 50, before };
    return await this.mineFacadeService.getPlayerHistory(uuid, page);
  }

  @Get('ranking')
  @ApiOperation({ summary: 'Get player rankings' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Rankings retrieved successfully.',
    type: [RankingEntry],
  })
  async getRanking() {
    return await this.mineFacadeService.getPlayerRanking();
  }

  // ownership-ok: public by design - GET ranking already publishes rank and total
  // value for every player.
  @Get('rank/:uuid')
  @ApiOperation({ summary: 'Get specific player rank' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Player rank retrieved successfully.',
    schema: {
      type: 'object',
      properties: {
        rank: { type: 'number', example: 1 },
        totalValue: { type: 'number', example: 25100 },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Player not found in rankings.',
  })
  @ApiParam({ name: 'uuid', description: 'Player UUID' })
  async getPlayerRank(@Param('uuid') uuid: string) {
    const rank = await this.mineFacadeService.getPlayerRank(uuid);
    if (!rank) {
      throw new Error('Player not found in rankings');
    }
    return rank;
  }
  // ownership-ok: OWNER DECISION 2026-09-05 -- a player's energy, haul history and
  // pending unclaimed rewards are NOT visible to other players. The class-level
  // @Public() on this controller covers the leaderboards and reward tables its own
  // comment names; these three are per-player state and were never in that set.
  // The path uuid is discarded and the service is called with @CurrentMcUuid().
  @RequireSession()
  @Get('unclaimed/:uuid')
  @ApiOperation({ summary: 'Get unclaimed rewards for a player' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Unclaimed rewards retrieved successfully.',
    type: [UnclaimedItem],
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Player not found.',
  })
  @ApiParam({ name: 'uuid', description: 'Player UUID' })
  async getUnclaimed(
    @Param('uuid') _pathUuid: string,
    @CurrentMcUuid() uuid: string,
  ) {
    return await this.mineFacadeService.getUnclaimedRewards(uuid);
  }

  @RequireSession()
  @Post('claim')
  @ApiOperation({ summary: 'Claim all unclaimed rewards for a player' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Rewards claimed successfully.',
    type: ClaimResponse,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Player not found.',
  })
  @ApiBody({ type: ClaimRewardsDto })
  async claim(@Body() body: ClaimRewardsDto, @CurrentMcUuid() uuid: string) {
    return await this.mineFacadeService.claimRewards({ ...body, uuid });
  }

  // ownership-ok: public by design - the same totals as the public ranking.
  @Get('stats/:uuid')
  @ApiOperation({ summary: 'Get player statistics' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Player statistics retrieved successfully.',
    type: PlayerStatistics,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Player not found.',
  })
  @ApiParam({ name: 'uuid', description: 'Player UUID' })
  async getPlayerStatistics(@Param('uuid') uuid: string) {
    return await this.mineFacadeService.getPlayerStatistics(uuid);
  }

  // ==================== VALIDATION ENDPOINTS ====================

  // ownership-ok: public by design - returns a bare existence boolean, no fields.
  @Get('validate/player/:uuid')
  @ApiOperation({ summary: 'Validate if player exists' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Player validation result.',
    schema: {
      type: 'object',
      properties: {
        exists: { type: 'boolean', example: true },
      },
    },
  })
  @ApiParam({ name: 'uuid', description: 'Player UUID' })
  async validatePlayer(@Param('uuid') uuid: string) {
    return {
      exists: await this.mineFacadeService.validatePlayerExists(uuid),
    };
  }
}

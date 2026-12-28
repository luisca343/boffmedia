import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RolesGuard } from '@api/_utils/guards/roles.guard';
import { FullSessionGuard } from '@api/_utils/guards/full-session.guard';
import { Roles } from '@api/_utils/decorators/roles.decorator';
import { RequireSession } from '@api/_utils/decorators/require-session.decorator';
import { UserThrottlerGuard } from '@api/_utils/guards/user-throttler.guard';
import {
  CurrentMcUuid,
  CurrentUser,
  type AuthPrincipal,
} from '@api/_utils/decorators/current-user.decorator';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { BaseDto } from '@api/_utils/dto/base.dto';
import { MediaFacadeService } from './media.facade.service';
import { CreateMediaSourceDto, MediaSourceDto } from './dto/media-source.dto';
import { AccountsDto, WallConsentDto } from './dto/accounts.dto';
import {
  MediaFollowDto,
  FollowQueryDto,
  PutFollowDto,
} from './dto/library.dto';
import {
  ClearHistoryResultDto,
  HistoryEntryResponseDto,
  HistoryPageDto,
  HistoryQueryDto,
  ClearHistoryQueryDto,
  ImportHistoryDto,
  ImportHistoryResultDto,
  RecordHistoryDto,
  RecordHistoryResultDto,
} from './dto/history.dto';
import { MediaSettingsDto, UpdateMediaSettingsDto } from './dto/settings.dto';

/**
 * Curation (WINGULL2_ADMIN), the caller's own link state and library (follows,
 * history, settings). Library routes read the owner from @CurrentMcUuid() only. No class-level
 * @Public(): every route here needs a session, and the owner always comes from
 * it, never from a path, query or body.
 */
@ApiTags('SmartRotom | Media')
@ApiBearerAuth('JWT')
@Controller('smartrotom/media')
export class MediaController {
  constructor(private readonly media: MediaFacadeService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN)
  @RequireSession()
  @Get('admin/sources')
  @ApiOperation({ summary: 'List the curated sources (WINGULL2_ADMIN)' })
  @ApiResponse({ status: HttpStatus.OK, type: [MediaSourceDto] })
  listSources(): Promise<MediaSourceDto[]> {
    return this.media.listSources();
  }

  @UseGuards(JwtAuthGuard, RolesGuard, FullSessionGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN)
  @RequireSession()
  @Post('admin/sources')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Add a curated source after checking it exists upstream (WINGULL2_ADMIN)',
  })
  @ApiResponse({ status: HttpStatus.CREATED, type: MediaSourceDto })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'MEDIA_SOURCE_INVALID',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'MEDIA_SOURCE_DUPLICATE',
  })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'MEDIA_SOURCE_NOT_FOUND_UPSTREAM',
  })
  @ApiResponse({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description:
      'MEDIA_YOUTUBE_UNAVAILABLE, MEDIA_TWITCH_UNAVAILABLE or MEDIA_UPSTREAM_NOT_CONFIGURED',
  })
  addSource(
    @Body() dto: CreateMediaSourceDto,
    @CurrentUser() user: AuthPrincipal,
  ): Promise<MediaSourceDto> {
    return this.media.addSource(dto, user.userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard, FullSessionGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN)
  @RequireSession()
  @Delete('admin/sources/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a curated source (WINGULL2_ADMIN)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'MEDIA_SOURCE_NOT_FOUND',
  })
  removeSource(
    @Param('id', ParseIntPipe) id: number,
    // MinecraftMiddleware requires body.server on every non-GET under /smartrotom.
    @Body() _body: BaseDto,
  ): Promise<void> {
    return this.media.removeSource(id);
  }

  @RequireSession()
  @Get('me/accounts')
  @ApiOperation({ summary: 'Link state of the caller (no tokens, no scopes)' })
  @ApiResponse({ status: HttpStatus.OK, type: AccountsDto })
  myAccounts(@CurrentUser() user: AuthPrincipal): Promise<AccountsDto> {
    return this.media.myAccounts(user.userId);
  }

  @RequireSession()
  @Put('me/wall-consent')
  @ApiOperation({ summary: 'Show or hide the caller on the server wall' })
  @ApiResponse({ status: HttpStatus.OK, type: AccountsDto })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'MEDIA_TWITCH_NOT_LINKED',
  })
  @ApiResponse({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: 'MEDIA_TWITCH_UNAVAILABLE or MEDIA_UPSTREAM_NOT_CONFIGURED',
  })
  setWallConsent(
    @Body() dto: WallConsentDto,
    @CurrentUser() user: AuthPrincipal,
  ): Promise<AccountsDto> {
    return this.media.setWallConsent(user.userId, dto.enabled);
  }

  // ── library (P3) ─────────────────────────────────────────────────────────

  @RequireSession()
  @Get('follows')
  @ApiOperation({ summary: "The caller's followed channels, newest first" })
  @ApiResponse({ status: HttpStatus.OK, type: [MediaFollowDto] })
  listFollows(
    @Query() query: FollowQueryDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<MediaFollowDto[]> {
    return this.media.listFollows(uuid, query.provider);
  }

  @RequireSession()
  @Put('follows')
  @ApiOperation({
    summary: 'Follow a channel (idempotent)',
  })
  @ApiResponse({ status: HttpStatus.OK, type: MediaFollowDto })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'MEDIA_ITEM_INVALID',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'MEDIA_FOLLOW_LIMIT',
  })
  follow(
    @Body() dto: PutFollowDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<MediaFollowDto> {
    return this.media.follow(uuid, dto);
  }

  @RequireSession()
  @Delete('follows/:provider/:channelId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Unfollow a channel (idempotent)' })
  @ApiParam({ name: 'provider', enum: ['youtube', 'twitch'] })
  @ApiParam({ name: 'channelId', type: String })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'MEDIA_ITEM_INVALID',
  })
  unfollow(
    @Param('provider') provider: string,
    @Param('channelId') channelId: string,
    @Body() _body: BaseDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<void> {
    return this.media.unfollow(uuid, provider, channelId);
  }

  @RequireSession()
  @Get('history')
  @ApiOperation({ summary: "The caller's watch history, newest first" })
  @ApiResponse({ status: HttpStatus.OK, type: HistoryPageDto })
  listHistory(
    @Query() query: HistoryQueryDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<HistoryPageDto> {
    return this.media.listHistory(uuid, query);
  }

  @RequireSession()
  @Get('history/item/:provider/:itemKind/:itemId')
  @ApiOperation({ summary: 'History entry of one item, for resuming' })
  @ApiParam({ name: 'provider', enum: ['youtube', 'twitch'] })
  @ApiParam({ name: 'itemKind', enum: ['video', 'stream', 'clip'] })
  @ApiParam({ name: 'itemId', type: String })
  @ApiResponse({ status: HttpStatus.OK, type: HistoryEntryResponseDto })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'MEDIA_ITEM_INVALID',
  })
  historyItem(
    @Param('provider') provider: string,
    @Param('itemKind') itemKind: string,
    @Param('itemId') itemId: string,
    @CurrentMcUuid() uuid: string,
  ): Promise<HistoryEntryResponseDto> {
    return this.media.historyItem(uuid, provider, itemKind, itemId);
  }

  @UseGuards(UserThrottlerGuard)
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  @RequireSession()
  @Put('history')
  @ApiOperation({
    summary:
      'Record or update a watch position. While history is paused nothing is written',
  })
  @ApiResponse({ status: HttpStatus.OK, type: RecordHistoryResultDto })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'MEDIA_ITEM_INVALID',
  })
  recordHistory(
    @Body() dto: RecordHistoryDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<RecordHistoryResultDto> {
    return this.media.recordHistory(uuid, dto);
  }

  @RequireSession()
  @Delete('history/item/:provider/:itemKind/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove one item from the history' })
  @ApiParam({ name: 'provider', enum: ['youtube', 'twitch'] })
  @ApiParam({ name: 'itemKind', enum: ['video', 'stream', 'clip'] })
  @ApiParam({ name: 'itemId', type: String })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'MEDIA_ITEM_INVALID',
  })
  removeHistoryItem(
    @Param('provider') provider: string,
    @Param('itemKind') itemKind: string,
    @Param('itemId') itemId: string,
    @Body() _body: BaseDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<void> {
    return this.media.removeHistoryItem(uuid, provider, itemKind, itemId);
  }

  @RequireSession()
  @Delete('history')
  @ApiOperation({
    summary:
      'Clear the history of one app, or of both when no provider is given',
  })
  @ApiResponse({ status: HttpStatus.OK, type: ClearHistoryResultDto })
  clearHistory(
    @Query() query: ClearHistoryQueryDto,
    @Body() _body: BaseDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<ClearHistoryResultDto> {
    return this.media.clearHistory(uuid, query.provider);
  }

  @UseGuards(UserThrottlerGuard)
  @Throttle({ default: { ttl: 3_600_000, limit: 5 } })
  @RequireSession()
  @Post('history/import')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Import a device history once (up to 100 items). Idempotent; paused imports nothing',
  })
  @ApiResponse({ status: HttpStatus.OK, type: ImportHistoryResultDto })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'MEDIA_ITEM_INVALID when every item is invalid',
  })
  importHistory(
    @Body() dto: ImportHistoryDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<ImportHistoryResultDto> {
    return this.media.importHistory(uuid, dto);
  }

  @RequireSession()
  @Get('settings')
  @ApiOperation({ summary: "The caller's media settings (defaults if unset)" })
  @ApiResponse({ status: HttpStatus.OK, type: MediaSettingsDto })
  mediaSettings(@CurrentMcUuid() uuid: string): Promise<MediaSettingsDto> {
    return this.media.mediaSettings(uuid);
  }

  @RequireSession()
  @Patch('settings')
  @ApiOperation({ summary: 'Change the given media settings' })
  @ApiResponse({ status: HttpStatus.OK, type: MediaSettingsDto })
  updateMediaSettings(
    @Body() dto: UpdateMediaSettingsDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<MediaSettingsDto> {
    return this.media.updateMediaSettings(uuid, dto);
  }
}

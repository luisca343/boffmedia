import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '@api/_utils/decorators/public.decorator';
import { RequireSession } from '@api/_utils/decorators/require-session.decorator';
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { BaseDto } from '@api/_utils/dto/base.dto';
import { MediaFacadeService } from './media.facade.service';
import { ServerRailsDto } from './dto/server-set.dto';
import {
  SavedQueryDto,
  SavedStateDto,
  SavedVideoDto,
  SavedVideosPageDto,
} from './dto/library.dto';
import { WeeklyRankingDto } from './dto/ranking.dto';

/**
 * No class-level @Public(): the public GETs say so per handler. Saved routes
 * read the owner from @CurrentMcUuid() only.
 */
@ApiTags('SmartRotom | MewTube')
@Controller('smartrotom/mewtube')
export class MewtubeController {
  constructor(private readonly media: MediaFacadeService) {}

  @Public()
  @Get('server-rails')
  @ApiOperation({
    summary: 'Videos of the server set: featured, replays, guides, creators',
  })
  @ApiResponse({ status: HttpStatus.OK, type: ServerRailsDto })
  @ApiResponse({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: 'MEDIA_YOUTUBE_UNAVAILABLE or MEDIA_UPSTREAM_NOT_CONFIGURED',
  })
  serverRails(): Promise<ServerRailsDto> {
    return this.media.serverRails();
  }

  @Public()
  @Get('ranking/week')
  @ApiOperation({
    summary:
      'Most watched videos of the week on the server, order only. Empty below the privacy threshold',
  })
  @ApiResponse({ status: HttpStatus.OK, type: WeeklyRankingDto })
  weeklyRanking(): Promise<WeeklyRankingDto> {
    return this.media.weeklyRanking();
  }

  @ApiBearerAuth('JWT')
  @RequireSession()
  @Get('saved')
  @ApiOperation({
    summary: "The caller's saved videos of one list, newest first",
  })
  @ApiResponse({ status: HttpStatus.OK, type: SavedVideosPageDto })
  listSaved(
    @Query() query: SavedQueryDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<SavedVideosPageDto> {
    return this.media.listSaved(uuid, query.kind, query.page, query.limit);
  }

  @ApiBearerAuth('JWT')
  @RequireSession()
  @Get('saved/state/:videoId')
  @ApiOperation({ summary: 'Whether the caller saved or liked a video' })
  @ApiParam({ name: 'videoId', type: String })
  @ApiResponse({ status: HttpStatus.OK, type: SavedStateDto })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'MEDIA_ITEM_INVALID',
  })
  savedState(
    @Param('videoId') videoId: string,
    @CurrentMcUuid() uuid: string,
  ): Promise<SavedStateDto> {
    return this.media.savedState(uuid, videoId);
  }

  @ApiBearerAuth('JWT')
  @RequireSession()
  @Put('saved/:kind/:videoId')
  @ApiOperation({ summary: 'Save a video to a list (idempotent)' })
  @ApiParam({ name: 'kind', enum: ['later', 'liked'] })
  @ApiParam({ name: 'videoId', type: String })
  @ApiResponse({ status: HttpStatus.OK, type: SavedVideoDto })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'MEDIA_ITEM_INVALID',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'MEDIA_SAVED_LIMIT',
  })
  save(
    @Param('kind') kind: string,
    @Param('videoId') videoId: string,
    // MinecraftMiddleware requires body.server on every non-GET under /smartrotom.
    @Body() _body: BaseDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<SavedVideoDto> {
    return this.media.save(uuid, kind, videoId);
  }

  @ApiBearerAuth('JWT')
  @RequireSession()
  @Delete('saved/:kind/:videoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a video from a list (idempotent)' })
  @ApiParam({ name: 'kind', enum: ['later', 'liked'] })
  @ApiParam({ name: 'videoId', type: String })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'MEDIA_ITEM_INVALID',
  })
  unsave(
    @Param('kind') kind: string,
    @Param('videoId') videoId: string,
    @Body() _body: BaseDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<void> {
    return this.media.unsave(uuid, kind, videoId);
  }
}

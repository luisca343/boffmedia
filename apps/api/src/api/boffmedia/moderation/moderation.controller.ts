import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { UserThrottlerGuard } from '@api/_utils/guards/user-throttler.guard';
import { ModerationService } from './moderation.service';
import { CreateContentReportDto } from './dto/moderation.dto';
import {
  OwnContentBanEntity,
  ReportAcknowledgementEntity,
} from './entities/moderation.entity';

@ApiTags('BoffMedia | Moderation')
@Controller('moderation')
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  /**
   * The whole reporting surface: one endpoint for every kind of content.
   *
   * Rate-limited per user, not per IP — the web app proxies through one Next
   * server, so an IP limit would throttle everyone together (see
   * `UserThrottlerGuard`). Ten an hour is generous for a person and useless for
   * a brigade: the dedupe rule already makes repeat reports on ONE item free,
   * so this only bites someone reporting ten different things in an hour.
   */
  @Post('reports')
  @UseGuards(JwtAuthGuard, UserThrottlerGuard)
  @Throttle({ default: { ttl: 3_600_000, limit: 10 } })
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Report a piece of user-generated content' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Report received.',
    type: ReportAcknowledgementEntity,
  })
  async report(
    @Body() dto: CreateContentReportDto,
    @Req() req: { user: { userId: number } },
  ): Promise<ReportAcknowledgementEntity> {
    return this.moderation.report(req.user.userId, dto);
  }

  /**
   * «Sancionado»: lets a signed-in player see why they cannot post. JwtAuthGuard only, with
   * no FullSessionGuard, so the in-game session can read it too. The identity comes from the
   * token alone; there is no parameter to name another player.
   */
  @Get('me/content-ban')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Your own live content ban, if any' })
  @ApiResponse({ status: HttpStatus.OK, type: OwnContentBanEntity })
  async ownContentBan(
    @Req() req: { user: { userId?: number; mcUuid?: string | null } },
  ): Promise<OwnContentBanEntity> {
    const ban = await this.moderation.getOwnContentBan({
      userId: req.user.userId,
      uuid: req.user.mcUuid,
    });
    return ban ? { banned: true, ...ban } : { banned: false };
  }
}

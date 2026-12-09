import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Post,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiOperation,
  ApiResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { assertSelfOrServer, resolveActor } from '@api/_utils/auth/actor';
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { Public } from '@api/_utils/decorators/public.decorator';
import { RequireSession } from '@api/_utils/decorators/require-session.decorator';
import { GameOrUserAuthGuard } from '@api/_utils/guards/game-or-user-auth.guard';
import { MisionesFacadeService } from './misiones.facade.service';
import { GetUserQuestsDto } from './dto/get-user-quests.dto';
import { UserQuestData } from './entities/user-quest-data.entity';

/**
 * One player's quests with their progress.
 *
 * Deliberately NOT `@Public()` at class level (unlike `MisionesController`):
 * these routes serve a single player's data, so the global session guard must
 * run and the identity comes from the credential, never from the request.
 */
@ApiTags('SmartRotom | Misiones')
@Controller('smartrotom/misiones')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class MisionesPlayerController {
  constructor(private readonly misionesFacadeService: MisionesFacadeService) {}

  @RequireSession()
  @Get('me')
  @ApiOperation({ summary: "Get the signed-in player's quests with progress" })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Quests retrieved successfully.',
    type: UserQuestData,
  })
  @ApiUnauthorizedResponse({ description: 'No valid session.' })
  @ApiForbiddenResponse({
    description: 'The account has no linked Minecraft player.',
  })
  @ApiServiceUnavailableResponse({
    description: 'The game server did not answer.',
  })
  async getMyQuests(@CurrentMcUuid() uuid: string) {
    return await this.misionesFacadeService.getQuestsForUser(uuid);
  }

  // `@Public()` only stands the global JWT guard down: the mod's opaque server
  // token is not a JWT and would be rejected by it. GameOrUserAuthGuard then
  // accepts exactly the server token or a user JWT, and assertSelfOrServer
  // narrows a JWT to its own uuid.
  @Public()
  @UseGuards(GameOrUserAuthGuard)
  @Post('user')
  @ApiOperation({
    summary:
      'Get quests for a player with progress (game server, or that same player)',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'User quests retrieved successfully.',
    type: UserQuestData,
  })
  @ApiBadRequestResponse({ description: 'Invalid user UUID.' })
  @ApiUnauthorizedResponse({ description: 'No server token or session.' })
  @ApiForbiddenResponse({ description: 'The uuid is not the caller.' })
  @ApiInternalServerErrorResponse({
    description: 'Failed to retrieve user quests.',
  })
  @ApiServiceUnavailableResponse({
    description: 'The game server did not answer.',
  })
  @ApiBody({ type: GetUserQuestsDto })
  async getQuestsForUser(
    @Body() getUserQuestsDto: GetUserQuestsDto,
    @Req() req: Request,
  ) {
    assertSelfOrServer(getUserQuestsDto.uuid, resolveActor(req));
    return await this.misionesFacadeService.getQuestsForUser(
      getUserQuestsDto.uuid,
    );
  }
}

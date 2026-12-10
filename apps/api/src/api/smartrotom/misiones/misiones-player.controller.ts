import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiParam,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiOperation,
  ApiResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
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
import { QuestAction, QuestActionBodyDto } from './dto/quest-action.dto';
import { QuestActionResult } from './entities/quest-action-result.entity';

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

  /**
   * Accept, abandon or finish one of the signed-in player's quests. The player is the session's
   * uuid and nothing else: the path names the quest, never the owner, and the body carries no id.
   * teras decides whether the action is allowed (online, acceptable, Instant completion).
   */
  @RequireSession()
  @Post('me/:questId/:action')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Accept, abandon or finish one of the signed-in player's quests",
  })
  @ApiParam({ name: 'questId', type: Number, description: 'Quest id' })
  @ApiParam({ name: 'action', enum: QuestAction })
  @ApiBody({ type: QuestActionBodyDto, required: false })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The action ran; the quest status after it.',
    type: QuestActionResult,
  })
  @ApiBadRequestResponse({ description: 'Bad quest id or action.' })
  @ApiUnauthorizedResponse({ description: 'No valid session.' })
  @ApiForbiddenResponse({
    description: 'The account has no linked Minecraft player.',
  })
  @ApiNotFoundResponse({ description: 'The quest does not exist.' })
  @ApiConflictResponse({
    description: 'The quest is not in a state that allows the action.',
  })
  @ApiUnprocessableEntityResponse({
    description:
      'MISIONES_PLAYER_OFFLINE: the player is not on the server; or the quest cannot be finished from the website.',
  })
  @ApiServiceUnavailableResponse({
    description: 'The game server did not answer.',
  })
  async runQuestAction(
    @CurrentMcUuid() uuid: string,
    @Param('questId', ParseIntPipe) questId: number,
    @Param('action', new ParseEnumPipe(QuestAction)) action: QuestAction,
    @Body() _body: QuestActionBodyDto,
  ): Promise<QuestActionResult> {
    return await this.misionesFacadeService.runQuestAction(
      uuid,
      questId,
      action,
    );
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

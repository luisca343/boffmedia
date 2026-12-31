import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RolesGuard } from '@api/_utils/guards/roles.guard';
import { Roles } from '@api/_utils/decorators/roles.decorator';
import { UserQuestService } from '../services/user.quest.service';
import { RequireSession } from '@api/_utils/decorators/require-session.decorator';
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { MisionesEventsService } from './misiones-events.service';
import {
  CreateMisionesEventDto,
  UpdateMisionesEventDto,
} from './dto/misiones-event.dto';
import { MisionesEventEntity } from './entities/misiones-event.entity';

@ApiTags('SmartRotom | Misiones | Eventos')
@Controller('smartrotom/misiones/events')
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
export class MisionesEventsController {
  constructor(
    private readonly eventsService: MisionesEventsService,
    private readonly player: UserQuestService,
  ) {}

  // GET, so the in-game webview passes MinecraftMiddleware; the open window is checked
  // when the request arrives. Declared before any `:id` route.
  @RequireSession()
  @Get('open')
  @ApiOperation({
    summary: 'Events open right now (opens_at <= now < closes_at)',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [MisionesEventEntity] })
  async listOpen(
    @CurrentMcUuid() uuid: string,
  ): Promise<MisionesEventEntity[]> {
    const events = await this.eventsService.listOpen();
    if (!events.length) return [];
    const visible = new Set(
      (await this.player.getUserQuests(uuid)).quests.map((q) => q.id),
    );
    return events
      .map((event) => ({
        ...event,
        questIds: event.questIds.filter((id) => visible.has(id)),
      }))
      .filter((event) => event.questIds.length > 0);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN)
  @RequireSession()
  @ApiBearerAuth()
  @Get()
  @ApiOperation({ summary: 'List every event, newest first (staff)' })
  @ApiResponse({ status: HttpStatus.OK, type: [MisionesEventEntity] })
  @ApiUnauthorizedResponse({ description: 'No valid session.' })
  @ApiForbiddenResponse({ description: 'Not WINGULL2_ADMIN.' })
  async listAll(): Promise<MisionesEventEntity[]> {
    return this.eventsService.listAll();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN)
  @RequireSession()
  @ApiBearerAuth()
  @Post()
  @ApiOperation({ summary: 'Create an event (staff)' })
  @ApiBody({ type: CreateMisionesEventDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: MisionesEventEntity })
  @ApiBadRequestResponse({
    description:
      'Invalid field, unknown quest id, or a quest already in an overlapping open event.',
  })
  @ApiUnauthorizedResponse({ description: 'No valid session.' })
  @ApiForbiddenResponse({
    description: 'Not WINGULL2_ADMIN, or the account has no linked player.',
  })
  async create(
    @Body() dto: CreateMisionesEventDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<MisionesEventEntity> {
    return this.eventsService.create(dto, uuid);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN)
  @RequireSession()
  @ApiBearerAuth()
  @Patch(':id')
  @ApiOperation({
    summary: 'Edit an event: replaces its fields and its quest set (staff)',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: UpdateMisionesEventDto })
  @ApiResponse({ status: HttpStatus.OK, type: MisionesEventEntity })
  @ApiBadRequestResponse({
    description:
      'Invalid field, unknown quest id, or a quest already in an overlapping open event.',
  })
  @ApiUnauthorizedResponse({ description: 'No valid session.' })
  @ApiForbiddenResponse({ description: 'Not WINGULL2_ADMIN.' })
  @ApiNotFoundResponse({ description: 'Unknown event.' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMisionesEventDto,
  ): Promise<MisionesEventEntity> {
    return this.eventsService.update(id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN)
  @RequireSession()
  @ApiBearerAuth()
  @Post(':id/close')
  @ApiOperation({ summary: 'Close an event early (staff)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.CREATED, type: MisionesEventEntity })
  @ApiUnauthorizedResponse({ description: 'No valid session.' })
  @ApiForbiddenResponse({ description: 'Not WINGULL2_ADMIN.' })
  @ApiNotFoundResponse({ description: 'Unknown event.' })
  async close(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<MisionesEventEntity> {
    return this.eventsService.close(id);
  }
}

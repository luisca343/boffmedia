import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Logger } from 'nestjs-pino';
import { Public } from '@api/_utils/decorators/public.decorator';
import { GameOrUserAuthGuard } from '@api/_utils/guards/game-or-user-auth.guard';
import { actingUuidStrict, resolveActor } from '@api/_utils/auth/actor';
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { TaxiService } from './taxi.service';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RolesGuard } from '@api/_utils/guards/roles.guard';
import { Roles } from '@api/_utils/decorators/roles.decorator';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import {
  AdminTeleportDto,
  CreateInvitationDto,
  QuoteQueryDto,
  RespondInvitationDto,
  TakeTripDto,
} from './dto/taxi.dto';
import { TaxiInvitationsService } from './services/taxi-invitations.service';
import {
  MyTaxiTrips,
  TaxiConfig,
  TaxiInvitation,
  TaxiNearby,
  TaxiQuote,
  TaxiStatus,
  TripResult,
} from './entities/taxi.entity';

@ApiTags('SmartRotom | Taxi')
@Controller('smartrotom/taxi')
export class TaxiController {
  constructor(
    private readonly logger: Logger,
    private readonly taxiService: TaxiService,
    private readonly invitations: TaxiInvitationsService,
  ) {}

  @Get('config')
  @Public()
  @ApiOperation({
    summary: 'The fare model and the account fares are paid into',
    description:
      'Served so the web renders its estimate from the same numbers the server charges, and ' +
      'reads the travel history off the real service account instead of a hardcoded id.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: TaxiConfig })
  async getConfig(): Promise<TaxiConfig> {
    return this.taxiService.getConfig();
  }

  @Get('quote')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'What a trip to a stop would cost the caller right now',
    description:
      "Priced by the same function the trip is charged with, from the caller's live position " +
      "and their own Bonotaxi count. There is no uuid parameter: only the session's own quote " +
      'can be requested. Informational: taking the trip prices again.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: TaxiQuote })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'The stop no longer exists.',
  })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The player is not online.',
  })
  async quote(
    @CurrentMcUuid() uuid: string,
    @Query() query: QuoteQueryDto,
  ): Promise<TaxiQuote> {
    return this.taxiService.quote(uuid, query.stopId, query.originStopId);
  }

  @Get('me/status')
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Where the caller's player is right now",
    description:
      'Read from the game server, so the page can measure fares from the real position ' +
      'while it is open outside the game. There is no uuid parameter: only the ' +
      "session's own player can be read. Offline answers online:false with no coordinates.",
  })
  @ApiResponse({ status: HttpStatus.OK, type: TaxiStatus })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'The session has no linked Minecraft account.',
  })
  async myStatus(@CurrentMcUuid() uuid: string): Promise<TaxiStatus> {
    return this.taxiService.myStatus(uuid);
  }

  @Get('trips/me')
  @ApiBearerAuth()
  @ApiOperation({
    summary: "The caller's whole taxi history",
    description:
      'Every trip of the signed-in player (paid, free and legacy), newest first and uncapped, ' +
      "plus their Bonotaxi card. There is no uuid parameter: only the session's own history " +
      'can be requested.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: MyTaxiTrips })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'The session has no linked Minecraft account.',
  })
  async listMyTrips(@CurrentMcUuid() uuid: string): Promise<MyTaxiTrips> {
    return this.taxiService.listMyTrips(uuid);
  }

  @Get('nearby')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Players standing near the caller, for the Acompañantes block',
    description:
      'Read from the game server. `available: false` means the game server does not offer it ' +
      '(older mod), so the web hides group trips. Nobody is named by uuid: only the ' +
      "session's own surroundings are read.",
  })
  @ApiResponse({ status: HttpStatus.OK, type: TaxiNearby })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The player is not online.',
  })
  async nearby(@CurrentMcUuid() uuid: string): Promise<TaxiNearby> {
    return this.invitations.nearby(uuid);
  }

  @Post('invitations')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Invite a nearby player to ride along',
    description:
      "The rider must be within the invite radius by the game server's own reading. The " +
      "invitation lasts 30 s, is delivered to the rider's open Taxi and as one game whisper.",
  })
  @ApiBody({ type: CreateInvitationDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: TaxiInvitation })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'The player is too far, or already has an invitation.',
  })
  async invite(
    @CurrentMcUuid() uuid: string,
    @Body() dto: CreateInvitationDto,
  ): Promise<TaxiInvitation> {
    return this.invitations.create(uuid, dto.riderUuid, dto.stopId);
  }

  @Get('invitations/me')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Invitations the caller sent or received',
    description:
      'Polled by the open Taxi page. Pending ones lapse after 30 s; finished ones stay readable ' +
      'for a minute so the rider can see their receipt.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [TaxiInvitation] })
  async myInvitations(
    @CurrentMcUuid() uuid: string,
  ): Promise<TaxiInvitation[]> {
    return this.invitations.listFor(uuid);
  }

  @Post('invitations/:id/respond')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Accept or decline an invitation (the rider only)' })
  @ApiBody({ type: RespondInvitationDto })
  @ApiResponse({ status: HttpStatus.OK, type: TaxiInvitation })
  @ApiResponse({
    status: HttpStatus.GONE,
    description: 'Expired, withdrawn, already answered or unknown.',
  })
  async respond(
    @CurrentMcUuid() uuid: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RespondInvitationDto,
  ): Promise<TaxiInvitation> {
    return this.invitations.respond(id, uuid, dto.accept);
  }

  @Delete('invitations/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Withdraw an invitation (the caller only)' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  async withdraw(
    @CurrentMcUuid() uuid: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    this.invitations.withdraw(id, uuid);
  }

  @Post('trip')
  @Public()
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Travel to a stop, then pay for it',
    description:
      'Teleports first and charges only on a confirmed arrival, so a failed trip costs ' +
      'nothing. The fare is computed here from the live position — any price in the body ' +
      'is ignored.',
  })
  @ApiBody({ type: TakeTripDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: TripResult })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'The stop no longer exists.',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'No safe arrival, or the player is in a dungeon run.',
  })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The player is not online.',
  })
  @ApiResponse({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description:
      'The game server did not confirm the trip. Nothing was charged.',
  })
  async takeTrip(
    @Body() dto: TakeTripDto,
    @Req() req: Request,
  ): Promise<TripResult> {
    // A signed-in caller always travels as themselves; `actingUuidStrict` refuses a body uuid
    // that is not theirs, and refuses a session with no linked Minecraft account outright.
    // Only the trusted game server may name a passenger.
    const uuid = actingUuidStrict(dto.uuid, resolveActor(req));
    if (!uuid) {
      throw new UnauthorizedException('A passenger uuid is required');
    }
    this.logger.log(`Taxi: ${uuid} is travelling to '${dto.stopId}'`);
    return this.taxiService.takeTrip(dto.stopId, uuid, dto.riders);
  }

  @Post('admin/teleport')
  @UseGuards(JwtAuthGuard, RolesGuard)
  // Administración surface: WINGULL2_ADMIN (or a Boffmedia admin) only — a plain
  // WINGULL2_GOBIERNO officer must not be able to teleport players.
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.BOFF_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Move a player to a stop, as a moderation action',
    description:
      'No fare and no ledger row — this is not a trip and never appears in the passport. ' +
      'Audited, and the player is told they were moved.',
  })
  @ApiBody({ type: AdminTeleportDto })
  @ApiResponse({ status: HttpStatus.NO_CONTENT })
  @ApiResponse({
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    description: 'The player is not online.',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  async adminTeleport(
    @Body() dto: AdminTeleportDto,
    @Req() req: Request & { user?: { mcUuid?: string } },
  ): Promise<void> {
    // The actor is taken from the token, never from the body: this route moves *other* people,
    // so the audit trail has to name whoever actually held the session.
    const actorUuid = req.user?.mcUuid;
    if (!actorUuid) {
      throw new UnauthorizedException('A linked Minecraft account is required');
    }
    this.logger.log(
      `Taxi: ${actorUuid} is moving ${dto.uuid} to '${dto.stopId}'`,
    );
    await this.taxiService.adminTeleport(
      dto.stopId,
      dto.uuid,
      actorUuid,
      dto.reason,
    );
  }
}

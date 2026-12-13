import { Controller, Get, HttpStatus, Param } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '@api/_utils/decorators/public.decorator';
import { OptionalAuth } from '@api/_utils/decorators/optional-auth.decorator';
import { CurrentMcUuidOptional } from '@api/_utils/decorators/current-user.decorator';
import { PasaporteService } from './pasaporte.service';
import { TrainerParamsDto } from './dto/pasaporte.dto';
import {
  PasaporteLogroEntity,
  PasaporteProfileEntity,
  PasaporteSeasonEntity,
} from './entities/pasaporte.entity';

@ApiTags('SmartRotom | Pasaporte')
@Controller('smartrotom/pasaporte')
export class PasaporteController {
  constructor(private readonly pasaporteService: PasaporteService) {}

  // ownership-ok: OWNER DECISION 2026-09-05 -- the carne stays readable by anyone
  // (it is the card other players look at), but PROVISIONING is owner-only. This
  // is the only place a passport row is written, and it froze the region and
  // memberSince at whoever read first; a stranger could therefore decide a
  // player's region. @OptionalAuth() rather than @Public() so an anonymous reader
  // still gets through while a signed-in one is identified.
  @OptionalAuth()
  @Get('profile/:uuid')
  @ApiOperation({
    summary:
      'The carné. Readable by anyone; created only on the OWNER’s first read (deterministic trainer id, region from the world). ' +
      'rank / title / completionPct are derived from achievements on every read — never stored.',
  })
  @ApiParam({ name: 'uuid', description: "The trainer's UUID" })
  @ApiResponse({ status: HttpStatus.OK, type: PasaporteProfileEntity })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'No such trainer' })
  async getProfile(
    @Param() params: TrainerParamsDto,
    @CurrentMcUuidOptional() callerUuid?: string,
  ): Promise<PasaporteProfileEntity> {
    return this.pasaporteService.getProfile(
      params.uuid,
      callerUuid,
    ) as unknown as Promise<PasaporteProfileEntity>;
  }

  // ownership-ok: public by design - it reports each achievement's global rarity %,
  // so it is built around cross-player aggregation.
  @Public()
  @Get('logros/:uuid')
  @ApiOperation({
    summary:
      'Every achievement (locked and unlocked) with this trainer’s progress, its points/tier and a REAL rarity ' +
      '(% of players who completed it). Ordered by category, then order.',
  })
  @ApiParam({ name: 'uuid', description: "The trainer's UUID" })
  @ApiResponse({ status: HttpStatus.OK, type: [PasaporteLogroEntity] })
  async getLogros(
    @Param() params: TrainerParamsDto,
  ): Promise<PasaporteLogroEntity[]> {
    return this.pasaporteService.getLogros(params.uuid) as unknown as Promise<
      PasaporteLogroEntity[]
    >;
  }

  // ownership-ok: public by design - derived entirely from replays, which are
  // themselves public. Opponent and ranking usernames are public through those
  // replays; the ranking carries no uuid.
  @Public()
  @Get('season/:uuid')
  @ApiOperation({
    summary:
      'The active cycle plus this trainer’s standing, battles (100 newest, newest first) and a ranking ' +
      'window, derived entirely from rotom_replays inside the season window — there is no LP table. ' +
      'Returns season:null, a zeroed standing and empty battles/ranking between cycles.',
  })
  @ApiParam({ name: 'uuid', description: "The trainer's UUID" })
  @ApiResponse({ status: HttpStatus.OK, type: PasaporteSeasonEntity })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'No such trainer' })
  async getSeason(
    @Param() params: TrainerParamsDto,
  ): Promise<PasaporteSeasonEntity> {
    return this.pasaporteService.getSeason(
      params.uuid,
    ) as unknown as Promise<PasaporteSeasonEntity>;
  }
}

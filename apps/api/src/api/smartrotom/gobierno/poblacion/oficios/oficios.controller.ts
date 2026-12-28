import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '@api/_utils/decorators/public.decorator';
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { GameServerAuthGuard } from '@api/_utils/guards/game-server-auth.guard';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { GobRank } from '../../_shared/gob-rank.decorator';
import { GobRankGuard } from '../../_shared/gob-rank.guard';
import { OFICIOS } from './oficios.constants';
import { SyncOficiosDto } from './oficios.dto';
import { OficioEntity, SyncOficiosEntity } from './oficios.entity';
import { OficiosService } from './oficios.service';

@ApiTags('SmartRotom | Gobierno | Oficios')
@ApiBearerAuth()
@Controller('smartrotom/gobierno/poblacion/oficios')
export class OficiosController {
  constructor(private readonly oficiosService: OficiosService) {}

  @Get()
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('ver')
  @ApiOperation({
    summary: 'Who holds each trade, and whether the game server has it',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [OficioEntity] })
  async list(): Promise<OficioEntity[]> {
    return this.oficiosService.list();
  }

  // ownership-ok: server token only (GameServerAuthGuard). teras sends the groups it has and gets the list to follow.
  @Post('servidor')
  @Public()
  @UseGuards(GameServerAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Compare the trades of the game server (mod only)' })
  @ApiResponse({ status: HttpStatus.OK, type: SyncOficiosEntity })
  async sync(@Body() dto: SyncOficiosDto): Promise<SyncOficiosEntity> {
    return this.oficiosService.sync(dto);
  }

  @Post('reintentar')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('nombrar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send the waiting changes to the game server' })
  @ApiResponse({ status: HttpStatus.OK, type: [OficioEntity] })
  async retry(): Promise<OficioEntity[]> {
    return this.oficiosService.retry();
  }

  // ownership-ok: role-gated, not owner-gated - @GobRank('nombrar') (Alcalde, admins), as the officer ranks.
  @Post(':oficio/:uuid')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('nombrar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Give a trade to a player' })
  @ApiParam({ name: 'oficio', enum: OFICIOS })
  @ApiParam({ name: 'uuid', type: String })
  @ApiResponse({ status: HttpStatus.OK, type: [OficioEntity] })
  async grant(
    @Param('oficio') oficio: string,
    @Param('uuid') uuid: string,
    @CurrentMcUuid() officer: string,
  ): Promise<OficioEntity[]> {
    return this.oficiosService.grant(oficio, uuid, officer);
  }

  // ownership-ok: same @GobRank('nombrar') gate as the grant above.
  @Delete(':oficio/:uuid')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('nombrar')
  @ApiOperation({ summary: 'Take a trade away from a player' })
  @ApiParam({ name: 'oficio', enum: OFICIOS })
  @ApiParam({ name: 'uuid', type: String })
  @ApiResponse({ status: HttpStatus.OK, type: [OficioEntity] })
  async revoke(
    @Param('oficio') oficio: string,
    @Param('uuid') uuid: string,
    @CurrentMcUuid() officer: string,
  ): Promise<OficioEntity[]> {
    return this.oficiosService.revoke(oficio, uuid, officer);
  }
}

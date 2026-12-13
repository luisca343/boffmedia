import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { OptionalAuth } from '@api/_utils/decorators/optional-auth.decorator';
import {
  AuthPrincipal,
  CurrentMcUuid,
  CurrentUser,
} from '@api/_utils/decorators/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { GobRank } from '../_shared/gob-rank.decorator';
import { GobRankGuard } from '../_shared/gob-rank.guard';
import { ConsultasService } from './consultas.service';
import { CreateConsultaDto, VoteConsultaDto } from './dto/consultas.dto';
import { GobiernoConsultaEntity } from './entities/consultas.entity';

@ApiTags('SmartRotom | Gobierno | Consultas')
@Controller('smartrotom/gobierno/consultas')
export class ConsultasController {
  constructor(private readonly consultasService: ConsultasService) {}

  // Optional session, not @Public(): the counts are withheld from a caller who has not voted, so
  // the service needs to know who is asking. Anonymous callers still read the questions.
  // ownership-ok: public by design; the caller's own vote is the only one ever returned.
  @Get()
  @OptionalAuth()
  @ApiOperation({ summary: 'List consultas (counts withheld until you vote)' })
  @ApiResponse({ status: HttpStatus.OK, type: [GobiernoConsultaEntity] })
  async list(
    @CurrentUser() user?: AuthPrincipal,
  ): Promise<GobiernoConsultaEntity[]> {
    return this.consultasService.list(user);
  }

  // ownership-ok: public by design; the caller's own vote is the only one ever returned.
  @Get(':id')
  @OptionalAuth()
  @ApiOperation({ summary: 'Get a consulta by id' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoConsultaEntity })
  async get(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user?: AuthPrincipal,
  ): Promise<GobiernoConsultaEntity> {
    return this.consultasService.get(id, user);
  }

  // ownership-ok: role-gated, not owner-gated - @GobRank('consulta') (Alcalde, admins).
  @Post()
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('consulta')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Publish a consulta' })
  @ApiBody({ type: CreateConsultaDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoConsultaEntity })
  async create(
    @Body() dto: CreateConsultaDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoConsultaEntity> {
    return this.consultasService.create(dto, officer);
  }

  // ownership-ok: role-gated, not owner-gated - @GobRank('consulta') (Alcalde, admins).
  @Post(':id/close')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('consulta')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Close a consulta early, publishing its result' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoConsultaEntity })
  async close(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoConsultaEntity> {
    return this.consultasService.close(id, officer);
  }

  // Any signed-in citizen with a linked Minecraft account; the voter is always the session.
  // ownership-ok: the vote row is keyed by the session's own uuid, never a body or path value.
  @Post(':id/voto')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Vote, or change your vote, in an open consulta',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: VoteConsultaDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoConsultaEntity })
  async vote(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VoteConsultaDto,
    @CurrentMcUuid() voter: string,
    @CurrentUser() user: AuthPrincipal,
  ): Promise<GobiernoConsultaEntity> {
    return this.consultasService.vote(id, dto, voter, user);
  }
}

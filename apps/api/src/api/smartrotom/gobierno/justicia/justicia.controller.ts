import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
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
import { Public } from '@api/_utils/decorators/public.decorator';
import { Request } from 'express';
import { GameOrUserAuthGuard } from '@api/_utils/guards/game-or-user-auth.guard';
import { resolveActor } from '@api/_utils/auth/actor';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { CurrentGobRank, GobRank } from '../_shared/gob-rank.decorator';
import type { GobRankLevel } from '../_shared/ranks';
import { GobRankGuard } from '../_shared/gob-rank.guard';
import { ActorBodyDto } from '../_shared/dto/actor-body.dto';
import { JusticiaService } from './justicia.service';
import {
  CreateExpedienteDto,
  UpdateExpedienteDto,
  ListExpedientesQueryDto,
  CreateExpedienteEventoDto,
  CreateApelacionDto,
  UpdateApelacionDto,
  ResolveApelacionDto,
  ListApelacionesQueryDto,
} from './dto/justicia.dto';
import {
  GobiernoExpedienteEntity,
  GobiernoExpedienteListEntity,
  GobiernoExpedienteEventoListEntity,
  GobiernoApelacionEntity,
  GobiernoApelacionListEntity,
} from './entities/justicia.entity';

@ApiTags('SmartRotom | Gobierno | Justicia')
@Controller('smartrotom/gobierno/justicia')
export class JusticiaController {
  constructor(private readonly justiciaService: JusticiaService) {}

  // ==================== EXPEDIENTES ====================

  @Get('expedientes')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('ver')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List expedientes' })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoExpedienteListEntity })
  async listExpedientes(
    @Query() query: ListExpedientesQueryDto,
  ): Promise<GobiernoExpedienteListEntity> {
    return this.justiciaService.listExpedientes(query);
  }

  @Get('expedientes/:id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('ver')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get an expediente by id, with its timeline' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoExpedienteEntity })
  async getExpediente(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<GobiernoExpedienteEntity> {
    return this.justiciaService.getExpediente(id);
  }

  @Post('expedientes')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('expediente')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Open an expediente' })
  @ApiBody({ type: CreateExpedienteDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoExpedienteEntity })
  async createExpediente(
    @Body() dto: CreateExpedienteDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoExpedienteEntity> {
    return this.justiciaService.createExpediente(dto, officer);
  }

  @Patch('expedientes/:id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('expediente')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update an expediente' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: UpdateExpedienteDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoExpedienteEntity })
  async updateExpediente(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateExpedienteDto,
    @CurrentMcUuid() officer: string,
    @CurrentGobRank() rank: GobRankLevel,
  ): Promise<GobiernoExpedienteEntity> {
    return this.justiciaService.updateExpediente(id, dto, officer, rank);
  }

  @Delete('expedientes/:id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('cerrarCaso')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete an expediente' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ActorBodyDto })
  @ApiResponse({ status: HttpStatus.OK })
  async deleteExpediente(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActorBodyDto,
    @CurrentMcUuid() officer: string,
  ): Promise<{ success: boolean }> {
    return this.justiciaService.deleteExpediente(id, officer, dto.actorUuid);
  }

  @Get('expedientes/:id/eventos')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('ver')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List timeline events for an expediente' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({
    status: HttpStatus.OK,
    type: GobiernoExpedienteEventoListEntity,
  })
  async listTimeline(
    @Param('id', ParseIntPipe) id: number,
    @Query('page') page = 1,
    @Query('pageSize') pageSize?: string,
    @Query('limit') limit = 20,
  ): Promise<GobiernoExpedienteEventoListEntity> {
    return this.justiciaService.listTimeline(
      id,
      Number(page),
      Number(pageSize ?? limit),
    );
  }

  @Post('expedientes/:id/eventos')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('nota')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Append a timeline event to an expediente' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: CreateExpedienteEventoDto })
  @ApiResponse({
    status: HttpStatus.CREATED,
    type: GobiernoExpedienteEventoListEntity,
  })
  async appendTimeline(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateExpedienteEventoDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoExpedienteEventoListEntity> {
    return this.justiciaService.appendTimeline(id, dto, officer);
  }

  // ==================== APELACIONES ====================

  @Get('apelaciones')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('ver')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List apelaciones' })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoApelacionListEntity })
  async listApelaciones(
    @Query() query: ListApelacionesQueryDto,
  ): Promise<GobiernoApelacionListEntity> {
    return this.justiciaService.listApelaciones(query);
  }

  @Get('apelaciones/:id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('ver')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get an apelacion by id' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoApelacionEntity })
  async getApelacion(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<GobiernoApelacionEntity> {
    return this.justiciaService.getApelacion(id);
  }

  @Post('apelaciones')
  @Public()
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'File an apelacion against a multa' })
  @ApiBody({ type: CreateApelacionDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoApelacionEntity })
  async createApelacion(
    @Body() dto: CreateApelacionDto,
    @Req() req: Request,
  ): Promise<GobiernoApelacionEntity> {
    return this.justiciaService.createApelacion(dto, resolveActor(req));
  }

  @Patch('apelaciones/:id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('apelacion')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update an unresolved apelacion' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: UpdateApelacionDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoApelacionEntity })
  async updateApelacion(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateApelacionDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoApelacionEntity> {
    return this.justiciaService.updateApelacion(id, dto, officer);
  }

  @Delete('apelaciones/:id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('apelacion')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete an apelacion' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ActorBodyDto })
  @ApiResponse({ status: HttpStatus.OK })
  async deleteApelacion(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActorBodyDto,
    @CurrentMcUuid() officer: string,
  ): Promise<{ success: boolean }> {
    return this.justiciaService.deleteApelacion(id, officer, dto.actorUuid);
  }

  @Post('apelaciones/:id/resolve')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('apelacion')
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Resolve an apelacion. Overturning an already-paid multa refunds the payer out of the treasury.',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ResolveApelacionDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoApelacionEntity })
  async resolveApelacion(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResolveApelacionDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoApelacionEntity> {
    return this.justiciaService.resolveApelacion(id, dto, officer);
  }
}

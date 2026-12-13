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
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { GobRank } from '../_shared/gob-rank.decorator';
import { GobRankGuard } from '../_shared/gob-rank.guard';
import { ActorBodyDto } from '../_shared/dto/actor-body.dto';
import { SeguridadService } from './seguridad.service';
import {
  CreateDenunciaDto,
  UpdateDenunciaDto,
  ResolveDenunciaDto,
  ListDenunciasQueryDto,
  CreateBuscadoDto,
  UpdateBuscadoDto,
  CaptureBuscadoDto,
  ListBuscadosQueryDto,
  CreatePatrullaDto,
  UpdatePatrullaDto,
  ListPatrullasQueryDto,
  CreateBitacoraDto,
  ListBitacoraQueryDto,
} from './dto/seguridad.dto';
import {
  GobiernoDenunciaEntity,
  GobiernoDenunciaListEntity,
  GobiernoBuscadoEntity,
  GobiernoBuscadoListEntity,
  GobiernoPatrullaEntity,
  GobiernoBitacoraEntity,
} from './entities/seguridad.entity';

@ApiTags('SmartRotom | Gobierno | Seguridad')
@Controller('smartrotom/gobierno/seguridad')
export class SeguridadController {
  constructor(private readonly seguridadService: SeguridadService) {}

  // ==================== DENUNCIAS ====================

  @Get('denuncias')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('ver')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List denuncias' })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoDenunciaListEntity })
  async listDenuncias(
    @Query() query: ListDenunciasQueryDto,
  ): Promise<GobiernoDenunciaListEntity> {
    return this.seguridadService.listDenuncias(query);
  }

  @Get('denuncias/:id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('ver')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get a denuncia by id' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoDenunciaEntity })
  async getDenuncia(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<GobiernoDenunciaEntity> {
    return this.seguridadService.getDenuncia(id);
  }

  @Post('denuncias')
  @Public()
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'File a denuncia' })
  @ApiBody({ type: CreateDenunciaDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoDenunciaEntity })
  async createDenuncia(
    @Body() dto: CreateDenunciaDto,
    @Req() req: Request,
  ): Promise<GobiernoDenunciaEntity> {
    return this.seguridadService.createDenuncia(dto, resolveActor(req));
  }

  @Patch('denuncias/:id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('revisar')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a denuncia' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: UpdateDenunciaDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoDenunciaEntity })
  async updateDenuncia(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDenunciaDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoDenunciaEntity> {
    return this.seguridadService.updateDenuncia(id, dto, officer);
  }

  @Patch('denuncias/:id/resolve')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('resolver')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Resolve or dismiss a denuncia' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ResolveDenunciaDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoDenunciaEntity })
  async resolveDenuncia(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResolveDenunciaDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoDenunciaEntity> {
    return this.seguridadService.resolveDenuncia(id, dto, officer);
  }

  // Open to any signed-in reporter: ownership is checked in the service (403 for anyone else).
  @Post('denuncias/:id/withdraw')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Withdraw your own open denuncia' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoDenunciaEntity })
  async withdrawDenuncia(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() reporter: string,
  ): Promise<GobiernoDenunciaEntity> {
    return this.seguridadService.withdrawDenuncia(id, reporter);
  }

  @Delete('denuncias/:id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('cerrarCaso')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a denuncia' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ActorBodyDto })
  @ApiResponse({ status: HttpStatus.OK })
  async deleteDenuncia(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActorBodyDto,
    @CurrentMcUuid() officer: string,
  ): Promise<{ success: boolean }> {
    return this.seguridadService.deleteDenuncia(id, officer, dto.actorUuid);
  }

  // ==================== BUSCADOS ====================

  @Get('buscados')
  @Public()
  @ApiOperation({ summary: 'List buscados' })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoBuscadoListEntity })
  async listBuscados(
    @Query() query: ListBuscadosQueryDto,
  ): Promise<GobiernoBuscadoListEntity> {
    return this.seguridadService.listBuscados(query);
  }

  @Get('buscados/:id')
  @Public()
  @ApiOperation({ summary: 'Get a buscado by id' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoBuscadoEntity })
  async getBuscado(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<GobiernoBuscadoEntity> {
    return this.seguridadService.getBuscado(id);
  }

  @Post('buscados')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('buscar')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Issue a wanted notice' })
  @ApiBody({ type: CreateBuscadoDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoBuscadoEntity })
  async createBuscado(
    @Body() dto: CreateBuscadoDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoBuscadoEntity> {
    return this.seguridadService.createBuscado(dto, officer);
  }

  @Patch('buscados/:id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('buscar')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a buscado' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: UpdateBuscadoDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoBuscadoEntity })
  async updateBuscado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBuscadoDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoBuscadoEntity> {
    return this.seguridadService.updateBuscado(id, dto, officer);
  }

  @Delete('buscados/:id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('cerrarCaso')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a buscado' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ActorBodyDto })
  @ApiResponse({ status: HttpStatus.OK })
  async deleteBuscado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActorBodyDto,
    @CurrentMcUuid() officer: string,
  ): Promise<{ success: boolean }> {
    return this.seguridadService.deleteBuscado(id, officer, dto.actorUuid);
  }

  @Post('buscados/:id/capture')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('capturar')
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Mark a buscado as captured and pay the bounty out of the treasury',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: CaptureBuscadoDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoBuscadoEntity })
  async captureBuscado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CaptureBuscadoDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoBuscadoEntity> {
    return this.seguridadService.captureBuscado(id, dto, officer);
  }

  // ==================== PATRULLAS ====================

  @Get('patrullas')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('ver')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List patrullas, with their officers' })
  @ApiResponse({ status: HttpStatus.OK, type: [GobiernoPatrullaEntity] })
  async listPatrullas(
    @Query() query: ListPatrullasQueryDto,
  ): Promise<GobiernoPatrullaEntity[]> {
    return this.seguridadService.listPatrullas(query);
  }

  @Get('patrullas/:id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('ver')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get a patrulla by id, with its officers' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoPatrullaEntity })
  async getPatrulla(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<GobiernoPatrullaEntity> {
    return this.seguridadService.getPatrulla(id);
  }

  @Post('patrullas')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('bitacora')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a patrulla' })
  @ApiBody({ type: CreatePatrullaDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoPatrullaEntity })
  async createPatrulla(
    @Body() dto: CreatePatrullaDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoPatrullaEntity> {
    return this.seguridadService.createPatrulla(dto, officer);
  }

  @Patch('patrullas/:id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('bitacora')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Update a patrulla (officers array replaces the roster)',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: UpdatePatrullaDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoPatrullaEntity })
  async updatePatrulla(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePatrullaDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoPatrullaEntity> {
    return this.seguridadService.updatePatrulla(id, dto, officer);
  }

  @Delete('patrullas/:id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('bitacora')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a patrulla' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ActorBodyDto })
  @ApiResponse({ status: HttpStatus.OK })
  async deletePatrulla(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActorBodyDto,
    @CurrentMcUuid() officer: string,
  ): Promise<{ success: boolean }> {
    return this.seguridadService.deletePatrulla(id, officer, dto.actorUuid);
  }

  // ==================== BITACORA ====================

  @Get('bitacora')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('ver')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List bitácora entries' })
  @ApiResponse({ status: HttpStatus.OK, type: [GobiernoBitacoraEntity] })
  async listBitacora(
    @Query() query: ListBitacoraQueryDto,
  ): Promise<GobiernoBitacoraEntity[]> {
    return this.seguridadService.listBitacora(query);
  }

  @Post('bitacora')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('bitacora')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Append a bitácora entry' })
  @ApiBody({ type: CreateBitacoraDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: [GobiernoBitacoraEntity] })
  async appendBitacora(
    @Body() dto: CreateBitacoraDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoBitacoraEntity[]> {
    return this.seguridadService.appendBitacora(dto, officer);
  }
}

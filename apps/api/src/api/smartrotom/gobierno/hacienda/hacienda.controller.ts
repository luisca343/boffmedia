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
import {
  AuthPrincipal,
  CurrentMcUuid,
  CurrentUser,
} from '@api/_utils/decorators/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { GobRank } from '../_shared/gob-rank.decorator';
import { GobRankGuard } from '../_shared/gob-rank.guard';
import { RolesGuard } from '@api/_utils/guards/roles.guard';
import { Roles } from '@api/_utils/decorators/roles.decorator';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { ActorBodyDto } from '../_shared/dto/actor-body.dto';
import { HaciendaService } from './hacienda.service';
import {
  CreateMultaDto,
  UpdateMultaDto,
  ListMultasQueryDto,
  PayMultaDto,
  CancelMultaDto,
  CreateTasaDto,
  UpdateTasaDto,
  ListTasasQueryDto,
  GetTesoreriaQueryDto,
  CreatePagoDto,
} from './dto/hacienda.dto';
import {
  GobiernoMultaEntity,
  GobiernoMultaListEntity,
  GobiernoTasaEntity,
  GobiernoEconomiaEntity,
  GobiernoTesoreriaEntity,
  GobiernoPagoEntity,
} from './entities/hacienda.entity';

@ApiTags('SmartRotom | Gobierno | Hacienda')
@Controller('smartrotom/gobierno/hacienda')
export class HaciendaController {
  constructor(private readonly haciendaService: HaciendaService) {}

  // ==================== MULTAS ====================

  // Staff see every fine; any other session only its own (player must equal its mcUuid).
  @Get('multas')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List multas' })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoMultaListEntity })
  async listMultas(
    @Query() query: ListMultasQueryDto,
    @CurrentUser() user: AuthPrincipal,
  ): Promise<GobiernoMultaListEntity> {
    return this.haciendaService.listMultas(query, user);
  }

  @Get('multas/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get a multa by id' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoMultaEntity })
  async getMulta(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthPrincipal,
  ): Promise<GobiernoMultaEntity> {
    return this.haciendaService.getMulta(id, user);
  }

  @Post('multas')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('multar')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Issue a multa' })
  @ApiBody({ type: CreateMultaDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoMultaEntity })
  async createMulta(
    @Body() dto: CreateMultaDto,
    @Req() req: Request,
  ): Promise<GobiernoMultaEntity> {
    return this.haciendaService.createMulta(dto, resolveActor(req));
  }

  @Patch('multas/:id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('multar')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a pending multa' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: UpdateMultaDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoMultaEntity })
  async updateMulta(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMultaDto,
    @Req() req: Request,
  ): Promise<GobiernoMultaEntity> {
    return this.haciendaService.updateMulta(id, dto, resolveActor(req));
  }

  @Delete('multas/:id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('anularMulta')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a multa' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ActorBodyDto })
  @ApiResponse({ status: HttpStatus.OK })
  async deleteMulta(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActorBodyDto,
    @CurrentMcUuid() officer: string,
  ): Promise<{ success: boolean }> {
    return this.haciendaService.deleteMulta(id, officer, dto.actorUuid);
  }

  @Post('multas/:id/pay')
  @Public()
  @UseGuards(GameOrUserAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Pay a multa from the player's main account into the treasury",
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: PayMultaDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoMultaEntity })
  async payMulta(
    @Param('id', ParseIntPipe) id: number,
    @Body() _dto: PayMultaDto,
    @Req() req: Request,
  ): Promise<GobiernoMultaEntity> {
    return this.haciendaService.payMulta(id, resolveActor(req));
  }

  @Patch('multas/:id/cancel')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('anularMulta')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Cancel a pending multa (paid fines are refunded via apelaciones)',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: CancelMultaDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoMultaEntity })
  async cancelMulta(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelMultaDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoMultaEntity> {
    return this.haciendaService.cancelMulta(id, dto, officer);
  }

  @Post('multas/:id/recordatorio')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('recordar')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Send the sanctioned player a payment reminder (once per hour)',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoMultaEntity })
  async remindMulta(
    @Param('id', ParseIntPipe) id: number,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoMultaEntity> {
    return this.haciendaService.remindMulta(id, officer);
  }

  // ==================== TASAS ====================

  @Get('tasas')
  @Public()
  @ApiOperation({ summary: 'List the rate card' })
  @ApiResponse({ status: HttpStatus.OK, type: [GobiernoTasaEntity] })
  async listTasas(
    @Query() query: ListTasasQueryDto,
  ): Promise<GobiernoTasaEntity[]> {
    return this.haciendaService.listTasas(query);
  }

  @Get('tasas/:id')
  @Public()
  @ApiOperation({ summary: 'Get a tasa by id' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoTasaEntity })
  async getTasa(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<GobiernoTasaEntity> {
    return this.haciendaService.getTasa(id);
  }

  @Post('tasas')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_GOBIERNO, USER_ROLES.WINGULL2_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a rate-card entry' })
  @ApiBody({ type: CreateTasaDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoTasaEntity })
  async createTasa(@Body() dto: CreateTasaDto): Promise<GobiernoTasaEntity> {
    return this.haciendaService.createTasa(dto);
  }

  @Patch('tasas/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_GOBIERNO, USER_ROLES.WINGULL2_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a rate-card entry' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: UpdateTasaDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoTasaEntity })
  async updateTasa(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTasaDto,
  ): Promise<GobiernoTasaEntity> {
    return this.haciendaService.updateTasa(id, dto);
  }

  @Delete('tasas/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_GOBIERNO, USER_ROLES.WINGULL2_ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a rate-card entry' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: ActorBodyDto })
  @ApiResponse({ status: HttpStatus.OK })
  async deleteTasa(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActorBodyDto,
  ): Promise<{ success: boolean }> {
    return this.haciendaService.deleteTasa(id, dto.actorUuid);
  }

  // ==================== TESORERIA ====================

  @Get('tesoreria')
  @Public()
  @ApiOperation({
    summary:
      'Derived treasury snapshot: balance, income/expense series and breakdown',
  })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoTesoreriaEntity })
  async getTesoreria(
    @Query() query: GetTesoreriaQueryDto,
  ): Promise<GobiernoTesoreriaEntity> {
    return this.haciendaService.getTesoreria(query.days ?? 30);
  }

  // The Alcalde pays a player out of the Treasury. Amount and balance are checked in the service.
  @Post('pagos')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('tesoreria')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Pay a player from the Treasury (Alcalde)' })
  @ApiBody({ type: CreatePagoDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoPagoEntity })
  async createPago(
    @Body() dto: CreatePagoDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoPagoEntity> {
    return this.haciendaService.createPago(dto, officer);
  }

  // Public on purpose, like tesoreria: four server-wide totals («Datos públicos del servidor»),
  // no player, account or balance of any individual. Computed on every read.
  @Get('economia')
  @Public()
  @ApiOperation({
    summary:
      'Public economy snapshot: money in circulation, treasury, market escrow, moved today',
  })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoEconomiaEntity })
  async getEconomia(): Promise<GobiernoEconomiaEntity> {
    return this.haciendaService.getEconomia();
  }
}

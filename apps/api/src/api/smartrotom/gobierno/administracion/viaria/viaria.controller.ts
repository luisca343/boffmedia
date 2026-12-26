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
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { RolesGuard } from '@api/_utils/guards/roles.guard';
import { Roles } from '@api/_utils/decorators/roles.decorator';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { ViariaService } from './viaria.service';
import {
  CreateActivoDto,
  CreateViaDto,
  ListActivosQueryDto,
  ListViasQueryDto,
  RevisionBodyDto,
  UpdateActivoDto,
  UpdateViaDto,
} from './dto/viaria.dto';
import {
  GobiernoActivoEntity,
  GobiernoViaEntity,
} from './entities/viaria.entity';

// Red viaria administration. Reads and writes need an admin session: the inventory and the
// road catalogue are not public data (the carteles route is public; this one is not).
@ApiTags('SmartRotom | Gobierno | Administracion | Viaria')
@Controller('smartrotom/gobierno/administracion/viaria')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.BOFF_ADMIN)
@ApiBearerAuth()
export class ViariaController {
  constructor(private readonly viariaService: ViariaService) {}

  // ==================== VÍAS ====================

  @Get('vias')
  @ApiOperation({ summary: 'List roads of the network (withdrawn excluded)' })
  @ApiResponse({ status: HttpStatus.OK, type: [GobiernoViaEntity] })
  async listVias(
    @Query() query: ListViasQueryDto,
  ): Promise<GobiernoViaEntity[]> {
    return this.viariaService.listVias(query);
  }

  @Get('vias/:id')
  @ApiOperation({ summary: 'Get a road' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoViaEntity })
  async getVia(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<GobiernoViaEntity> {
    return this.viariaService.getVia(id);
  }

  @Post('vias')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.BOFF_ADMIN)
  @ApiOperation({ summary: 'Register a road' })
  @ApiBody({ type: CreateViaDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoViaEntity })
  async createVia(
    @Body() dto: CreateViaDto,
    @CurrentMcUuid() actor: string,
  ): Promise<GobiernoViaEntity> {
    return this.viariaService.createVia(dto, actor);
  }

  @Patch('vias/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.BOFF_ADMIN)
  @ApiOperation({ summary: 'Edit a road (requires expectedRevision)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: UpdateViaDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoViaEntity })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'REVISION_CONFLICT or VIA_CODE_TAKEN',
  })
  async updateVia(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateViaDto,
    @CurrentMcUuid() actor: string,
  ): Promise<GobiernoViaEntity> {
    return this.viariaService.updateVia(id, dto, actor);
  }

  @Delete('vias/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.BOFF_ADMIN)
  @ApiOperation({
    summary: 'Withdraw a road (logical, requires expectedRevision)',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: RevisionBodyDto })
  @ApiResponse({ status: HttpStatus.OK })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'REVISION_CONFLICT',
  })
  async withdrawVia(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RevisionBodyDto,
    @CurrentMcUuid() actor: string,
  ): Promise<{ success: boolean }> {
    return this.viariaService.withdrawVia(id, dto, actor);
  }

  // ==================== ACTIVOS ====================

  @Get('activos')
  @ApiOperation({ summary: 'List inventory assets (withdrawn excluded)' })
  @ApiResponse({ status: HttpStatus.OK, type: [GobiernoActivoEntity] })
  async listActivos(
    @Query() query: ListActivosQueryDto,
  ): Promise<GobiernoActivoEntity[]> {
    return this.viariaService.listActivos(query);
  }

  @Get('activos/:id')
  @ApiOperation({ summary: 'Get an inventory asset' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoActivoEntity })
  async getActivo(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<GobiernoActivoEntity> {
    return this.viariaService.getActivo(id);
  }

  @Post('activos')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.BOFF_ADMIN)
  @ApiOperation({ summary: 'Register an inventory asset' })
  @ApiBody({ type: CreateActivoDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoActivoEntity })
  async createActivo(
    @Body() dto: CreateActivoDto,
    @CurrentMcUuid() actor: string,
  ): Promise<GobiernoActivoEntity> {
    return this.viariaService.createActivo(dto, actor);
  }

  @Patch('activos/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.BOFF_ADMIN)
  @ApiOperation({
    summary: 'Edit an inventory asset (requires expectedRevision)',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: UpdateActivoDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoActivoEntity })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'REVISION_CONFLICT',
  })
  async updateActivo(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateActivoDto,
    @CurrentMcUuid() actor: string,
  ): Promise<GobiernoActivoEntity> {
    return this.viariaService.updateActivo(id, dto, actor);
  }

  @Delete('activos/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.BOFF_ADMIN)
  @ApiOperation({
    summary: 'Withdraw an asset (logical, requires expectedRevision)',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: RevisionBodyDto })
  @ApiResponse({ status: HttpStatus.OK })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'REVISION_CONFLICT',
  })
  async withdrawActivo(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RevisionBodyDto,
    @CurrentMcUuid() actor: string,
  ): Promise<{ success: boolean }> {
    return this.viariaService.withdrawActivo(id, dto, actor);
  }
}

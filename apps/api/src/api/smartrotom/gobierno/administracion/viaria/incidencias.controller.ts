import {
  Body,
  Controller,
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
import { IncidenciasService } from './incidencias.service';
import {
  CreateIncidenciaDto,
  CreateObraDto,
  ListIncidenciasQueryDto,
  ListObrasQueryDto,
  TransitionIncidenciaDto,
  TransitionObraDto,
  UpdateIncidenciaDto,
} from './dto/incidencias.dto';
import {
  GobiernoIncidenciaEntity,
  GobiernoObraEntity,
} from './entities/incidencias.entity';

// Incidents and works of the red viaria. Same admin-only guard as the rest of the module.
@ApiTags('SmartRotom | Gobierno | Administracion | Viaria')
@Controller('smartrotom/gobierno/administracion/viaria')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.BOFF_ADMIN)
@ApiBearerAuth()
export class IncidenciasController {
  constructor(private readonly incidenciasService: IncidenciasService) {}

  // ==================== INCIDENCIAS ====================

  @Get('incidencias')
  @ApiOperation({ summary: 'List incidents' })
  @ApiResponse({ status: HttpStatus.OK, type: [GobiernoIncidenciaEntity] })
  async listIncidencias(
    @Query() query: ListIncidenciasQueryDto,
  ): Promise<GobiernoIncidenciaEntity[]> {
    return this.incidenciasService.listIncidencias(query);
  }

  @Get('incidencias/:id')
  @ApiOperation({ summary: 'Get an incident' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoIncidenciaEntity })
  async getIncidencia(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<GobiernoIncidenciaEntity> {
    return this.incidenciasService.getIncidencia(id);
  }

  @Post('incidencias')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.BOFF_ADMIN)
  @ApiOperation({
    summary: 'Report an incident (deduplicated per asset anomaly)',
  })
  @ApiBody({ type: CreateIncidenciaDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoIncidenciaEntity })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'INCIDENT_ALREADY_OPEN',
  })
  async createIncidencia(
    @Body() dto: CreateIncidenciaDto,
    @CurrentMcUuid() actor: string,
  ): Promise<GobiernoIncidenciaEntity> {
    return this.incidenciasService.createIncidencia(dto, actor);
  }

  @Patch('incidencias/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.BOFF_ADMIN)
  @ApiOperation({ summary: 'Edit an incident (requires expectedRevision)' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: UpdateIncidenciaDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoIncidenciaEntity })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'REVISION_CONFLICT',
  })
  async updateIncidencia(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateIncidenciaDto,
    @CurrentMcUuid() actor: string,
  ): Promise<GobiernoIncidenciaEntity> {
    return this.incidenciasService.updateIncidencia(id, dto, actor);
  }

  @Post('incidencias/:id/transiciones')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.BOFF_ADMIN)
  @ApiOperation({ summary: 'Move an incident: revisar, resolver or reabrir' })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: TransitionIncidenciaDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoIncidenciaEntity })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description:
      'INVALID_TRANSITION, ISSUE_HAS_ACTIVE_WORK, INCIDENT_ALREADY_OPEN or REVISION_CONFLICT',
  })
  async transitionIncidencia(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: TransitionIncidenciaDto,
    @CurrentMcUuid() actor: string,
  ): Promise<GobiernoIncidenciaEntity> {
    return this.incidenciasService.transitionIncidencia(id, dto, actor);
  }

  // ==================== OBRAS ====================

  @Get('obras')
  @ApiOperation({ summary: 'List works' })
  @ApiResponse({ status: HttpStatus.OK, type: [GobiernoObraEntity] })
  async listObras(
    @Query() query: ListObrasQueryDto,
  ): Promise<GobiernoObraEntity[]> {
    return this.incidenciasService.listObras(query);
  }

  @Get('obras/:id')
  @ApiOperation({ summary: 'Get a work with its history' })
  @ApiParam({ name: 'id', type: Number })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoObraEntity })
  async getObra(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<GobiernoObraEntity> {
    return this.incidenciasService.getObra(id);
  }

  @Post('obras')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.BOFF_ADMIN)
  @ApiOperation({ summary: 'Schedule a work' })
  @ApiBody({ type: CreateObraDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoObraEntity })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'WORK_ALREADY_ACTIVE',
  })
  async createObra(
    @Body() dto: CreateObraDto,
    @CurrentMcUuid() actor: string,
  ): Promise<GobiernoObraEntity> {
    return this.incidenciasService.createObra(dto, actor);
  }

  @Post('obras/:id/transiciones')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(USER_ROLES.WINGULL2_ADMIN, USER_ROLES.BOFF_ADMIN)
  @ApiOperation({
    summary: 'Move a work: iniciar, pausar, reanudar, finalizar or cancelar',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: TransitionObraDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoObraEntity })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'INVALID_TRANSITION or REVISION_CONFLICT',
  })
  async transitionObra(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: TransitionObraDto,
    @CurrentMcUuid() actor: string,
  ): Promise<GobiernoObraEntity> {
    return this.incidenciasService.transitionObra(id, dto, actor);
  }
}

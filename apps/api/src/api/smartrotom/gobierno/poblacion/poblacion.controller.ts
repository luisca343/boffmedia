import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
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
import { Public } from '@api/_utils/decorators/public.decorator';
import { OptionalAuth } from '@api/_utils/decorators/optional-auth.decorator';
import {
  AuthPrincipal,
  CurrentMcUuid,
  CurrentUser,
} from '@api/_utils/decorators/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { GobRank } from '../_shared/gob-rank.decorator';
import { GobRankGuard } from '../_shared/gob-rank.guard';
import { PoblacionService } from './poblacion.service';
import {
  ListCensoQueryDto,
  GrantRoleDto,
  RevokeRoleDto,
} from './dto/poblacion.dto';
import {
  GobiernoCensoEntity,
  GobiernoCensoListEntity,
  GobiernoOficialEntity,
} from './entities/poblacion.entity';

@ApiTags('SmartRotom | Gobierno | Poblacion')
@Controller('smartrotom/gobierno/poblacion')
export class PoblacionController {
  constructor(private readonly poblacionService: PoblacionService) {}

  // Optional session, not @Public(): the standing and pending-fines fields are for staff, so the
  // service needs to know who is asking. Anonymous callers still get the register.
  @Get('censo')
  @OptionalAuth()
  @ApiOperation({
    summary:
      'Derived census: every player with their civic standing and parcelas owned',
  })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoCensoListEntity })
  async listCenso(
    @Query() query: ListCensoQueryDto,
    @CurrentUser() user?: AuthPrincipal,
  ): Promise<GobiernoCensoListEntity> {
    return this.poblacionService.listCenso(query, user);
  }

  // ownership-ok: public by design - the civic dossier any player can open from
  // any name in the app (standing and pending fines are withheld below rank 1).
  @Get('censo/:uuid')
  @OptionalAuth()
  @ApiOperation({
    summary:
      "One citizen's derived record — what the dossier drawer opens with, from any name in the app",
  })
  @ApiParam({ name: 'uuid', type: String })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoCensoEntity })
  async getCiudadano(
    @Param('uuid') uuid: string,
    @CurrentUser() user?: AuthPrincipal,
  ): Promise<GobiernoCensoEntity> {
    return this.poblacionService.getCiudadano(uuid, user);
  }

  @Get('oficiales')
  @Public()
  @ApiOperation({
    summary: 'List everyone holding a gobierno role, with their highest rank',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [GobiernoOficialEntity] })
  async listOficiales(): Promise<GobiernoOficialEntity[]> {
    return this.poblacionService.listOficiales();
  }

  // ownership-ok: role-gated, not owner-gated - @GobRank('nombrar') (Alcalde, admins).
  // Granting yourself a role is exactly what this must prevent, so ownership would
  // be the wrong check.
  @Post('oficiales/:uuid/roles')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('nombrar')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Grant a gobierno role to a player' })
  @ApiParam({ name: 'uuid', type: String })
  @ApiBody({ type: GrantRoleDto })
  @ApiResponse({ status: HttpStatus.OK, type: [GobiernoOficialEntity] })
  async grantRole(
    @Param('uuid') uuid: string,
    @Body() dto: GrantRoleDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoOficialEntity[]> {
    return this.poblacionService.grantRole(uuid, dto, officer);
  }

  // ownership-ok: same @GobRank('nombrar') gate as the grant above.
  @Delete('oficiales/:uuid/roles/:role')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('nombrar')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke a gobierno role from a player' })
  @ApiParam({ name: 'uuid', type: String })
  @ApiParam({ name: 'role', type: String })
  @ApiBody({ type: RevokeRoleDto })
  @ApiResponse({ status: HttpStatus.OK, type: [GobiernoOficialEntity] })
  async revokeRole(
    @Param('uuid') uuid: string,
    @Param('role') role: string,
    @Body() dto: RevokeRoleDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoOficialEntity[]> {
    return this.poblacionService.revokeRole(uuid, role, dto, officer);
  }
}

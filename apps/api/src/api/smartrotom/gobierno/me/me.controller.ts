import { Controller, Get, HttpStatus, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtraModels,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  AuthPrincipal,
  CurrentUser,
} from '@api/_utils/decorators/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { MeService } from './me.service';
import {
  GobiernoMeActionEntity,
  GobiernoMeEntity,
  GobiernoTramitesEntity,
} from './entities/me.entity';

@ApiTags('SmartRotom | Gobierno | Me')
@ApiExtraModels(GobiernoMeActionEntity)
@Controller('smartrotom/gobierno/me')
export class MeController {
  constructor(private readonly meService: MeService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Caller identity, rank, balance and per-action permissions',
  })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoMeEntity })
  async me(@CurrentUser() user: AuthPrincipal): Promise<GobiernoMeEntity> {
    return this.meService.me(user);
  }

  @Get('tramites')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "The caller's own fines, reports and appeals" })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoTramitesEntity })
  async tramites(
    @CurrentUser() user: AuthPrincipal,
  ): Promise<GobiernoTramitesEntity> {
    return this.meService.tramites(user);
  }
}

import { Body, Controller, Post, HttpStatus } from '@nestjs/common';
import { Public } from '@api/_utils/decorators/public.decorator';
import { RequireSession } from '@api/_utils/decorators/require-session.decorator';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UuidDto } from '../_dto/smartrotom-request-dto';
import { PlayerFacadeService } from './player.facade.service';
import { PokemonW } from '../wingull/entities/pokemon-w.entity';

@ApiTags('SmartRotom | Player')
@Public()
@Controller('smartrotom/player')
export class PlayerController {
  constructor(private readonly playerFacadeService: PlayerFacadeService) {}

  @Post('stats')
  @ApiOperation({ summary: 'Get stats for a player' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Stats retrieved successfully.',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to retrieve stats.',
  })
  @ApiBody({ type: UuidDto })
  async getStats(@Body() { uuid }: UuidDto) {
    return await this.playerFacadeService.getStats(uuid);
  }

  // Signed-in only, any trainer's team: the Pasaporte visitor view (itself
  // signed-in only) shows another trainer's party by owner decision. Anonymous
  // callers used to read any team by uuid. @RequireSession() beats the
  // class-level @Public(); the owner's own read stays on /wingull/team.
  @RequireSession()
  @ApiBearerAuth('JWT')
  @Post('team')
  @ApiOperation({ summary: 'Get team for a player (signed-in callers only)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Team retrieved successfully.',
    type: PokemonW,
    isArray: true,
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'No session.',
  })
  @ApiResponse({
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    description: 'Failed to retrieve team.',
  })
  @ApiBody({ type: UuidDto })
  async getTeam(@Body() { uuid }: UuidDto) {
    return await this.playerFacadeService.getTeam(uuid);
  }
}

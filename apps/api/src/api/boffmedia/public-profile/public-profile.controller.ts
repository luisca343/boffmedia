import { Controller, Get, Param } from '@nestjs/common';
import { Public } from '@api/_utils/decorators/public.decorator';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { PublicProfileService } from './public-profile.service';
import { PublicProfileEntity } from './entities/public-profile.entity';
import { PublicParticipationEntity } from './entities/public-participation.entity';
import { PublicStandingEntity } from './entities/public-standing.entity';

@ApiTags('BoffMedia | Public Profile')
@Public()
@Controller('profile')
export class PublicProfileController {
  constructor(private readonly service: PublicProfileService) {}

  // ownership-ok: public by design - this IS the public profile. The service
  // exposes only public identity (never email, password or OAuth ids), excludes
  // soft-deleted accounts and nulls a hidden bio.
  @Get(':handle')
  @ApiOperation({ summary: 'Public profile by handle (username)' })
  @ApiParam({ name: 'handle', type: 'string', description: 'Username' })
  @ApiResponse({ status: 200, type: PublicProfileEntity })
  @ApiResponse({ status: 404, description: 'Profile not found' })
  getByHandle(@Param('handle') handle: string) {
    return this.service.getByHandle(handle);
  }

  // ownership-ok: public by design - same public profile page. The repository
  // lists only public tournaments/events and withholds drafts, withdrawn
  // entrants and anything composed into a private event.
  @Get(':handle/participation')
  @ApiOperation({
    summary: 'Public tournaments and events a profile took part in',
  })
  @ApiParam({ name: 'handle', type: 'string', description: 'Username' })
  @ApiResponse({ status: 200, type: PublicParticipationEntity })
  @ApiResponse({ status: 404, description: 'Profile not found' })
  getParticipation(@Param('handle') handle: string) {
    return this.service.getParticipation(handle);
  }

  // ownership-ok: public by design - rank and totals are what the public
  // global leaderboard already shows for this player.
  @Get(':handle/standing')
  @ApiOperation({
    summary: "A profile's global leaderboard rank, points, medals and trophies",
  })
  @ApiParam({ name: 'handle', type: 'string', description: 'Username' })
  @ApiResponse({ status: 200, type: PublicStandingEntity })
  @ApiResponse({ status: 404, description: 'Profile not found' })
  getStanding(@Param('handle') handle: string) {
    return this.service.getStanding(handle);
  }
}

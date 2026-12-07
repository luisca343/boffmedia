import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '@api/_utils/decorators/public.decorator';
import { MediaFacadeService } from './media.facade.service';
import { ServerCreatorDto, WallDto } from './dto/server-set.dto';

@ApiTags('SmartRotom | MewTwitch')
@Controller('smartrotom/mewtwitch')
export class MewtwitchController {
  constructor(private readonly media: MediaFacadeService) {}

  @Public()
  @Get('wall')
  @ApiOperation({
    summary: 'Live streams of the server set and the next scheduled stream',
  })
  @ApiResponse({ status: HttpStatus.OK, type: WallDto })
  @ApiResponse({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: 'MEDIA_TWITCH_UNAVAILABLE or MEDIA_UPSTREAM_NOT_CONFIGURED',
  })
  wall(): Promise<WallDto> {
    return this.media.wall();
  }

  @Public()
  @Get('server-creators')
  @ApiOperation({ summary: 'Twitch creators of the server set' })
  @ApiResponse({ status: HttpStatus.OK, type: [ServerCreatorDto] })
  @ApiResponse({
    status: HttpStatus.SERVICE_UNAVAILABLE,
    description: 'MEDIA_TWITCH_UNAVAILABLE or MEDIA_UPSTREAM_NOT_CONFIGURED',
  })
  serverCreators(): Promise<ServerCreatorDto[]> {
    return this.media.serverCreators();
  }
}

import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CLIENT, Clients } from '@api/_utils/decorators/clients.decorator';
import { Public } from '@api/_utils/decorators/public.decorator';
import {
  HytaleEngineDto,
  HytalePointDto,
  HytalePointRequestDto,
  HytaleTileDto,
  HytaleTileRequestDto,
  HytaleWorldDto,
  HytaleWorldRequestDto,
} from './hytale.dto';
import { HytaleService } from './hytale.service';

@ApiTags('Boffmedia | Hytale')
@Clients(CLIENT.WEB, CLIENT.DESKTOP)
@Controller('tools/hytale')
export class HytaleController {
  constructor(private readonly service: HytaleService) {}
  @Public()
  @Get('engines')
  @ApiOkResponse({ type: [HytaleEngineDto] })
  engines(): Promise<HytaleEngineDto[]> {
    return this.service.getEngines();
  }
  @Public()
  @Post('world')
  @HttpCode(200)
  @ApiOkResponse({ type: HytaleWorldDto })
  world(@Body() dto: HytaleWorldRequestDto): Promise<HytaleWorldDto> {
    return this.service.world(dto);
  }
  @Public()
  @Post('tiles')
  @HttpCode(200)
  @ApiOkResponse({ type: HytaleTileDto })
  tile(@Body() dto: HytaleTileRequestDto): Promise<HytaleTileDto> {
    return this.service.tile(dto);
  }
  @Public()
  @Post('inspect')
  @HttpCode(200)
  @ApiOkResponse({ type: HytalePointDto })
  inspect(@Body() dto: HytalePointRequestDto): Promise<HytalePointDto> {
    return this.service.inspect(dto);
  }
}

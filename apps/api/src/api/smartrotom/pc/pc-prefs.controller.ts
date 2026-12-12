import { Body, Controller, Get, HttpStatus, Put } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { PcPrefsService } from './services/pc-prefs.service';
import { PcPrefs } from './entities/pc-prefs.entity';
import { UpsertPcPrefsDto } from './dto/pc-prefs.dto';

/** PC prefs follow the account. The owner comes from the session, never the body. */
@ApiTags('SmartRotom | PC')
@ApiBearerAuth()
@Controller('smartrotom/pc-prefs')
export class PcPrefsController {
  constructor(private readonly pcPrefsService: PcPrefsService) {}

  @Get()
  @ApiOperation({
    summary: "Get the caller's PC prefs (null when never synced)",
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Prefs retrieved successfully.',
    type: PcPrefs,
  })
  async getPrefs(@CurrentMcUuid() uuid: string): Promise<PcPrefs | null> {
    return this.pcPrefsService.get(uuid);
  }

  @Put()
  @ApiOperation({ summary: "Replace the caller's PC prefs" })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Prefs saved successfully.',
    type: PcPrefs,
  })
  @ApiBody({ type: UpsertPcPrefsDto })
  async putPrefs(
    @Body() data: UpsertPcPrefsDto,
    @CurrentMcUuid() uuid: string,
  ): Promise<PcPrefs> {
    return this.pcPrefsService.put(uuid, data);
  }
}

import {
  Body,
  Controller,
  Get,
  Header,
  HttpStatus,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '@api/_utils/decorators/public.decorator';
import { Roles } from '@api/_utils/decorators/roles.decorator';
import { CLIENT, Clients } from '@api/_utils/decorators/clients.decorator';
import {
  CurrentUser,
  type AuthPrincipal,
} from '@api/_utils/decorators/current-user.decorator';
import { USER_ROLES } from '@api/_utils/auth/roles.constants';
import { RolesGuard } from '@api/_utils/guards/roles.guard';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { ToolAccessService } from './tool-access.service';
import { ToolAccessEntryDto } from './dto/tool-access-entry.dto';
import { UpdateToolAccessDto } from './dto/update-tool-access.dto';

@ApiTags('Boffmedia | Tool access')
// No class-level @Public: it would turn the PATCH guards below into no-ops
// (JwtAuthGuard honours class-level @Public). Only the GET handler is public.
@Controller('tools/access')
export class ToolAccessController {
  constructor(private readonly service: ToolAccessService) {}

  // Public so the website (and anonymous visitors), the desktop app and the
  // in-game webview can all read the switchboard. Carries no user data.
  @Get()
  @Public()
  @Clients(CLIENT.WEB, CLIENT.DESKTOP, CLIENT.INGAME)
  @Header('Cache-Control', 'public, max-age=60')
  @ApiOperation({ summary: 'List the access state of every gateable tool' })
  @ApiResponse({ status: HttpStatus.OK, type: [ToolAccessEntryDto] })
  list(): Promise<ToolAccessEntryDto[]> {
    return this.service.list();
  }

  @Patch(':toolId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  // SUPERUSER_ONLY_REASON: This control changes tool availability across all clients.
  @Roles(USER_ROLES.BOFF_ADMIN)
  @ApiOperation({ summary: 'Set (or reset) the access state of a tool' })
  @ApiResponse({ status: HttpStatus.OK, type: ToolAccessEntryDto })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid state.',
  })
  @ApiResponse({ status: HttpStatus.UNAUTHORIZED })
  @ApiResponse({ status: HttpStatus.FORBIDDEN })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Unknown tool.' })
  update(
    @Param('toolId') toolId: string,
    @Body() dto: UpdateToolAccessDto,
    @CurrentUser() user: AuthPrincipal,
  ): Promise<ToolAccessEntryDto> {
    return this.service.update(toolId, dto.state, user.userId);
  }
}

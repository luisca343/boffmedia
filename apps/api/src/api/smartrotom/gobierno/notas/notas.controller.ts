import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  AuthPrincipal,
  CurrentUser,
} from '@api/_utils/decorators/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { NotasService } from './notas.service';
import { CreateNotaDto, NotasQueryDto } from './dto/notas.dto';
import { GobiernoNotaEntity } from './entities/notas.entity';

// No rank guard here on purpose: a citizen reads and writes notes on their own paperwork, so
// the service decides per case (staff by rank, citizen by ownership).
@ApiTags('SmartRotom | Gobierno | Notas')
@Controller('smartrotom/gobierno/notas')
export class NotasController {
  constructor(private readonly notasService: NotasService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Notes on a case, oldest first' })
  @ApiResponse({ status: HttpStatus.OK, type: [GobiernoNotaEntity] })
  async list(
    @Query() query: NotasQueryDto,
    @CurrentUser() user: AuthPrincipal,
  ): Promise<GobiernoNotaEntity[]> {
    return this.notasService.list(query, user);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      "Add a note: a citizen's information on their own open report, or an officer's diligencia on any case",
  })
  @ApiBody({ type: CreateNotaDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoNotaEntity })
  async create(
    @Query() query: NotasQueryDto,
    @Body() dto: CreateNotaDto,
    @CurrentUser() user: AuthPrincipal,
  ): Promise<GobiernoNotaEntity> {
    return this.notasService.create(query, dto, user);
  }
}

import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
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
import { CurrentMcUuid } from '@api/_utils/decorators/current-user.decorator';
import { JwtAuthGuard } from '@api/auth/jwt-auth.guard';
import { GobRank } from '../_shared/gob-rank.decorator';
import { GobRankGuard } from '../_shared/gob-rank.guard';
import { NormativaService } from './normativa.service';
import { CreateArticuloDto, UpdateArticuloDto } from './dto/normativa.dto';
import {
  GobiernoArticuloEntity,
  GobiernoNormativaEntity,
} from './entities/normativa.entity';

@ApiTags('SmartRotom | Gobierno | Normativa')
@Controller('smartrotom/gobierno/normativa')
export class NormativaController {
  constructor(private readonly normativaService: NormativaService) {}

  // ownership-ok: the rules of the town are public by design.
  @Get()
  @Public()
  @ApiOperation({ summary: 'The Normativa: titles with their articles' })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoNormativaEntity })
  async list(): Promise<GobiernoNormativaEntity> {
    return this.normativaService.list();
  }

  // ownership-ok: role-gated, not owner-gated - @GobRank('normativa') (Alcalde, admins).
  @Post()
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('normativa')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add an article to the Normativa' })
  @ApiBody({ type: CreateArticuloDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: GobiernoArticuloEntity })
  async create(
    @Body() dto: CreateArticuloDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoArticuloEntity> {
    return this.normativaService.create(dto, officer);
  }

  // ownership-ok: role-gated, not owner-gated - @GobRank('normativa') (Alcalde, admins).
  @Patch(':id')
  @UseGuards(JwtAuthGuard, GobRankGuard)
  @GobRank('normativa')
  @ApiBearerAuth()
  @ApiOperation({ summary: "Edit an article's name, text or sanction" })
  @ApiParam({ name: 'id', type: Number })
  @ApiBody({ type: UpdateArticuloDto })
  @ApiResponse({ status: HttpStatus.OK, type: GobiernoArticuloEntity })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateArticuloDto,
    @CurrentMcUuid() officer: string,
  ): Promise<GobiernoArticuloEntity> {
    return this.normativaService.update(id, dto, officer);
  }
}

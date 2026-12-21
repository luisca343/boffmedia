import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  Max,
  Min,
} from 'class-validator';
import type { Response } from 'express';
import { Public } from '@api/_utils/decorators/public.decorator';
import { CLIENT, Clients } from '@api/_utils/decorators/clients.decorator';
import { SkipEnvelope } from '@/common/decorators/skip-envelope.decorator';
import { PacksCatalogService } from './packs-catalog.service';
import { DesktopAuthGuard } from './guards/desktop-auth.guard';
import { CatalogFilesQueryDto } from './dto/packs.dto';
import {
  ModFileEntity,
  ModProjectEntity,
  ModSearchHitEntity,
} from './entities/packs.entity';

export class FingerprintDto {
  @ApiProperty({ type: [Number], maxItems: 40 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(40)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(4294967295, { each: true })
  fingerprints!: number[];
}

export class ProjectIdsDto {
  @ApiProperty({ type: [Number], maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(2147483647, { each: true })
  ids!: number[];
}

export class FingerprintMatchEntity {
  @ApiProperty() fingerprint!: number;
  @ApiProperty() projectId!: string;
  @ApiProperty() fileId!: string;
  @ApiProperty() sha1!: string;
  @ApiProperty() displayName!: string;
  @ApiProperty() downloadable!: boolean;
}

// Separate from both admin authoring and entitlement-checked pack downloads.
@ApiTags('Packs | Desktop catalog')
@ApiBearerAuth('JWT')
@Clients(CLIENT.DESKTOP)
@UseGuards(DesktopAuthGuard, ThrottlerGuard)
@Throttle({ default: { ttl: 60000, limit: 120 } })
@Controller('packs/launcher/catalog/curseforge')
export class DesktopCatalogController {
  constructor(private readonly catalog: PacksCatalogService) {}

  @Post('fingerprints')
  @Public()
  @SkipEnvelope()
  @HttpCode(200)
  @ApiOperation({ summary: 'Identificar archivos locales de Minecraft' })
  @ApiOkResponse({ type: [FingerprintMatchEntity] })
  match(@Body() dto: FingerprintDto) {
    return this.catalog.matchMinecraftFiles(dto.fingerprints);
  }

  @Post('projects')
  @Public()
  @SkipEnvelope()
  @HttpCode(200)
  @ApiOkResponse({ type: [ModSearchHitEntity] })
  projects(@Body() dto: ProjectIdsDto) {
    return this.catalog.projectSummaries('curseforge', dto.ids.map(String));
  }

  @Get(':project')
  @Public()
  @SkipEnvelope()
  @ApiOkResponse({ type: ModProjectEntity })
  project(@Param('project', ParseIntPipe) project: number) {
    return this.catalog.project('curseforge', String(project));
  }

  @Get(':project/files')
  @Public()
  @SkipEnvelope()
  @ApiOkResponse({ type: [ModFileEntity] })
  files(
    @Param('project', ParseIntPipe) project: number,
    @Query() query: CatalogFilesQueryDto,
  ) {
    return this.catalog.curseforgeFiles(
      String(project),
      query.gameVersion,
      query.loader,
      50,
    );
  }

  @Get(':project/files/:file')
  @Public()
  @SkipEnvelope()
  @Throttle({ default: { ttl: 60000, limit: 60 } })
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  async download(
    @Param('project', ParseIntPipe) project: number,
    @Param('file', ParseIntPipe) file: number,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { sha1, name, size, download } = await this.catalog.desktopFile(
      project,
      file,
    );
    res.setHeader('X-File-Sha1', sha1);
    res.setHeader('X-File-Name', encodeURIComponent(name));
    res.setHeader('Content-Length', size);
    return new StreamableFile(download.stream);
  }
}

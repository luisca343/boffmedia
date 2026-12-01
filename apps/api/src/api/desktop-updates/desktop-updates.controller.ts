import {
  Controller,
  Get,
  HttpStatus,
  Param,
  Req,
  Res,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiExcludeEndpoint,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { Public } from '@api/_utils/decorators/public.decorator';
import { SkipEnvelope } from '@/common/decorators/skip-envelope.decorator';
import { desktopUpdateOrigin } from '@/config/env';
import { DesktopUpdatesService } from './desktop-updates.service';
import { UpdaterFeedEntity } from './entities/desktop-updates.entity';

/**
 * El feed de auto-actualización de Boffmedia App (plugin updater de Tauri v2).
 *
 * Todo aquí es PÚBLICO a propósito: el launcher comprueba si hay actualización
 * antes de que el usuario inicie sesión, así que exigir un token haría que un
 * launcher roto nunca pudiera arreglarse solo. Lo que protege la cadena no es
 * la autenticación sino la firma minisign: el updater rechaza cualquier
 * artefacto cuya firma no verifique contra la clave pública compilada en la app.
 */
@ApiTags('Desktop | Updates')
@Controller('desktop/updates')
export class DesktopUpdatesController {
  constructor(private readonly updates: DesktopUpdatesService) {}

  @Get(':target/:currentVersion')
  @Public()
  @SkipEnvelope()
  @ApiOperation({
    summary: 'Feed de actualización de la app',
    description:
      'Configúralo en tauri.conf.json como `.../desktop/updates/{{target}}-{{arch}}/{{current_version}}`. Devuelve 204 sin cuerpo cuando ya está actualizado, y el JSON de Tauri v2 (version, notes, pub_date, platforms) cuando hay algo más nuevo. Sin sobre `{success,data}`: Tauri deserializa el cuerpo tal cual.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: UpdaterFeedEntity })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'Ya está actualizado',
  })
  async feed(
    @Param('target') target: string,
    @Param('currentVersion') currentVersion: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UpdaterFeedEntity | undefined> {
    // Extract install ID from request header (sent by the Tauri updater plugin).
    // Used for staged rollout bucketing: clients are hashed into 0-99 buckets
    // based on their installation ID. Absent ID (older clients) defaults to
    // included (true), so old clients always receive updates.
    const installId = (
      req.headers['x-boff-install-id'] as string | undefined
    )?.trim();
    const clientId = installId ? { deviceId: installId } : undefined;

    const feed = await this.updates.feed(
      target,
      currentVersion,
      desktopUpdateOrigin,
      clientId,
    );
    if (!feed) {
      res.status(HttpStatus.NO_CONTENT);
      return undefined;
    }
    return feed;
  }

  @Get('download/:version/:target')
  @Public()
  @ApiOperation({
    summary: 'Descargar el bundle de una versión',
    description:
      'La URL que el feed publica en `platforms[].url`. Devuelve los bytes en crudo: StreamableFile atraviesa el ResponseInterceptor sin sobre, y el updater escribe el cuerpo directamente a disco.',
  })
  async download(
    @Param('version') version: string,
    @Param('target') target: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const artifact = await this.updates.artifact(version, target);
    res.setHeader('Content-Type', 'application/octet-stream');
    // Sin esto el updater no puede mostrar progreso, y un bundle de 100 MB
    // parece colgado en vez de descargándose.
    res.setHeader('Content-Length', String(artifact.contentLength));
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${artifact.filename.replace(/"/g, '')}"`,
    );
    return new StreamableFile(artifact.stream);
  }

  /** Alias sin versión: útil para enlazar «descargar el launcher» desde la web. */
  @Get('latest/:target')
  @Public()
  @SkipEnvelope()
  @ApiExcludeEndpoint()
  async latest(
    @Param('target') target: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UpdaterFeedEntity | undefined> {
    // Same rollout bucketing as the versioned feed (see feed() above).
    const installId = (
      req.headers['x-boff-install-id'] as string | undefined
    )?.trim();
    const clientId = installId ? { deviceId: installId } : undefined;

    const feed = await this.updates.feed(
      target,
      '0.0.0',
      desktopUpdateOrigin,
      clientId,
    );
    if (!feed) {
      res.status(HttpStatus.NO_CONTENT);
      return undefined;
    }
    return feed;
  }
}

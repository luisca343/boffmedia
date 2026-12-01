import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '@api/_utils/decorators/public.decorator';
import { desktopUpdateOrigin } from '@/config/env';
import { DesktopUpdatesService } from './desktop-updates.service';
import { DesktopDownloadEntity } from './entities/desktop-updates.entity';

/**
 * Lo que consume la página pública /launcher de la web.
 *
 * Separado de DesktopUpdatesController porque el contrato es el contrario: ahí
 * manda Tauri (sin sobre, 204 cuando ya estás al día); aquí manda la web, que
 * espera el sobre `{success,data}` y quiere la lista completa siempre.
 */
@ApiTags('Desktop | Downloads')
@Controller('desktop/downloads')
export class DesktopDownloadsController {
  constructor(private readonly updates: DesktopUpdatesService) {}

  @Get()
  @Public()
  @ApiOperation({
    summary: 'Descargas públicas de la app',
    description:
      'La build publicada más reciente de cada plataforma, con tamaño y SHA-512 para verificar el archivo descargado.',
  })
  @ApiResponse({ status: HttpStatus.OK, type: [DesktopDownloadEntity] })
  async list(): Promise<DesktopDownloadEntity[]> {
    return this.updates.downloads(desktopUpdateOrigin);
  }
}

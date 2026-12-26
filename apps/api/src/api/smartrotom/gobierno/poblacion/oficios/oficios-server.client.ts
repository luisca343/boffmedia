import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { wingullHttp } from '@api/_utils/http/wingull-http';
import { oficioOf, type OficioId } from './oficios.constants';

/** Tells the game server, through teras, which trades one person holds. */
@Injectable()
export class OficiosServerClient {
  private readonly logger = new Logger(OficiosServerClient.name);

  constructor(private readonly configService: ConfigService) {}

  /**
   * Sends the WHOLE list of the person, so asking twice changes nothing. Answers the trades that are now as asked on
   * the game server, or null when it could not be reached or refused: the change then waits for the next comparison.
   */
  async apply(
    uuid: string,
    oficios: readonly OficioId[],
  ): Promise<OficioId[] | null> {
    const baseUrl = this.configService.get<string>('WINGULL_API');
    if (!baseUrl) return null;
    try {
      const response = await wingullHttp.post(
        `${baseUrl}/oficios`,
        { uuid, oficios },
        { timeout: 8000 },
      );
      const done: unknown = response.data?.data?.done;
      if (!Array.isArray(done)) return null;
      return done
        .map((id) => (typeof id === 'string' ? oficioOf(id) : undefined))
        .filter((id): id is OficioId => !!id);
    } catch (error: any) {
      this.logger.warn(
        `The game server did not apply the trades of ${uuid}: ${error?.response?.status ?? error?.code ?? 'no response'}`,
      );
      return null;
    }
  }
}

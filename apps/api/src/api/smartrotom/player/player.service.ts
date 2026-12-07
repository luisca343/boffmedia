import { Injectable } from '@nestjs/common';
import { wingullHttp } from '@/api/_utils/http/wingull-http';
import { env } from '@/config/env';

// Pure HTTP proxy to the Wingull API — no database access.
@Injectable()
export class PlayerService {
  async getStats(uuid: string) {
    return wingullHttp
      .post(`${env.WINGULL_API}/stats`, { uuid })
      .then((res) => res.data);
  }
  getTeam(uuid: string) {
    return wingullHttp
      .post(`${env.WINGULL_API}/equipo`, { uuid })
      .then((res) => res.data);
  }
}

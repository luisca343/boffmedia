import { HttpException, Injectable } from '@nestjs/common';
import { AxiosResponse } from 'axios';
import { wingullHttp } from '@/api/_utils/http/wingull-http';
import { Logger } from 'nestjs-pino';
import { env } from '@/config/env';

@Injectable()
export class PlayerRepository {
  constructor(private readonly logger: Logger) {}

  private readonly WINGULL_API_BASE_URL = env.WINGULL_API;
  private readonly DEFAULT_TIMEOUT = 10000; // 10 seconds

  // TODO: Add type definitions for the return types of these methods
  async fetchPlayerStatsFromAPI(uuid: string): Promise<any> {
    if (!uuid || uuid.trim() === '') {
      throw new Error('UUID is required for fetching player stats');
    }

    if (!this.WINGULL_API_BASE_URL) {
      throw new Error('WINGULL_API environment variable is not configured');
    }

    try {
      const response: AxiosResponse = await wingullHttp.post(
        `${this.WINGULL_API_BASE_URL}/stats`,
        { uuid },
        {
          timeout: this.DEFAULT_TIMEOUT,
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );

      return response.data.data;
    } catch (error: any) {
      this.logger.error(
        `Failed to fetch player stats for UUID ${uuid}:`,
        error,
      );

      if (error.code === 'ECONNABORTED') {
        // A typed HTTP error (404/403/409…) has to reach the client as itself;
        // wrapping it in a bare Error turned all of them into 500s.
        if (error instanceof HttpException) throw error;
        throw new Error('Wingull API request timed out');
      }

      if (error.response?.status === 404) {
        // A typed HTTP error (404/403/409…) has to reach the client as itself;
        // wrapping it in a bare Error turned all of them into 500s.
        if (error instanceof HttpException) throw error;
        throw new Error('Player not found in Wingull API');
      }

      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Wingull API stats request failed: ${error.message}`);
    }
  }

  async fetchPlayerTeamFromAPI(uuid: string): Promise<any> {
    if (!uuid || uuid.trim() === '') {
      throw new Error('UUID is required for fetching player team');
    }

    if (!this.WINGULL_API_BASE_URL) {
      throw new Error('WINGULL_API environment variable is not configured');
    }

    try {
      const response: AxiosResponse = await wingullHttp.post(
        `${this.WINGULL_API_BASE_URL}/equipo`,
        { uuid },
        {
          timeout: this.DEFAULT_TIMEOUT,
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );

      return response.data.data;
    } catch (error: any) {
      this.logger.error(`Failed to fetch player team for UUID ${uuid}:`, error);

      if (error.code === 'ECONNABORTED') {
        // A typed HTTP error (404/403/409…) has to reach the client as itself;
        // wrapping it in a bare Error turned all of them into 500s.
        if (error instanceof HttpException) throw error;
        throw new Error('Wingull API request timed out');
      }

      if (error.response?.status === 404) {
        // A typed HTTP error (404/403/409…) has to reach the client as itself;
        // wrapping it in a bare Error turned all of them into 500s.
        if (error instanceof HttpException) throw error;
        throw new Error('Player team not found in Wingull API');
      }

      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Wingull API team request failed: ${error.message}`);
    }
  }
}

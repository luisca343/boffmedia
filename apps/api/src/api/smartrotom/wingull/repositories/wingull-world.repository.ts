import { HttpException, Injectable } from '@nestjs/common';
import { AxiosResponse } from 'axios';
import { wingullHttp } from '@/api/_utils/http/wingull-http';
import { Weather } from '../entities/weather.entity';
import {
  IWingullWorldRepository,
  PlotOwnerKind,
} from './interfaces/wingull-world.repository.interface';
import { Performance } from '../entities/performance.entity';
import { Region } from '../entities/region.entity';
import { SuccessResponse } from '@api/_utils/entities/common-response.entity';
import { Logger } from 'nestjs-pino';
import { env } from '@/config/env';

@Injectable()
export class WingullWorldRepository implements IWingullWorldRepository {
  constructor(private readonly logger: Logger) {}

  private readonly WINGULL_API_BASE_URL = env.WINGULL_API;
  private readonly DEFAULT_TIMEOUT = 10000;

  async getPerformanceFromAPI(): Promise<Performance> {
    if (!this.WINGULL_API_BASE_URL) {
      throw new Error('WINGULL_API environment variable is not configured');
    }
    try {
      const response: AxiosResponse = await wingullHttp.get(
        `${this.WINGULL_API_BASE_URL}/performance`,
        {
          timeout: this.DEFAULT_TIMEOUT,
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );
      return response.data.data;
    } catch (error: any) {
      this.logger.error('Failed to get performance data:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Performance data retrieval failed: ${error.message}`);
    }
  }

  async getRegionsFromAPI(townColors?: any): Promise<Region[]> {
    if (!this.WINGULL_API_BASE_URL) {
      throw new Error('WINGULL_API environment variable is not configured');
    }
    try {
      const url = townColors
        ? `${this.WINGULL_API_BASE_URL}/regions`
        : `${this.WINGULL_API_BASE_URL}/regions`;
      const response: AxiosResponse = await wingullHttp.get(url, {
        timeout: this.DEFAULT_TIMEOUT,
        headers: {
          'Content-Type': 'application/json',
        },
      });
      /*
      if (townColors && response.data) {
        return this.mergeRegionsWithColors(response.data.data, townColors);
      }*/
      return response.data.data;
    } catch (error: any) {
      this.logger.error('Failed to get regions data:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Regions data retrieval failed: ${error.message}`);
    }
  }

  async getWeatherFromAPI(): Promise<Weather> {
    if (!this.WINGULL_API_BASE_URL) {
      throw new Error('WINGULL_API environment variable is not configured');
    }
    try {
      const response: AxiosResponse = await wingullHttp.get(
        `${this.WINGULL_API_BASE_URL}/weather`,
        {
          timeout: this.DEFAULT_TIMEOUT,
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );
      return response.data.data as Weather;
    } catch (error: any) {
      this.logger.error('Failed to get weather data:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`Weather data retrieval failed: ${error.message}`);
    }
  }

  async updateNPCsInAPI(data: any): Promise<SuccessResponse> {
    if (!this.WINGULL_API_BASE_URL) {
      throw new Error('WINGULL_API environment variable is not configured');
    }
    try {
      const response: AxiosResponse = await wingullHttp.post(
        `${this.WINGULL_API_BASE_URL}/updateNPCs`,
        data,
        {
          timeout: this.DEFAULT_TIMEOUT,
          headers: {
            'Content-Type': 'application/json',
          },
        },
      );
      return response.data.data;
    } catch (error: any) {
      this.logger.error('Failed to update NPCs:', error);
      // A typed HTTP error (404/403/409…) has to reach the client as itself;
      // wrapping it in a bare Error turned all of them into 500s.
      if (error instanceof HttpException) throw error;
      throw new Error(`NPCs update failed: ${error.message}`);
    }
  }

  /**
   * Tells the game server who owns a plot (`ownerUuid` null clears it). The server answers
   * `{changed}`: false when the owner was already that one, so the call is safe to repeat. A 404
   * (unknown region) or 503 (its store is unavailable) rejects as an axios error; the caller
   * decides what that means for the sale.
   */
  async setPlotOwnerInAPI(
    regionId: string,
    ownerUuid: string | null,
    kind: PlotOwnerKind,
    price: number,
  ): Promise<{ changed: boolean }> {
    if (!this.WINGULL_API_BASE_URL) {
      throw new Error('WINGULL_API environment variable is not configured');
    }
    try {
      const response: AxiosResponse = await wingullHttp.post(
        `${this.WINGULL_API_BASE_URL}/plotOwner`,
        { regionId, ownerUuid, kind, price },
        {
          timeout: this.DEFAULT_TIMEOUT,
          headers: { 'Content-Type': 'application/json' },
        },
      );
      const body = response.data?.data ?? response.data;
      return { changed: body?.changed === true };
    } catch (error: any) {
      this.logger.error('Failed to set the plot owner:', error);
      if (error instanceof HttpException) throw error;
      throw new Error(`Plot owner update failed: ${error.message}`);
    }
  }

  /** Resolves when the game server answers GET /ping; rejects when it does not. */
  async pingAPI(): Promise<void> {
    if (!this.WINGULL_API_BASE_URL) {
      throw new Error('WINGULL_API environment variable is not configured');
    }
    try {
      await wingullHttp.get(`${this.WINGULL_API_BASE_URL}/ping`, {
        timeout: 3000,
      });
    } catch (error: any) {
      if (error instanceof HttpException) throw error;
      throw new Error(`Game server did not answer: ${error.message}`);
    }
  }

  private mergeRegionsWithColors(regionsData: any, townColors: any): any {
    if (!regionsData || !townColors) {
      return regionsData;
    }
    return {
      ...regionsData,
      townColors,
    };
  }
}

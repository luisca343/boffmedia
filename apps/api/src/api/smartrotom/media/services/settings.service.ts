import { Injectable } from '@nestjs/common';
import type { MediaSettings } from '@/_db/schema/SmartRotomMedia';
import {
  MediaSettingsRepository,
  type MediaSettingsPatch,
} from '../repositories/media-settings.repository';
import { MediaSettingsDto, UpdateMediaSettingsDto } from '../dto/settings.dto';

/** A-21: what a player without a settings row has. */
export const MEDIA_SETTINGS_DEFAULTS: MediaSettingsDto = {
  historyPaused: false,
};

@Injectable()
export class SettingsService {
  constructor(private readonly settings: MediaSettingsRepository) {}

  async get(uuid: string): Promise<MediaSettingsDto> {
    return toDto(await this.settings.get(uuid));
  }

  async update(
    uuid: string,
    dto: UpdateMediaSettingsDto,
  ): Promise<MediaSettingsDto> {
    const patch: MediaSettingsPatch = {};
    if (dto.historyPaused !== undefined) {
      patch.historyPaused = dto.historyPaused;
    }
    await this.settings.upsert(uuid, patch);
    return this.get(uuid);
  }
}

const toDto = (row: MediaSettings | undefined): MediaSettingsDto =>
  row
    ? {
        historyPaused: row.historyPaused,
      }
    : { ...MEDIA_SETTINGS_DEFAULTS };

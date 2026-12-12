import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { PC_PREFS_REPOSITORY_TOKEN } from '@api/_utils/repositories/interfaces/repository.token';
import { IPcPrefsRepository } from '../repositories/interfaces/pc-prefs.repository.interface';
import { PcPrefs } from '../entities/pc-prefs.entity';
import { UpsertPcPrefsDto } from '../dto/pc-prefs.dto';

// Must match BOX_THEMES in apps/web/.../pc/_utils/boxThemes.ts.
const BOX_THEMES = new Set([
  'classic',
  'forest',
  'ocean',
  'volcano',
  'space',
  'meadow',
  'dusk',
  'cave',
  'rainbow',
  'sakura',
]);

// Serialised size cap for one saved view's opaque filters object.
const MAX_FILTERS_BYTES = 4000;

@Injectable()
export class PcPrefsService {
  constructor(
    @Inject(PC_PREFS_REPOSITORY_TOKEN)
    private readonly pcPrefsRepository: IPcPrefsRepository,
  ) {}

  private validateUuid(uuid: string): void {
    if (!uuid) {
      throw new BadRequestException('UUID is required');
    }
  }

  // null when the player has never synced: the client then uploads its local copy.
  async get(uuid: string): Promise<PcPrefs | null> {
    this.validateUuid(uuid);
    return this.pcPrefsRepository.findByUser(uuid);
  }

  // Full replace. `ownerUuid` is the authenticated caller, never a body field.
  async put(ownerUuid: string, data: UpsertPcPrefsDto): Promise<PcPrefs> {
    this.validateUuid(ownerUuid);

    // One entry per box (last wins); an unknown theme id is dropped, not rejected.
    const byBox = new Map<number, PcPrefs['boxMeta'][number]>();
    for (const m of data.boxMeta) {
      const entry: PcPrefs['boxMeta'][number] = { box: m.box };
      if (m.name !== undefined) entry.name = m.name;
      if (m.theme !== undefined && BOX_THEMES.has(m.theme)) {
        entry.theme = m.theme;
      }
      byBox.set(m.box, entry);
    }

    for (const view of data.savedViews) {
      if (JSON.stringify(view.filters).length > MAX_FILTERS_BYTES) {
        throw new BadRequestException(`Saved view "${view.id}" is too large`);
      }
    }

    const settings: PcPrefs['settings'] = {};
    if (data.settings.tileMarks !== undefined) {
      settings.tileMarks = data.settings.tileMarks;
    }

    if (data.settings.lastVisit !== undefined) {
      settings.lastVisit = data.settings.lastVisit;
    }

    return this.pcPrefsRepository.upsert(ownerUuid, {
      boxMeta: [...byBox.values()],
      savedViews: data.savedViews.map((v) => ({
        id: v.id,
        name: v.name,
        filters: v.filters,
        ...(v.search !== undefined ? { search: v.search } : {}),
      })),
      settings,
    });
  }
}

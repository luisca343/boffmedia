import { Inject, Injectable } from '@nestjs/common';
import { MySql2Database } from 'drizzle-orm/mysql2';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '@api/_utils/drizzle/drizzle.module';
import { RotomPcPref, rotomPcPrefs } from '@/_db/schema/SmartRotomPc';
import { PcPrefs } from '../entities/pc-prefs.entity';
import {
  IPcPrefsRepository,
  PcPrefsWrite,
} from './interfaces/pc-prefs.repository.interface';

@Injectable()
export class PcPrefsRepository implements IPcPrefsRepository {
  constructor(
    @Inject(DRIZZLE)
    private readonly db: MySql2Database<Record<string, never>>,
  ) {}

  // MariaDB stores JSON as LONGTEXT, so the driver can hand back a raw string
  // instead of the parsed value; normalise both shapes.
  private parseJson(value: unknown): unknown {
    if (typeof value !== 'string') return value;
    try {
      return JSON.parse(value) as unknown;
    } catch {
      return null;
    }
  }

  private toEntity(row: RotomPcPref): PcPrefs {
    const boxMeta = this.parseJson(row.boxMeta);
    const savedViews = this.parseJson(row.savedViews);
    const settings = this.parseJson(row.settings);
    return {
      boxMeta: Array.isArray(boxMeta) ? (boxMeta as PcPrefs['boxMeta']) : [],
      savedViews: Array.isArray(savedViews)
        ? (savedViews as PcPrefs['savedViews'])
        : [],
      settings:
        settings && typeof settings === 'object' && !Array.isArray(settings)
          ? (settings as PcPrefs['settings'])
          : {},
      updatedAt: row.updatedAt,
    };
  }

  async findByUser(uuid: string): Promise<PcPrefs | null> {
    const rows = await this.db
      .select()
      .from(rotomPcPrefs)
      .where(eq(rotomPcPrefs.uuid, uuid))
      .limit(1);
    return rows[0] ? this.toEntity(rows[0]) : null;
  }

  // uuid is the primary key, so concurrent writers can never create a second row.
  async upsert(uuid: string, data: PcPrefsWrite): Promise<PcPrefs> {
    const now = new Date();
    await this.db
      .insert(rotomPcPrefs)
      .values({
        uuid,
        boxMeta: data.boxMeta,
        savedViews: data.savedViews,
        settings: data.settings,
        createdAt: now,
        updatedAt: now,
      })
      .onDuplicateKeyUpdate({
        set: {
          boxMeta: data.boxMeta,
          savedViews: data.savedViews,
          settings: data.settings,
          updatedAt: now,
        },
      });
    const saved = await this.findByUser(uuid);
    return saved as PcPrefs;
  }
}
